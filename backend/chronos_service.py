"""Chronos-3 forecast service (port 8082). Holds one Chronos-3 checkpoint and its text encoder on one GPU.

Endpoints
  GET  /health                 model, device, VRAM, whether the text encoder is loaded
  POST /forecast               per-step quantile forecasts; optional `texts` (translated statements) to steer
  POST /aggregate              direct forecast of the SUM / MAX / MIN over a window (Chronos-3 aggregation head)
  POST /translate              manager notes -> Chronos-3 statements, through the local Qwen4 endpoint

Everything is local: the checkpoint is read from disk, the text encoder from the local Hugging Face cache with
HF_HUB_OFFLINE=1, and the translator talks to llama-server on this machine. No AWS credentials are read.

Run:  python chronos_service.py            (env: PTC_CHRONOS=large|base|small|mini|tiny, PTC_CHRONOS_DEVICE=cuda|cpu,
                                             PTC_QWEN_URL=http://127.0.0.1:8081/v1)
"""
import os
import sys
import time
from dataclasses import asdict

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MODELS = os.path.join(os.path.dirname(ROOT), "models")
os.environ.setdefault("HF_HOME", os.path.join(MODELS, "hf_cache"))
os.environ.setdefault("HF_HUB_OFFLINE", "1")
os.environ.setdefault("TRANSFORMERS_OFFLINE", "1")
for k in ("AWS_ACCESS_KEY_ID", "AWS_SECRET_ACCESS_KEY", "AWS_SESSION_TOKEN", "AWS_PROFILE"):
    os.environ.pop(k, None)                      # make "no AWS credentials" true for this process, whatever the shell has

import pandas as pd
import torch
import uvicorn
from chronos import Chronos3Pipeline
from chronos.chronos3.text import ForecastTexts, ItemTranslation, Statement
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from local_translator import LocalQwenTranslator

SIZE = os.environ.get("PTC_CHRONOS", "large")
DEVICE = os.environ.get("PTC_CHRONOS_DEVICE", "cuda" if torch.cuda.is_available() else "cpu")
QWEN_URL = os.environ.get("PTC_QWEN_URL", "http://127.0.0.1:8081/v1")
QWEN_MODEL = os.environ.get("PTC_QWEN_MODEL", "qwen4-35b-a3b")
PORT = int(os.environ.get("PTC_CHRONOS_PORT", "8082"))
COVARIATES = ["rain_mm", "temp_c"]

app = FastAPI(title="Pacific Trail Cycles - Chronos-3 service")
STATE: dict = {}


def pipeline():
    if "pipe" not in STATE:
        t0 = time.perf_counter()
        STATE["pipe"] = Chronos3Pipeline.from_pretrained(os.path.join(MODELS, f"chronos-3-{SIZE}"), device_map=DEVICE)
        STATE["load_s"] = round(time.perf_counter() - t0, 2)
    return STATE["pipe"]


def vram():
    if DEVICE != "cuda":
        return None
    return {"allocated_mib": round(torch.cuda.memory_allocated() / 2**20), "reserved_mib": round(torch.cuda.memory_reserved() / 2**20),
            "peak_mib": round(torch.cuda.max_memory_allocated() / 2**20), "gpu": torch.cuda.get_device_name(0)}


# ---------------------------------------------------------------- payloads
class Series(BaseModel):
    rows: list[dict]                       # past, wide: item_id (branch), timestamp, <one column per target>, rain_mm, temp_c
    future: list[dict] | None = None       # known future covariates: item_id, timestamp, rain_mm, temp_c
    targets: list[str] = ["commuter_ebike", "gravel_road", "service_bay"]   # forecast jointly per item (multivariate)
    prediction_length: int = 14
    quantile_levels: list[float] = [0.05, 0.1, 0.5, 0.9, 0.95]
    texts: dict | None = None              # a ForecastTexts as returned by /translate
    use_covariates: bool = True
    cross_learning: bool = True            # Chronos-3 turns this off itself for items with text; set False on the
                                           # unsteered baseline too when the two curves are compared


