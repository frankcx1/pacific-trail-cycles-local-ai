# Translator bench: qwen4_promo_check as the Chronos-3 text-steering translator

Run 2026-12-05T09:43:19. Model `qwen4-35b-a3b` on this machine through llama.cpp; Amazon's translator prompts and reply reader unchanged; no Bedrock, no cloud call. History ends 2026-06-12, so forecast day 1 is Saturday 2026-06-13. Both curves (unsteered and steered) are forecast with cross-learning off.

## Verdict

A stated percentage does come through on a higher-volume series. The note "Spring commuter promo runs next Saturday
and Sunday, June 20-21. The last two promo weekends lifted our commuter e-bike sales roughly 40%" was given to
Downtown three times at `low`. All three runs placed one positive level shift on exactly that weekend, and Chronos-3
moved Downtown commuter e-bikes from 15 and 5 to 18 and 10 on the Saturday and Sunday: 20 units becomes 28, a lift of
40%, with the other twelve days within 3% of unsteered.

So the earlier demo-fleet result (a stated 50-60% that arrives as +11% to +22%) is about the series, not the
translator: Trailhead gravel sells 1 to 5 a day, Downtown commuter e-bikes 5 to 17.

Latency for the same note was 4, 15 and 93 seconds. The 93-second run thought for about 8,000 tokens and still gave
the same answer as the 4-second run. That long tail is what the thinking cap tested in
`docs/translator_bench_qwen4_low_budget2000.md` is meant to remove.

## Recommendation

Use this promo note (Downtown, commuter e-bikes) for the upward-bend beat in the video, and keep the Trailhead
demo-fleet note in the test suite as the honest counter-example. Nothing in Amazon's prompt was changed.

Sampling is Alibaba's recommendation per mode (thinking: temperature 1.0, top_p 0.95, top_k 20, min_p 0; thinking off: temperature 0.7, top_p 0.80, top_k 20, presence_penalty 1.5). At these temperatures a single run is one sample, not a guarantee.

## Summary

| Note | Effort | Verdict | First pass valid | Retries | Seconds | Thinking tokens | Kept / dropped | Fell back | Biggest one-day move on the note's main category |
|---|---|---|---|---|---|---|---|---|---|
| promo_quantified_high_volume #1 | low | PASS | True | 0 | 14.9 | 1014 | 1 / 0 | False | commuter_ebike Sun 06-21: 5 to 10 units (+100%) |
| promo_quantified_high_volume #2 | low | PASS | True | 0 | 93.3 | 8401 | 1 / 0 | False | commuter_ebike Sun 06-21: 5 to 10 units (+100%) |
| promo_quantified_high_volume #3 | low | PASS | True | 0 | 4.2 | 145 | 1 / 0 | False | commuter_ebike Sun 06-21: 5 to 10 units (+100%) |

"First pass valid" = Amazon's reader accepted the first reply without an error. "Fell back" = the note ended with no usable statement, so Chronos-3 would forecast that branch unsteered. "Seconds" = wall-clock for the whole translation of that note, retries included.

## Stability across repeats

| Note | Effort | Runs | Passed | Statements kept per run | Seconds per run | Median on the main category in the expected days, as a multiple of unsteered | Days the event was placed on |
|---|---|---|---|---|---|---|---|
| promo_quantified_high_volume | low | 3 | 3 | 1 1 1 | 14.9 93.3 4.2 | x1.4 x1.4 x1.4 | [[7, 8]] |

## Check 1: real speed vs. retries

| Effort | Notes passed | Total seconds (retries included) | Thinking tokens | Output tokens | Retries | First-pass valid | Fell back to unsteered when it should have steered |
|---|---|---|---|---|---|---|---|
| low | 3 of 3 | 112.4 | 9560 | 10128 | 0 | 3 of 3 | 0 |

With repeats, checks 2 and 3 below quote the first run of each note; the stability table above covers all runs.

## Check 2: restraint on the no-op note


## Check 3: signal on the curve, and the swapped-branch control

Deltas are against the unsteered forecast with cross-learning off.


## Recommendation

- Nominated reasoning effort (most notes passed, then least total time): **`low`** (3 passed, 112.4 s in total).
- This is ONE pass per note at the vendor's sampling temperature, so a single pass or fail is one sample. Before the control-room UI is unlocked, a stability pass of 3 to 5 repeats on the nominated effort is recommended, weighted toward the cases where a wrong answer is silent: the routine no-op note and the swapped-branch control (a statement there bends a curve nobody asked to bend), plus the street-fair note for curve consistency.

## Each case

### promo_quantified_high_volume at effort `low`: PASS

