# Translator bench: qwen4_whiteboard_forms as the Chronos-3 text-steering translator

Run 2026-12-05T10:02:10. Model `qwen4-35b-a3b` on this machine through llama.cpp; Amazon's translator prompts and reply reader unchanged; no Bedrock, no cloud call. History ends 2026-06-12, so forecast day 1 is Saturday 2026-06-13. Both curves (unsteered and steered) are forecast with cross-learning off.

## Verdict

How the whiteboard text is worded does not matter: the raw multi-line transcription and a tidy one-sentence version
both produced "values at exactly 0 while it lasts" on the right two days, and Trailhead gravel went to zero, in 5 of
5 runs each (`low`, 2,000-token thinking cap, 5 to 35 seconds).

This test was run because end-to-end verification run 6 read the photo correctly but translated it weakly (a mild
"negative level shift" instead of zero). Since the wording is not the cause, the difference was the dating: in the
pipeline the limit was dated from the day the photo arrived, a day the forecast does not cover. It is now dated from
the first forecast day.

Sampling is Alibaba's recommendation per mode (thinking: temperature 1.0, top_p 0.95, top_k 20, min_p 0; thinking off: temperature 0.7, top_p 0.80, top_k 20, presence_penalty 1.5). At these temperatures a single run is one sample, not a guarantee. Thinking was capped at 2000 tokens per call.

## Summary

| Note | Effort | Verdict | First pass valid | Retries | Seconds | Thinking tokens | Kept / dropped | Fell back | Biggest one-day move on the note's main category |
|---|---|---|---|---|---|---|---|---|---|
| whiteboard_raw_transcription #1 | low | PASS | False | 1 | 34.9 | 2594 | 1 / 0 | False | gravel_road Sat 06-13: 5 to 0 units (-100%) |
| whiteboard_one_sentence #1 | low | PASS | True | 0 | 10.5 | 655 | 1 / 0 | False | gravel_road Sat 06-13: 5 to 0 units (-100%) |
| whiteboard_raw_transcription #2 | low | PASS | True | 0 | 21.5 | 1757 | 1 / 0 | False | gravel_road Sat 06-13: 5 to 0 units (-100%) |
| whiteboard_one_sentence #2 | low | PASS | True | 0 | 12.2 | 835 | 1 / 0 | False | gravel_road Sat 06-13: 5 to 0 units (-100%) |
| whiteboard_raw_transcription #3 | low | PASS | True | 0 | 9.2 | 525 | 1 / 0 | False | gravel_road Sat 06-13: 5 to 0 units (-100%) |
| whiteboard_one_sentence #3 | low | PASS | True | 0 | 12.0 | 797 | 1 / 0 | False | gravel_road Sat 06-13: 5 to 0 units (-100%) |
| whiteboard_raw_transcription #4 | low | PASS | True | 0 | 5.0 | 193 | 1 / 0 | False | gravel_road Sat 06-13: 5 to 0 units (-100%) |
| whiteboard_one_sentence #4 | low | PASS | True | 0 | 17.5 | 1346 | 1 / 0 | False | gravel_road Sat 06-13: 5 to 0 units (-100%) |
| whiteboard_raw_transcription #5 | low | PASS | True | 0 | 7.5 | 440 | 1 / 0 | False | gravel_road Sat 06-13: 5 to 0 units (-100%) |
| whiteboard_one_sentence #5 | low | PASS | True | 0 | 9.7 | 565 | 1 / 0 | False | gravel_road Sat 06-13: 5 to 0 units (-100%) |

"First pass valid" = Amazon's reader accepted the first reply without an error. "Fell back" = the note ended with no usable statement, so Chronos-3 would forecast that branch unsteered. "Seconds" = wall-clock for the whole translation of that note, retries included.

## Stability across repeats

| Note | Effort | Runs | Passed | Statements kept per run | Seconds per run | Median on the main category in the expected days, as a multiple of unsteered | Days the event was placed on |
|---|---|---|---|---|---|---|---|
| whiteboard_raw_transcription | low | 5 | 5 | 1 1 1 1 1 | 34.9 21.5 9.2 5.0 7.5 | x0.0 x0.0 x0.0 x0.0 x0.0 | [[0, 1]] |
| whiteboard_one_sentence | low | 5 | 5 | 1 1 1 1 1 | 10.5 12.2 12.0 17.5 9.7 | x0.0 x0.0 x0.0 x0.0 x0.0 | [[0, 1]] |

