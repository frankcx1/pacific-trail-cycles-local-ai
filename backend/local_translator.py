"""LocalQwenTranslator: Chronos-3 text steering with a local LLM instead of Amazon Bedrock.

Chronos-3's `Translator` base class builds Amazon's own system prompt, user message and tool schema
(`chronos/chronos3/text/prompts/v1/`) and reads the reply; a subclass only has to make ONE LLM call and
return the arguments of the tool call. `BedrockTranslator` does that through AWS. This class does it against
any OpenAI-compatible endpoint (here: llama.cpp's llama-server running Qwen4 on this machine), so the prompts,
the restricted sentence forms and the reply validation are all Amazon's, unchanged; only the LLM is local.

Every call is kept in `self.trace` (what went in, what came out, how long it took) so the demo can show the
manager's note next to the statements Qwen4 produced.
"""
import json
import threading
import time
from collections.abc import Mapping, Sequence
from typing import Any

import httpx
from chronos.chronos3.text import TranslationError, Translator


# Sampling Alibaba recommends in the Qwen4 model card, per mode (README "Best Practices")
SAMPLING = {"thinking": {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0},
            "off": {"temperature": 0.7, "top_p": 0.80, "top_k": 20, "min_p": 0.0, "presence_penalty": 1.5}}


def sampling_for(effort):
    """effort: xhigh | high | low | off | None (None = the model's default, which is high for Qwen4)."""
    return dict(SAMPLING["off" if effort == "off" else "thinking"])