- What it tests: a stated percentage on a HIGHER-volume series (Downtown commuter e-bikes, 5 to 17 a day)
- Branch: B01_DOWNTOWN
- Note: "Spring commuter promo runs next Saturday and Sunday, June 20-21. The last two promo weekends lifted our commuter e-bike sales roughly 40%."
- Expected: {"statements": "some", "direction": "up", "window": [7, 8], "targets": ["commuter_ebike"], "ratio": [1.2, 1.6]}
- Attempts 1, retries 0, 14.9 s, thinking tokens 1014, output tokens 1193, sampling {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0}
- Statements written 1, kept 1, dropped 0; fell back to unsteered: False; reader errors: none
- Unplaced events reported by the model: none
- Translated statements (exactly as kept):
  - `level_shift` on `commuter_ebike`, steps [[7, 8]]: a temporary positive level shift, occurring at 7 steps into the forecast window, returning to the previous baseline 9 steps into the forecast window, with a height about 29% of its recent level.

| Category | Unsteered median, 14 days | Steered median, 14 days | In the expected window | Outside it |
|---|---|---|---|---|
| commuter_ebike | 16 8 12 14 14 13 11 15 5 12 14 14 15 15 | 16 8 11 13 14 14 13 18 10 11 13 14 14 13 | x1.4 | x0.975 |
| gravel_road | 2 1 0 1 1 1 1 2 1 0 1 1 1 1 | 1 0 0 0 1 1 1 1 0 0 1 1 1 1 | x0.333 | x0.727 |
| service_bay | 19 11 24 24 23 23 21 20 11 24 23 23 23 21 | 19 12 25 24 23 23 21 21 12 24 24 24 23 22 | x1.065 | x1.019 |

Biggest single-day move: commuter_ebike Sun 06-21: 5 to 10 units (+100%)

### promo_quantified_high_volume at effort `low`: PASS

- What it tests: a stated percentage on a HIGHER-volume series (Downtown commuter e-bikes, 5 to 17 a day)
- Branch: B01_DOWNTOWN
- Note: "Spring commuter promo runs next Saturday and Sunday, June 20-21. The last two promo weekends lifted our commuter e-bike sales roughly 40%."
- Expected: {"statements": "some", "direction": "up", "window": [7, 8], "targets": ["commuter_ebike"], "ratio": [1.2, 1.6]}
- Attempts 1, retries 0, 93.3 s, thinking tokens 8401, output tokens 8612, sampling {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0}
- Statements written 1, kept 1, dropped 0; fell back to unsteered: False; reader errors: none
- Unplaced events reported by the model: none
- Translated statements (exactly as kept):
  - `level_shift` on `commuter_ebike`, steps [[7, 8]]: a temporary positive level shift, occurring at 7 steps into the forecast window, returning to the previous baseline 9 steps into the forecast window, with a height about 29% of its recent level.

| Category | Unsteered median, 14 days | Steered median, 14 days | In the expected window | Outside it |
|---|---|---|---|---|
| commuter_ebike | 16 8 12 14 14 13 11 15 5 12 14 14 15 15 | 16 8 11 13 14 14 13 18 10 11 13 14 14 13 | x1.4 | x0.975 |
| gravel_road | 2 1 0 1 1 1 1 2 1 0 1 1 1 1 | 1 0 0 0 1 1 1 1 0 0 1 1 1 1 | x0.333 | x0.727 |
| service_bay | 19 11 24 24 23 23 21 20 11 24 23 23 23 21 | 19 12 25 24 23 23 21 21 12 24 24 24 23 22 | x1.065 | x1.019 |

Biggest single-day move: commuter_ebike Sun 06-21: 5 to 10 units (+100%)

### promo_quantified_high_volume at effort `low`: PASS

- What it tests: a stated percentage on a HIGHER-volume series (Downtown commuter e-bikes, 5 to 17 a day)
- Branch: B01_DOWNTOWN
- Note: "Spring commuter promo runs next Saturday and Sunday, June 20-21. The last two promo weekends lifted our commuter e-bike sales roughly 40%."
- Expected: {"statements": "some", "direction": "up", "window": [7, 8], "targets": ["commuter_ebike"], "ratio": [1.2, 1.6]}
- Attempts 1, retries 0, 4.2 s, thinking tokens 145, output tokens 323, sampling {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0}
- Statements written 1, kept 1, dropped 0; fell back to unsteered: False; reader errors: none
- Unplaced events reported by the model: none
- Translated statements (exactly as kept):
  - `level_shift` on `commuter_ebike`, steps [[7, 8]]: a temporary positive level shift, occurring at 7 steps into the forecast window, returning to the previous baseline 9 steps into the forecast window, with a height about 29% of its recent level.

| Category | Unsteered median, 14 days | Steered median, 14 days | In the expected window | Outside it |
|---|---|---|---|---|
| commuter_ebike | 16 8 12 14 14 13 11 15 5 12 14 14 15 15 | 16 8 11 13 14 14 13 18 10 11 13 14 14 13 | x1.4 | x0.975 |
| gravel_road | 2 1 0 1 1 1 1 2 1 0 1 1 1 1 | 1 0 0 0 1 1 1 1 0 0 1 1 1 1 | x0.333 | x0.727 |
| service_bay | 19 11 24 24 23 23 21 20 11 24 23 23 23 21 | 19 12 25 24 23 23 21 21 12 24 24 24 23 22 | x1.065 | x1.019 |

Biggest single-day move: commuter_ebike Sun 06-21: 5 to 10 units (+100%)