## Check 1: real speed vs. retries

| Effort | Notes passed | Total seconds (retries included) | Thinking tokens | Output tokens | Retries | First-pass valid | Fell back to unsteered when it should have steered |
|---|---|---|---|---|---|---|---|
| low | 10 of 10 | 140.0 | 9707 | 12200 | 1 | 9 of 10 | 0 |

With repeats, checks 2 and 3 below quote the first run of each note; the stability table above covers all runs.

## Check 2: restraint on the no-op note


## Check 3: signal on the curve, and the swapped-branch control

Deltas are against the unsteered forecast with cross-learning off.


## Recommendation

- Nominated reasoning effort (most notes passed, then least total time): **`low`** (10 passed, 140.0 s in total).
- This is ONE pass per note at the vendor's sampling temperature, so a single pass or fail is one sample. Before the control-room UI is unlocked, a stability pass of 3 to 5 repeats on the nominated effort is recommended, weighted toward the cases where a wrong answer is silent: the routine no-op note and the swapped-branch control (a statement there bends a curve nobody asked to bend), plus the street-fair note for curve consistency.

## Each case

### whiteboard_raw_transcription at effort `low`: PASS

- What it tests: the whiteboard exactly as the pipeline first passed it on: raw multi-line transcription plus the date line
- Branch: B02_TRAILHEAD
- Note: "Shop whiteboard: TRAILHEAD - SUPPLIER BOARD

Shimano brake shipment
delayed 5 days
0 gravel builds available
until Monday

- call Reyes re: ETA
[Note received Friday 2026-06-12. Dates worked out on arrival: Saturday 2026-06-13 through Sunday 2026-06-14.]"
- Expected: {"statements": "some", "direction": "down", "window": [0, 1], "targets": ["gravel_road"], "ratio": [0.0, 0.5]}
- Attempts 2, retries 1, 34.9 s, thinking tokens 2594, output tokens 3080, sampling {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0}
- Statements written 1, kept 1, dropped 0; fell back to unsteered: False; reader errors: ["no call to emit_multivariate_translation (finish_reason 'stop')"]
- Unplaced events reported by the model: ['The Shimano brake shipment being delayed 5 days is the cause of the zero-gravel-builds note but adds no separately dated or quantified change to any column.', 'The phone call to Reyes about the ETA is an administrative side remark with no forecast effect stated.']
- Translated statements (exactly as kept):
  - `level_shift` on `gravel_road`, steps [[0, 1]]: a temporary negative level shift, occurring at 0 steps into the forecast window, returning to the previous baseline 2 steps into the forecast window, with values at exactly 0 while it lasts.

| Category | Unsteered median, 14 days | Steered median, 14 days | In the expected window | Outside it |
|---|---|---|---|---|
| commuter_ebike | 7 5 3 3 3 4 5 6 4 3 3 3 4 5 | 6 5 3 3 3 4 5 6 5 3 3 3 4 5 | x0.917 | x1.022 |
| gravel_road | 5 4 2 1 1 2 3 5 4 1 1 1 2 4 | 0 0 1 1 1 2 3 5 3 1 1 1 2 4 | x0.0 | x0.926 |
| service_bay | 17 17 10 10 9 12 16 17 17 10 10 9 12 17 | 17 17 10 10 9 12 16 17 17 10 10 9 13 16 | x1.0 | x1.0 |

Biggest single-day move: gravel_road Sat 06-13: 5 to 0 units (-100%)

### whiteboard_one_sentence at effort `low`: PASS

- What it tests: the same whiteboard as one plain sentence plus the date line
- Branch: B02_TRAILHEAD
- Note: "Shop whiteboard, read from a photo: Shimano brake shipment delayed 5 days. 0 gravel builds available until Monday.
[Note received Friday 2026-06-12. Dates worked out on arrival: Saturday 2026-06-13 through Sunday 2026-06-14.]"
- Expected: {"statements": "some", "direction": "down", "window": [0, 1], "targets": ["gravel_road"], "ratio": [0.0, 0.5]}
- Attempts 1, retries 0, 10.5 s, thinking tokens 655, output tokens 909, sampling {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0}
- Statements written 1, kept 1, dropped 0; fell back to unsteered: False; reader errors: none
- Unplaced events reported by the model: ['Shimano brake shipment delayed 5 days: the note ties it only to the dated zero-stock window (Sat 2026-06-13 to Sun 2026-06-14) for builds, already stated; no separate effect on any other column is asserted.']
- Translated statements (exactly as kept):
  - `level_shift` on `gravel_road`, steps [[0, 1]]: a temporary negative level shift, occurring at 0 steps into the forecast window, returning to the previous baseline 2 steps into the forecast window, with values at exactly 0 while it lasts.