class LocalQwenTranslator(Translator):
    def __init__(self, base_url: str = "http://127.0.0.1:8081/v1", model: str = "qwen4-35b-a3b", *,
                 temperature: float | None = None, max_tokens: int = 16384, timeout_s: float = 900.0,
                 tool_choice: str = "auto", reasoning_effort: str | None = None,
                 thinking_budget_tokens: int | None = None,
                 extra_body: Mapping[str, Any] | None = None, **kwargs):
        kwargs.setdefault("max_workers", 1)        # llama-server runs one slot; calls are made one at a time
        super().__init__(**kwargs)
        self.base_url = base_url.rstrip("/")
        self.model = model
        self.temperature = temperature
        self.max_tokens = max_tokens
        self.timeout_s = timeout_s
        self.tool_choice = tool_choice
        self.extra_body = dict(extra_body or {})
        # Qwen4's chat template takes reasoning_effort = xhigh | high | low | off (its default is high)
        self.reasoning_effort = reasoning_effort
        if reasoning_effort == "off":
            self.extra_body.setdefault("chat_template_kwargs", {})["enable_thinking"] = False
        elif reasoning_effort:
            self.extra_body.setdefault("chat_template_kwargs", {})["reasoning_effort"] = reasoning_effort
        # llama-server ends the model's thinking after this many tokens and makes it answer. Without a cap, Qwen4 at
        # effort low occasionally thinks for 8,000+ tokens on one note (100 to 200 s) and runs out of output.
        self.thinking_budget_tokens = thinking_budget_tokens
        if thinking_budget_tokens and reasoning_effort != "off":
            self.extra_body["thinking_budget_tokens"] = int(thinking_budget_tokens)
        self.trace: list[dict[str, Any]] = []
        self._lock = threading.Lock()
        self._local = threading.local()

    def _translate_item(self, request, system):
        self._local.item_id = request.item_id          # so every call in the trace says which item it was for
        return super()._translate_item(request, system)

    def _read_reply(self, reply, request):
        """Amazon's reader, unchanged; this only records what it kept, dropped or rejected."""
        raw = reply.get("per_variate") if isinstance(reply, Mapping) else None
        n_raw = sum(len(e.get("statements") or []) for e in raw if isinstance(e, Mapping)) if isinstance(raw, list) else None
        rec = next((r for r in reversed(self.trace) if r.get("item_id") == request.item_id), None)
        try:
            kept = super()._read_reply(reply, request)
        except TranslationError as e:
            if rec is not None:
                rec.update(reader_error=str(e), raw_statements=n_raw)
            raise
        if rec is not None:
            rec.update(raw_statements=n_raw, kept_statements=len(kept),
                       dropped_statements=None if n_raw is None else max(n_raw - len(kept), 0),
                       unplaced_events=reply.get("unplaced_events") if isinstance(reply, Mapping) else None)
        return kept

    def item_report(self):
        """Per item: attempts made, retries, statements the LLM wrote, how many Amazon's reader kept or dropped, and
        whether the item ended with no usable text (in which case Chronos-3 forecasts it unsteered)."""
        out: dict[str, dict[str, Any]] = {}
        for r in self.trace:
            o = out.setdefault(str(r.get("item_id")), {"attempts": 0, "errors": [], "llm_ms": 0})
            o["attempts"] += 1
            o["llm_ms"] += r.get("ms") or 0
            o["reasoning_tokens"] = o.get("reasoning_tokens", 0) + (r.get("reasoning_tokens") or 0)
            o["completion_tokens"] = o.get("completion_tokens", 0) + ((r.get("usage") or {}).get("completion_tokens") or 0)
            if o["attempts"] == 1:
                o["first_pass_valid"] = not (r.get("error") or r.get("reader_error"))
            for k in ("error", "reader_error"):
                if r.get(k):
                    o["errors"].append(r[k])
            for k in ("raw_statements", "kept_statements", "dropped_statements", "unplaced_events"):
                if k in r:
                    o[k] = r[k]
        for o in out.values():
            o["retries"] = o["attempts"] - 1
            o["fell_back_to_unsteered"] = not o.get("kept_statements")
        return out

    def _complete(self, system: Sequence[str], user: str, tool: Mapping[str, Any]) -> dict[str, Any]:
        body = {
            "model": self.model,
            "messages": [{"role": "system", "content": "\n\n".join(system)}, {"role": "user", "content": user}],
            "tools": [{"type": "function", "function": {"name": tool["name"], "description": tool["description"],
                                                        "parameters": tool["input_schema"]}}],
            "tool_choice": self.tool_choice,
            **sampling_for(self.reasoning_effort),          # vendor-recommended sampling for the mode in use
            "max_tokens": self.max_tokens,
            **self.extra_body,
        }
        if self.temperature is not None:                    # explicit override, e.g. 0 for a deterministic run
            body["temperature"] = self.temperature
        rec_sampling = {k: body.get(k) for k in ("temperature", "top_p", "top_k", "min_p", "presence_penalty")}
        rec: dict[str, Any] = {"t": time.time(), "item_id": getattr(self._local, "item_id", None), "user_message": user,
                               "system_chars": sum(len(s) for s in system), "reasoning_effort": self.reasoning_effort,
                               "sampling": rec_sampling}
        t0 = time.perf_counter()
        try:
            r = httpx.post(self.base_url + "/chat/completions", json=body, timeout=self.timeout_s)
            r.raise_for_status()
            data = r.json()
        except (httpx.HTTPError, ValueError) as e:
            rec.update(ms=round((time.perf_counter() - t0) * 1000), error=f"{type(e).__name__}: {e}")
            self._keep(rec)
            raise TranslationError(rec["error"]) from e
        rec["ms"] = round((time.perf_counter() - t0) * 1000)
        choice = data["choices"][0]
        msg = choice.get("message") or {}
        # llama-server returns the model's thinking in `reasoning_content`, separate from `content` and `tool_calls`;
        # only the tool call's arguments go on to Amazon's reader, so thinking text can never reach it.
        content = msg.get("content") or ""
        rec.update(finish_reason=choice.get("finish_reason"), usage=data.get("usage"), timings=data.get("timings"),
                   reasoning=(msg.get("reasoning_content") or "")[:8000], reasoning_chars=len(msg.get("reasoning_content") or ""),
                   content=content[:2000], think_tags_in_content="<think>" in content or "</think>" in content,
                   raw_tool_calls=msg.get("tool_calls"))
        rec["reasoning_tokens"] = self._count_tokens(msg.get("reasoning_content") or "")
        calls = [c for c in (msg.get("tool_calls") or []) if (c.get("function") or {}).get("name") == tool["name"]]
        if not calls:
            rec["error"] = f"no call to {tool['name']} (finish_reason {choice.get('finish_reason')!r})"
            self._keep(rec)
            raise TranslationError(rec["error"])
        raw = calls[0]["function"].get("arguments")
        try:
            args = json.loads(raw) if isinstance(raw, str) else raw
        except ValueError as e:
            rec["error"] = f"tool arguments are not JSON: {e}"
            self._keep(rec)
            raise TranslationError(rec["error"]) from e
        rec["tool_arguments"] = args
        self._keep(rec)
        return args

    def _count_tokens(self, text):
        """Thinking tokens, counted by the server's own tokenizer (llama-server's /tokenize)."""
        if not text:
            return 0
        try:
            r = httpx.post(self.base_url.rsplit("/v1", 1)[0] + "/tokenize", json={"content": text}, timeout=30)
            return len(r.json().get("tokens") or [])
        except Exception:
            return None

    def _keep(self, rec):
        with self._lock:
            self.trace.append(rec)
