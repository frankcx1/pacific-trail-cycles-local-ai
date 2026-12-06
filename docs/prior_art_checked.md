# Prior art for Qwen + Chronos, checked against the sources (2026-12-05)

Each project in `C:\vibe\salestracker\qwen_chronos_reference_implementation_guide.md` was opened and read by a
research agent. All five exist. Several descriptions in the guide needed correcting; the corrections matter for
what we can honestly say in the demo.

## What exists, and what it really is

| Project | Exists | What the guide says | What the source shows |
|---|---|---|---|
| Cast-R1 | Yes, moved to `github.com/ustc-time-series/Cast-R1` | Qwen3-8B + Chronos-2, local tool calling | True, but Qwen is served by vLLM (not llama.cpp). Forecasters sit behind a separate FastAPI service (`model_server.py`, `/health`, `/models`, `/predict`). The LLM's tools take no numbers. Trained weights are not published. The 8.41% MSE gain is from their README, which also says the text and no-text runs are "not a controlled context ablation". |
| TimeOmni-o1 | Yes, `github.com/OpenTSLab/TimeOmni-o1` | Qwen3.5 + Chronos-2 coupled by LoRA and cross-attention | True. It is a jointly trained research model in one process, with no service and no released weights or numbers. Useful idea: test with shuffled events and counterfactual edits. |
| DoubleCast | Yes, arXiv 2603.12451 (ServiceNow) | Qwen text encoder + Chronos encoder | It conditions the decoder of the ORIGINAL Chronos-T5 on Qwen3-14B hidden states. Stated pitfalls: bad context makes forecasts worse than no context; swapped context raises error 26.5%; dated events "smear". |
| forecast-engine | Yes, `github.com/seblessa/forecast-engine` | Chronos behind FastAPI | True, and no LLM involved. Clean request/response contract (long-format quantiles, strict schema). |
| ephemeris-mcp | Yes, `github.com/TensorLink-AI/ephemeris-mcp` | Chronos-2 as an MCP server | It is a bridge to a HOSTED, PAID service. Nothing runs locally. Its usage guidance is worth copying: never pad or invent points, report the band not just the median. |

## Official Chronos-3 (the part we build on)

- Text steering is two steps: an LLM translates text into typed statements, then `predict_df(text=...)` forecasts.
  The statements are embedded locally by Qwen3-Embedding-0.6B.
- Amazon's translator prompt opens with: "A wrong or unsupported statement makes its forecast WORSE than no
  statement". An empty statement list is a valid answer.
- Amazon tested translators with Claude 5.5 (Opus, Haiku), GPT-6.1-sol, gpt-oss-120b and GLM 5, through Bedrock.
  Nothing on Qwen or on local models. No example of a custom translator exists in the repo, tests or issues.
- The reply reader recomputes step positions from dates, drops invalid statements, retries up to three times,
  and forecasts without text if translation fails.
- Limits when text is used: horizon up to 1,024 steps, no cross-learning, one translation per forecast window.
- No public example of Qwen via llama.cpp wired to Chronos turned up in search.

## What this means for the showcase

1. Nobody has published a local, non-Bedrock translator for Chronos-3. Ours (`backend/local_translator.py`) is
   new, and it reuses Amazon's prompts and reply validation unchanged, so the only thing that changes is which
   LLM answers.
2. We copy three patterns: Chronos behind a small HTTP service with a strict schema (forecast-engine, Cast-R1);
   the LLM never passes numbers into forecasting (Cast-R1); totals and peaks come from the aggregation head, not
   from adding per-day medians.
3. We add the control the research papers insist on: every steered forecast is shown against the unsteered
   baseline, and the test suite includes a swapped-note check (the street-fair note attached to the wrong branch
   should not produce the same bend).

## Claims we could not verify

- Any measured accuracy of Qwen, or any local model, as a Chronos-3 translator. None was found, so the demo
  measures it rather than assumes it.
- Cast-R1's published results cannot be reproduced from the repo (weights and its text data are not shipped).