| Category | Unsteered median, 14 days | Steered median, 14 days | In the expected window | Outside it |
|---|---|---|---|---|
| commuter_ebike | 7 5 3 3 3 4 5 6 4 3 3 3 4 5 | 6 5 3 3 3 4 5 6 5 3 3 3 4 5 | x0.917 | x1.022 |
| gravel_road | 5 4 2 1 1 2 3 5 4 1 1 1 2 4 | 0 0 1 1 1 2 3 5 3 1 1 1 2 4 | x0.0 | x0.926 |
| service_bay | 17 17 10 10 9 12 16 17 17 10 10 9 12 17 | 17 17 10 10 9 12 16 17 17 10 10 9 13 16 | x1.0 | x1.0 |

Biggest single-day move: gravel_road Sat 06-13: 5 to 0 units (-100%)

### whiteboard_raw_transcription at effort `low`: PASS

- What it tests: the whiteboard exactly as the pipeline first passed it on: raw multi-line transcription plus the date line
- Branch: B02_TRAILHEAD
- Note: "Shop whiteboard: TRAILHEAD - SUPPLIER BOARD

Shimano brake shipment
delayed 5 days
0 gravel builds available
until Monday

- call Reyes re: ETA
[Note received Friday 2026-06-12. Dates worked out on arrival: Saturday 2026-06-13 through Sunday 2026-06-14.]"
- Expected: {"statements": "some", "direction": "down", "window": [0, 1], "targets": ["gravel_road"], "ratio": [0.0, 0.5]}
- Attempts 1, retries 0, 21.5 s, thinking tokens 1757, output tokens 1947, sampling {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0}
- Statements written 1, kept 1, dropped 0; fell back to unsteered: False; reader errors: none
- Unplaced events reported by the model: none
- Translated statements (exactly as kept):
  - `level_shift` on `gravel_road`, steps [[0, 1]]: a temporary negative level shift, occurring at 0 steps into the forecast window, returning to the previous baseline 2 steps into the forecast window, with values at exactly 0 while it lasts.

| Category | Unsteered median, 14 days | Steered median, 14 days | In the expected window | Outside it |
|---|---|---|---|---|
| commuter_ebike | 7 5 3 3 3 4 5 6 4 3 3 3 4 5 | 6 5 3 3 3 4 5 6 5 3 3 3 4 5 | x0.917 | x1.022 |
| gravel_road | 5 4 2 1 1 2 3 5 4 1 1 1 2 4 | 0 0 1 1 1 2 3 5 3 1 1 1 2 4 | x0.0 | x0.926 |
| service_bay | 17 17 10 10 9 12 16 17 17 10 10 9 12 17 | 17 17 10 10 9 12 16 17 17 10 10 9 13 16 | x1.0 | x1.0 |

Biggest single-day move: gravel_road Sat 06-13: 5 to 0 units (-100%)

### whiteboard_one_sentence at effort `low`: PASS

- What it tests: the same whiteboard as one plain sentence plus the date line
- Branch: B02_TRAILHEAD
- Note: "Shop whiteboard, read from a photo: Shimano brake shipment delayed 5 days. 0 gravel builds available until Monday.
[Note received Friday 2026-06-12. Dates worked out on arrival: Saturday 2026-06-13 through Sunday 2026-06-14.]"
- Expected: {"statements": "some", "direction": "down", "window": [0, 1], "targets": ["gravel_road"], "ratio": [0.0, 0.5]}
- Attempts 1, retries 0, 12.2 s, thinking tokens 835, output tokens 1070, sampling {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0}
- Statements written 1, kept 1, dropped 0; fell back to unsteered: False; reader errors: none
- Unplaced events reported by the model: ['Shimano brake shipment delayed 5 days: the note gives no stated effect of the delay itself on the other columns beyond the gravel builds being unavailable, so it is not placed on commuter_ebike or service_bay.']
- Translated statements (exactly as kept):
  - `level_shift` on `gravel_road`, steps [[0, 1]]: a temporary negative level shift, occurring at 0 steps into the forecast window, returning to the previous baseline 2 steps into the forecast window, with values at exactly 0 while it lasts.

