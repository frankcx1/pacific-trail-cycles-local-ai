# MTP speculative decoding check: should the showcase run Qwen4 with its drafter on?

Run 2026-12-05, 11:17 to 11:36 PST, GPU 1 (RTX 3090), llama.cpp b13001. Raw data: `docs/mtp_check.json` (decode
test) and `docs/mtp_check_end_to_end.json` (pipeline test). Scripts: `tests/mtp_check.py`, `tests/verify_pipeline.py`.

## Verdict

**Leave it off for the showcase.** The drafter makes Qwen4 write a single long structured answer about 17 to 20%
faster, but the real pipeline, which is many short calls, ran about 25% slower with it on, at both settings tried,
and it leaves only 0.7 GB free on GPU 1.

## 1. Is the MTP head inside our model file?

No. The showcase model (our Q4_K_M conversion of the official weights, three parts, 882 tensors) contains no MTP
tensors and no drafter settings. Alibaba ships the MTP head as part of the weights; converted for llama.cpp it is a
separate 1.07 GB file (32 tensors), and we have our own conversion of it on D:. So the server command so far has not
used it: `--spec-type` was never set. Enabling it means adding
`--spec-type draft-mtp -md <drafter file> -ngld 99 --spec-draft-n-max N`.

## 2. Decode speed on one request (temperature 0, three repeats each, first call discarded)

Context 32,768, no image projector, so all four configurations fit comfortably.

| Configuration | Translator call (structured tool-call output) | Plain prose, 400 tokens | Drafts accepted (translator) | GPU 1 memory |
|---|---|---|---|---|
| No drafter | 96.7 tokens/sec | 101.0 tokens/sec | - | 21,908 MiB |
| MTP, up to 1 draft token | 113.5 tokens/sec (+17%) | 103.0 tokens/sec (+2%) | 89% (758 of 852) | 22,878 MiB |
| MTP, up to 2 draft tokens | 116.5 tokens/sec (+20%) | 102.7 tokens/sec (+2%) | 66% (1,251 of 1,890) | 22,880 MiB |
| MTP, up to 3 draft tokens (llama.cpp default) | 107.6 tokens/sec (+11%) | 103.0 tokens/sec (+2%) | 42% (1,400 of 3,303) | 22,880 MiB |

- The drafter helps most where the text is predictable (the translator's JSON), and barely on prose.
- Two draft tokens is the best setting; three wastes work on rejected drafts. This matches last night's benchmark,
  which used the default of three on a prose task and measured a 6% loss.
- The drafter costs about 970 MiB.
- Wall-clock seconds for the translator call are NOT comparable across rows: at temperature 0 the four
  configurations wrote answers of different lengths (1,610 to 2,502 tokens). Tokens per second is the fair measure.

## 3. End to end: the four-day verification, everything real

Showcase configuration (image projector loaded). With the drafter the context had to be trimmed from 40,960 to
32,768 to fit. All three runs passed 23 of 23 checks.

| Configuration | Parse (16 messages) | Translate (3 new notes) | Ops brief (4) | Chronos-3 | Total, 4 days | GPU 1 at the end |
|---|---|---|---|---|---|---|
| No drafter (run 10) | 75.5 s | 41.0 s | 38.7 s | 12.0 s | **173 s** | 23,086 of 24,576 MiB |
| MTP, up to 2 draft tokens | 92.5 s | 55.5 s | 47.6 s | 12.8 s | 220 s | 23,869 MiB |
| MTP, up to 1 draft token | 93.6 s | 55.3 s | 46.5 s | 13.8 s | 215 s | 23,861 MiB |

- Parsing is the clearest comparison, because the three runs wrote almost the same amount (3,341 to 3,433 tokens):
  76 seconds without the drafter, 93 and 94 with it. It was slower on every one of the four days at both settings.
- Draft acceptance over a whole run was 57% (two tokens) and 78% (one token), lower than on the single long request.
- I measured the slowdown; I did not measure its cause. The pipeline is many short, schema-constrained calls that
  alternate with a 20,000-token translator prompt, which is a different workload from one long generation.
- Caveat: these are single runs at the vendor's sampling temperature, so the translate and brief rows carry
  run-to-run variation (different amounts of thinking and text). The parse row does not have that excuse.

## 4. Memory

With the image projector and the drafter both loaded, GPU 1 sat at 23.3 of 24.0 GB (23,869 of 24,576 MiB), about 0.7 GB free, even after
trimming the context. That is too little margin for a recorded demo on a machine with a history of GPU driver
resets. Quantising the KV cache would buy some room but changes the model's numerics, and there is no speed gain to
buy it for.

## Recommendation

- Showcase server: no drafter, context 40,960, image projector loaded. This is the configuration every verification
  run since run 7 has passed on, and it has been restored.
- If a future workload is one long structured generation (a big extraction or report), MTP with
  `--spec-draft-n-max 2` is worth turning on for that job.

## Reported vs. measured

| Claim | Measured here |
|---|---|
| Qwen4's built-in multi-token prediction speeds up local inference | True for one long structured answer (+17 to +20% tokens/sec with one or two draft tokens). On prose, +2%. In a pipeline of short calls, about 25% slower end to end. |