class Aggregate(Series):
    aggregation: str = "sum"               # sum | max | min
    window: int = 14                       # aggregate over the first `window` forecast steps
    quantile_levels: list[float] = [0.1, 0.5, 0.9]


class Translate(BaseModel):
    rows: list[dict]
    future: list[dict] | None = None
    targets: list[str] = ["commuter_ebike", "gravel_road", "service_bay"]
    prediction_length: int = 14
    notes: dict[str, str | dict[str, str]]  # item_id (branch) -> note, or named fields e.g. {"about_this_series": ..., "manager_note": ...}
    temperature: float | None = None       # None = Alibaba's recommended sampling for the mode; a number overrides it
    reasoning_effort: str | None = None    # xhigh | high | low | off ; None = the model's default (high for Qwen4)
    qwen_url: str | None = None            # override the endpoint (used to try other local models as translators)
    qwen_model: str | None = None
    max_attempts: int = 3
    max_tokens: int = 16384                # output cap per LLM call, thinking included
    thinking_budget_tokens: int | None = None   # cap on thinking tokens per call (None = uncapped)
    use_covariates: bool = True


def frames(p: Series):
    df = pd.DataFrame(p.rows)
    df["timestamp"] = pd.to_datetime(df["timestamp"])
    cols = ["item_id", "timestamp"] + list(p.targets) + ([c for c in COVARIATES if c in df.columns] if p.use_covariates else [])
    for t in p.targets:                      # a missing or quarantined day arrives as null and stays a gap (NaN)
        df[t] = pd.to_numeric(df[t], errors="coerce")
    df = df[cols].sort_values(["item_id", "timestamp"]).reset_index(drop=True)
    fut = None
    if p.future and p.use_covariates:
        fut = pd.DataFrame(p.future)
        fut["timestamp"] = pd.to_datetime(fut["timestamp"])
        fut = fut[["item_id", "timestamp"] + [c for c in COVARIATES if c in fut.columns]]
        fut = fut.sort_values(["item_id", "timestamp"]).reset_index(drop=True)
    return df, fut


def texts_to_dict(ft: ForecastTexts) -> dict:
    items = {k: {**asdict(v), "cutoff": v.cutoff.isoformat()} for k, v in ft.items.items()}
    return {**asdict(ft), "items": items}


def texts_from_dict(d: dict) -> ForecastTexts:
    def statement(s):
        return Statement(**{**s, "episodes": tuple((a, b) for a, b in s["episodes"]), "lows": tuple(s["lows"]),
                            "value_hints": tuple(s["value_hints"])})
    items = {k: ItemTranslation(cutoff=pd.Timestamp(v["cutoff"]), statements=tuple(statement(s) for s in v["statements"]))
             for k, v in d["items"].items()}
    return ForecastTexts(freq=d["freq"], prediction_length=d["prediction_length"], text_version=d["text_version"],
                         items=items, failures=d.get("failures", {}))


def tidy(pred: pd.DataFrame) -> list[dict]:
    out = pred.copy()
    for c in out.columns:
        if str(out[c].dtype).startswith("datetime"):
            out[c] = out[c].dt.strftime("%Y-%m-%d")
    out.columns = [str(c) for c in out.columns]
    return out.to_dict(orient="records")


# ---------------------------------------------------------------- endpoints
@app.get("/health")
def health():
    pipe = STATE.get("pipe")
    return {"status": "ok", "model": f"chronos-3-{SIZE}", "device": DEVICE, "loaded": pipe is not None,
            "load_s": STATE.get("load_s"), "vram": vram(), "torch": torch.__version__,
            "text_encoder_loaded": bool(pipe is not None and getattr(pipe.text_encoder, "model", None) is not None),
            "hf_offline": os.environ.get("HF_HUB_OFFLINE"), "aws_credentials_in_env": any(k.startswith("AWS_") for k in os.environ),
            "qwen_url": QWEN_URL}