| Category | Unsteered median, 14 days | Steered median, 14 days | In the expected window | Outside it |
|---|---|---|---|---|
| commuter_ebike | 7 5 3 3 3 4 5 6 4 3 3 3 4 5 | 6 5 3 3 3 4 5 6 5 3 3 3 4 5 | x0.917 | x1.022 |
| gravel_road | 5 4 2 1 1 2 3 5 4 1 1 1 2 4 | 0 0 1 1 1 2 3 5 3 1 1 1 2 4 | x0.0 | x0.926 |
| service_bay | 17 17 10 10 9 12 16 17 17 10 10 9 12 17 | 17 17 10 10 9 12 16 17 17 10 10 9 13 16 | x1.0 | x1.0 |

Biggest single-day move: gravel_road Sat 06-13: 5 to 0 units (-100%)

### whiteboard_raw_transcription at effort `low`: PASS

- What it tests: the whiteboard exactly as the pipeline first passed it on: raw multi-line transcription plus the date line
- Branch: B02_TRAILHEAD
- Note: "Shop whiteboard: TRAILHEAD - SUPPLIER BOARD

Shimano brake shipment
delayed 5 days
0 gravel builds available
until Monday

- call Reyes re: ETA
[Note received Friday 2026-06-12. Dates worked out on arrival: Saturday 2026-06-13 through Sunday 2026-06-14.]"
- Expected: {"statements": "some", "direction": "down", "window": [0, 1], "targets": ["gravel_road"], "ratio": [0.0, 0.5]}
- Attempts 1, retries 0, 9.2 s, thinking tokens 525, output tokens 780, sampling {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0}
- Statements written 1, kept 1, dropped 0; fell back to unsteered: False; reader errors: none
- Unplaced events reported by the model: ['Shimano brake shipment delayed 5 days: no dated effect on any column given beyond the availability window the note works out (Saturday 2026-06-13 through Sunday 2026-06-14); the 5-day delay itself carries no placed date or size.']
- Translated statements (exactly as kept):
  - `level_shift` on `gravel_road`, steps [[0, 1]]: a temporary negative level shift, occurring at 0 steps into the forecast window, returning to the previous baseline 2 steps into the forecast window, with values at exactly 0 while it lasts.

| Category | Unsteered median, 14 days | Steered median, 14 days | In the expected window | Outside it |
|---|---|---|---|---|
| commuter_ebike | 7 5 3 3 3 4 5 6 4 3 3 3 4 5 | 6 5 3 3 3 4 5 6 5 3 3 3 4 5 | x0.917 | x1.022 |
| gravel_road | 5 4 2 1 1 2 3 5 4 1 1 1 2 4 | 0 0 1 1 1 2 3 5 3 1 1 1 2 4 | x0.0 | x0.926 |
| service_bay | 17 17 10 10 9 12 16 17 17 10 10 9 12 17 | 17 17 10 10 9 12 16 17 17 10 10 9 13 16 | x1.0 | x1.0 |

Biggest single-day move: gravel_road Sat 06-13: 5 to 0 units (-100%)

### whiteboard_one_sentence at effort `low`: PASS

- What it tests: the same whiteboard as one plain sentence plus the date line
- Branch: B02_TRAILHEAD
- Note: "Shop whiteboard, read from a photo: Shimano brake shipment delayed 5 days. 0 gravel builds available until Monday.
[Note received Friday 2026-06-12. Dates worked out on arrival: Saturday 2026-06-13 through Sunday 2026-06-14.]"
- Expected: {"statements": "some", "direction": "down", "window": [0, 1], "targets": ["gravel_road"], "ratio": [0.0, 0.5]}
- Attempts 1, retries 0, 12.0 s, thinking tokens 797, output tokens 1041, sampling {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0}
- Statements written 1, kept 1, dropped 0; fell back to unsteered: False; reader errors: none
- Unplaced events reported by the model: ['Shimano brake shipment delayed 5 days (note received 2026-06-12): no date for the delayed arrival is given and the text states no separate effect beyond the zero gravel-build availability, which is stated for gravel_road.']
- Translated statements (exactly as kept):
  - `level_shift` on `gravel_road`, steps [[0, 1]]: a temporary negative level shift, occurring at 0 steps into the forecast window, returning to the previous baseline 2 steps into the forecast window, with values at exactly 0 while it lasts.

| Category | Unsteered median, 14 days | Steered median, 14 days | In the expected window | Outside it |
|---|---|---|---|---|
| commuter_ebike | 7 5 3 3 3 4 5 6 4 3 3 3 4 5 | 6 5 3 3 3 4 5 6 5 3 3 3 4 5 | x0.917 | x1.022 |
| gravel_road | 5 4 2 1 1 2 3 5 4 1 1 1 2 4 | 0 0 1 1 1 2 3 5 3 1 1 1 2 4 | x0.0 | x0.926 |
| service_bay | 17 17 10 10 9 12 16 17 17 10 10 9 12 17 | 17 17 10 10 9 12 16 17 17 10 10 9 13 16 | x1.0 | x1.0 |

Biggest single-day move: gravel_road Sat 06-13: 5 to 0 units (-100%)

### whiteboard_raw_transcription at effort `low`: PASS

- What it tests: the whiteboard exactly as the pipeline first passed it on: raw multi-line transcription plus the date line
- Branch: B02_TRAILHEAD
- Note: "Shop whiteboard: TRAILHEAD - SUPPLIER BOARD

Shimano brake shipment
delayed 5 days
0 gravel builds available
until Monday

- call Reyes re: ETA
[Note received Friday 2026-06-12. Dates worked out on arrival: Saturday 2026-06-13 through Sunday 2026-06-14.]"
- Expected: {"statements": "some", "direction": "down", "window": [0, 1], "targets": ["gravel_road"], "ratio": [0.0, 0.5]}
- Attempts 1, retries 0, 5.0 s, thinking tokens 193, output tokens 369, sampling {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0}
- Statements written 1, kept 1, dropped 0; fell back to unsteered: False; reader errors: none
- Unplaced events reported by the model: none
- Translated statements (exactly as kept):
  - `level_shift` on `gravel_road`, steps [[0, 1]]: a temporary negative level shift, occurring at 0 steps into the forecast window, returning to the previous baseline 2 steps into the forecast window, with values at exactly 0 while it lasts.

| Category | Unsteered median, 14 days | Steered median, 14 days | In the expected window | Outside it |
|---|---|---|---|---|
| commuter_ebike | 7 5 3 3 3 4 5 6 4 3 3 3 4 5 | 6 5 3 3 3 4 5 6 5 3 3 3 4 5 | x0.917 | x1.022 |
| gravel_road | 5 4 2 1 1 2 3 5 4 1 1 1 2 4 | 0 0 1 1 1 2 3 5 3 1 1 1 2 4 | x0.0 | x0.926 |
| service_bay | 17 17 10 10 9 12 16 17 17 10 10 9 12 17 | 17 17 10 10 9 12 16 17 17 10 10 9 13 16 | x1.0 | x1.0 |

Biggest single-day move: gravel_road Sat 06-13: 5 to 0 units (-100%)

### whiteboard_one_sentence at effort `low`: PASS

- What it tests: the same whiteboard as one plain sentence plus the date line
- Branch: B02_TRAILHEAD
- Note: "Shop whiteboard, read from a photo: Shimano brake shipment delayed 5 days. 0 gravel builds available until Monday.
[Note received Friday 2026-06-12. Dates worked out on arrival: Saturday 2026-06-13 through Sunday 2026-06-14.]"
- Expected: {"statements": "some", "direction": "down", "window": [0, 1], "targets": ["gravel_road"], "ratio": [0.0, 0.5]}
- Attempts 1, retries 0, 17.5 s, thinking tokens 1346, output tokens 1575, sampling {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0}
- Statements written 1, kept 1, dropped 0; fell back to unsteered: False; reader errors: none
- Unplaced events reported by the model: ['A Shimano brake shipment is delayed 5 days, but the text gives no column, direction or dated effect for that delay; only the separate zero-availability statement for gravel builds is placed.']
- Translated statements (exactly as kept):
  - `level_shift` on `gravel_road`, steps [[0, 1]]: a temporary negative level shift, occurring at 0 steps into the forecast window, returning to the previous baseline 2 steps into the forecast window, with values at exactly 0 while it lasts.

| Category | Unsteered median, 14 days | Steered median, 14 days | In the expected window | Outside it |
|---|---|---|---|---|
| commuter_ebike | 7 5 3 3 3 4 5 6 4 3 3 3 4 5 | 6 5 3 3 3 4 5 6 5 3 3 3 4 5 | x0.917 | x1.022 |
| gravel_road | 5 4 2 1 1 2 3 5 4 1 1 1 2 4 | 0 0 1 1 1 2 3 5 3 1 1 1 2 4 | x0.0 | x0.926 |
| service_bay | 17 17 10 10 9 12 16 17 17 10 10 9 12 17 | 17 17 10 10 9 12 16 17 17 10 10 9 13 16 | x1.0 | x1.0 |