@app.post("/forecast")
def forecast(p: Series):
    df, fut = frames(p)
    text = texts_from_dict(p.texts) if p.texts else None
    t0 = time.perf_counter()
    try:
        pred = pipeline().predict_df(df, future_df=fut, target=list(p.targets), prediction_length=p.prediction_length,
                                     quantile_levels=p.quantile_levels, text=text, cross_learning=p.cross_learning)
    except Exception as e:
        raise HTTPException(500, f"{type(e).__name__}: {e}")
    return {"ms": round((time.perf_counter() - t0) * 1000), "steered": text is not None, "cross_learning": p.cross_learning,
            "rows": tidy(pred), "vram": vram()}


@app.post("/aggregate")
def aggregate(p: Aggregate):
    df, fut = frames(p)
    text = texts_from_dict(p.texts) if p.texts else None
    t0 = time.perf_counter()
    try:
        pred = pipeline().predict_df(df, future_df=fut, target=list(p.targets), prediction_length=p.prediction_length,
                                     quantile_levels=p.quantile_levels, aggregation=p.aggregation,
                                     aggregation_indices=range(p.window), text=text, cross_learning=p.cross_learning)
    except Exception as e:
        raise HTTPException(500, f"{type(e).__name__}: {e}")
    return {"ms": round((time.perf_counter() - t0) * 1000), "aggregation": p.aggregation, "window": p.window,
            "rows": tidy(pred), "vram": vram()}


@app.post("/translate")
def translate(p: Translate):
    df, fut = frames(p)
    ctx = pipeline().model_context_length
    tr = LocalQwenTranslator(p.qwen_url or QWEN_URL, p.qwen_model or QWEN_MODEL, temperature=p.temperature,
                             reasoning_effort=p.reasoning_effort, context_length=ctx, max_attempts=p.max_attempts,
                             max_tokens=p.max_tokens, thinking_budget_tokens=p.thinking_budget_tokens)
    t0 = time.perf_counter()
    try:
        ft = tr.translate_df(df, dict(p.notes), prediction_length=p.prediction_length, future_df=fut,
                             target=list(p.targets))
    except Exception as e:
        raise HTTPException(500, f"{type(e).__name__}: {e}")
    ms = round((time.perf_counter() - t0) * 1000)
    calls = [{k: c.get(k) for k in ("item_id", "ms", "finish_reason", "usage", "timings", "error", "reader_error",
                                    "tool_arguments", "raw_tool_calls", "reasoning", "reasoning_chars", "content",
                                    "think_tags_in_content", "raw_statements", "kept_statements", "dropped_statements",
                                    "unplaced_events", "reasoning_effort", "reasoning_tokens", "sampling")} for c in tr.trace]
    report = tr.item_report()
    for item_id in p.notes:                 # an item with a note but no usable statements is forecast unsteered
        report.setdefault(str(item_id), {"attempts": 0, "retries": 0, "errors": []})
        report[str(item_id)]["fell_back_to_unsteered"] = not (ft.items.get(str(item_id)) and ft.items[str(item_id)].statements)
    return {"ms": ms, "texts": texts_to_dict(ft), "failures": ft.failures, "calls": calls, "items": report,
            "translator": {"class": "LocalQwenTranslator", "endpoint": p.qwen_url or QWEN_URL, "model": p.qwen_model or QWEN_MODEL,
                           "reasoning_effort": p.reasoning_effort or "model default",
                           "thinking_budget_tokens": p.thinking_budget_tokens,
                           "prompts": "Amazon's own (chronos/chronos3/text/prompts/v1), unchanged"}}


if __name__ == "__main__":
    if os.environ.get("PTC_PRELOAD", "1") == "1":
        pipeline()
        print(f"chronos-3-{SIZE} on {DEVICE} loaded in {STATE['load_s']} s; {vram()}", flush=True)
    uvicorn.run(app, host="127.0.0.1", port=PORT, log_level="warning")