Biggest single-day move: gravel_road Sat 06-13: 5 to 0 units (-100%)

### whiteboard_raw_transcription at effort `low`: PASS

- What it tests: the whiteboard exactly as the pipeline first passed it on: raw multi-line transcription plus the date line
- Branch: B02_TRAILHEAD
- Note: "Shop whiteboard: TRAILHEAD - SUPPLIER BOARD

Shimano brake shipment
delayed 5 days
0 gravel builds available
until Monday

- call Reyes re: ETA
[Note received Friday 2026-06-12. Dates worked out on arrival: Saturday 2026-06-13 through Sunday 2026-06-14.]"
- Expected: {"statements": "some", "direction": "down", "window": [0, 1], "targets": ["gravel_road"], "ratio": [0.0, 0.5]}
- Attempts 1, retries 0, 7.5 s, thinking tokens 440, output tokens 616, sampling {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0}
- Statements written 1, kept 1, dropped 0; fell back to unsteered: False; reader errors: none
- Unplaced events reported by the model: none
- Translated statements (exactly as kept):
  - `level_shift` on `gravel_road`, steps [[0, 1]]: a temporary negative level shift, occurring at 0 steps into the forecast window, returning to the previous baseline 2 steps into the forecast window, with values at exactly 0 while it lasts.

| Category | Unsteered median, 14 days | Steered median, 14 days | In the expected window | Outside it |
|---|---|---|---|---|
| commuter_ebike | 7 5 3 3 3 4 5 6 4 3 3 3 4 5 | 6 5 3 3 3 4 5 6 5 3 3 3 4 5 | x0.917 | x1.022 |
| gravel_road | 5 4 2 1 1 2 3 5 4 1 1 1 2 4 | 0 0 1 1 1 2 3 5 3 1 1 1 2 4 | x0.0 | x0.926 |
| service_bay | 17 17 10 10 9 12 16 17 17 10 10 9 12 17 | 17 17 10 10 9 12 16 17 17 10 10 9 13 16 | x1.0 | x1.0 |

Biggest single-day move: gravel_road Sat 06-13: 5 to 0 units (-100%)

### whiteboard_one_sentence at effort `low`: PASS

- What it tests: the same whiteboard as one plain sentence plus the date line
- Branch: B02_TRAILHEAD
- Note: "Shop whiteboard, read from a photo: Shimano brake shipment delayed 5 days. 0 gravel builds available until Monday.
[Note received Friday 2026-06-12. Dates worked out on arrival: Saturday 2026-06-13 through Sunday 2026-06-14.]"
- Expected: {"statements": "some", "direction": "down", "window": [0, 1], "targets": ["gravel_road"], "ratio": [0.0, 0.5]}
- Attempts 1, retries 0, 9.7 s, thinking tokens 565, output tokens 813, sampling {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0}
- Statements written 1, kept 1, dropped 0; fell back to unsteered: False; reader errors: none
- Unplaced events reported by the model: ['Shimano brake shipment delayed 5 days (note received Friday 2026-06-12): a stated delay with no series, date, or direction tied to any column beyond the gravel-build availability already stated; no statement placeable.']
- Translated statements (exactly as kept):
  - `level_shift` on `gravel_road`, steps [[0, 1]]: a temporary negative level shift, occurring at 0 steps into the forecast window, returning to the previous baseline 2 steps into the forecast window, with values at exactly 0 while it lasts.

| Category | Unsteered median, 14 days | Steered median, 14 days | In the expected window | Outside it |
|---|---|---|---|---|
| commuter_ebike | 7 5 3 3 3 4 5 6 4 3 3 3 4 5 | 6 5 3 3 3 4 5 6 5 3 3 3 4 5 | x0.917 | x1.022 |
| gravel_road | 5 4 2 1 1 2 3 5 4 1 1 1 2 4 | 0 0 1 1 1 2 3 5 3 1 1 1 2 4 | x0.0 | x0.926 |
| service_bay | 17 17 10 10 9 12 16 17 17 10 10 9 12 17 | 17 17 10 10 9 12 16 17 17 10 10 9 13 16 | x1.0 | x1.0 |

Biggest single-day move: gravel_road Sat 06-13: 5 to 0 units (-100%)
