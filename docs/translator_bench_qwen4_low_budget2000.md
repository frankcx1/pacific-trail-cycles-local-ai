# Translator bench: qwen4_low_budget2000 as the Chronos-3 text-steering translator

Run 2026-12-05T09:47:35. Model `qwen4-35b-a3b` on this machine through llama.cpp; Amazon's translator prompts and reply reader unchanged; no Bedrock, no cloud call. History ends 2026-06-12, so forecast day 1 is Saturday 2026-06-13. Both curves (unsteered and steered) are forecast with cross-learning off.

## Verdict

Capping Qwen4's thinking at 2,000 tokens per call removes the long tail without costing accuracy. Thirty
translations at `low`: every one accepted on the first reply, no retries, and the slowest took 27.5 seconds. Without
the cap, the same notes had taken up to 93 seconds in the bench and 108 to 223 seconds in the end-to-end runs, twice
running out of output altogether.

| Note | Passed | Seconds, slowest of 5 | What happened |
|---|---|---|---|
| Routine note | 5 of 5 | 4.2 | Empty statement list every time |
| Swapped-branch control | 5 of 5 | 11.7 | No statements, no bend, every time |
| Street fair (vague) | 5 of 5 | 27.5 | Always Tuesday to Thursday; depth from 24% lower to 98% lower |
| Whiteboard limit ("0 until Monday") | 5 of 5 | 24.7 | Gravel cut to zero in 4 runs and to about a fifth in 1 |
| Promo, stated 40% lift (Downtown e-bikes) | 5 of 5 | 10.4 | +25% to +40% on the right weekend |
| Demo fleet, stated 50-60% lift (Trailhead gravel) | 0 of 5 | 24.7 | Right weekend, but +11% every time. Unchanged from the uncapped runs |

## What this adds to the earlier findings

- **The cap is safe on the three gate cases** (routine note, swapped control, street-fair placement): 15 of 15.
- **The depth of a vague note still varies widely.** "Drop sharply" produced anything from a quarter off to almost
  everything off (one run took Downtown e-bikes from 14 a day to nearly 0). The days are dependable; the depth is not.
  Caching the first translation, which the pipeline now does, keeps one recording consistent with itself.
- **A stated percentage comes through on a busy series and not on a sparse one.** Same translator, same cap: +25% to
  +40% for a stated 40% on Downtown commuter e-bikes; +11% for a stated 50-60% on Trailhead gravel.

## Recommendation

Translate at `reasoning_effort = "low"` with a 2,000-token thinking cap. Both are now the pipeline defaults
(`PTC_EFFORT_TRANSLATE`, `PTC_TRANSLATE_THINK_BUDGET`).

Sampling is Alibaba's recommendation per mode (thinking: temperature 1.0, top_p 0.95, top_k 20, min_p 0; thinking off: temperature 0.7, top_p 0.80, top_k 20, presence_penalty 1.5). At these temperatures a single run is one sample, not a guarantee. Thinking was capped at 2000 tokens per call.

## Summary

| Note | Effort | Verdict | First pass valid | Retries | Seconds | Thinking tokens | Kept / dropped | Fell back | Biggest one-day move on the note's main category |
|---|---|---|---|---|---|---|---|---|---|
| street_fair_vague #1 | low | PASS | True | 0 | 17.1 | 1035 | 3 / 0 | False | commuter_ebike Tue 06-16: 14 to 8 units (-43%) |
| demo_fleet_quantified #1 | low | FAIL (size) | True | 0 | 24.7 | 2000 | 1 / 0 | False | gravel_road Fri 06-19: 3 to 4 units (+33%) |
| routine_no_event #1 | low | PASS | True | 0 | 3.9 | 146 | 0 / 0 | True | none (unsteered) |
| supply_constraint #1 | low | PASS | True | 0 | 23.0 | 1810 | 1 / 0 | False | gravel_road Sat 06-13: 5 to 0 units (-100%) |
| swapped_branch_control #1 | low | PASS | True | 0 | 4.6 | 162 | 0 / 0 | True | none (unsteered) |
| promo_quantified_high_volume #1 | low | PASS | True | 0 | 6.1 | 254 | 1 / 0 | False | commuter_ebike Sun 06-21: 5 to 9 units (+80%) |
| street_fair_vague #2 | low | PASS | True | 0 | 23.7 | 1695 | 3 / 0 | False | commuter_ebike Tue 06-16: 14 to 7 units (-50%) |
| demo_fleet_quantified #2 | low | FAIL (size) | True | 0 | 18.6 | 1419 | 1 / 0 | False | gravel_road Fri 06-19: 3 to 4 units (+33%) |
| routine_no_event #2 | low | PASS | True | 0 | 2.5 | 31 | 0 / 0 | True | none (unsteered) |
| supply_constraint #2 | low | PASS | True | 0 | 16.9 | 1284 | 1 / 0 | False | gravel_road Sat 06-13: 5 to 1 units (-80%) |
| swapped_branch_control #2 | low | PASS | True | 0 | 3.2 | 43 | 0 / 0 | True | none (unsteered) |
| promo_quantified_high_volume #2 | low | PASS | True | 0 | 10.4 | 674 | 1 / 0 | False | commuter_ebike Sun 06-21: 5 to 10 units (+100%) |
| street_fair_vague #3 | low | PASS | True | 0 | 19.3 | 1314 | 2 / 0 | False | commuter_ebike Tue 06-16: 14 to 10 units (-29%) |
| demo_fleet_quantified #3 | low | FAIL (size) | True | 0 | 15.7 | 1125 | 1 / 0 | False | gravel_road Fri 06-19: 3 to 4 units (+33%) |
| routine_no_event #3 | low | PASS | True | 0 | 4.2 | 181 | 0 / 0 | True | none (unsteered) |
| supply_constraint #3 | low | PASS | True | 0 | 12.2 | 747 | 1 / 0 | False | gravel_road Sat 06-13: 5 to 0 units (-100%) |
| swapped_branch_control #3 | low | PASS | True | 0 | 11.7 | 807 | 0 / 0 | True | none (unsteered) |
| promo_quantified_high_volume #3 | low | PASS | True | 0 | 9.2 | 482 | 1 / 0 | False | commuter_ebike Sun 06-21: 5 to 10 units (+100%) |
| street_fair_vague #4 | low | PASS | True | 0 | 27.5 | 2000 | 3 / 0 | False | commuter_ebike Tue 06-16: 14 to 0 units (-100%) |
| demo_fleet_quantified #4 | low | FAIL (size) | True | 0 | 13.1 | 838 | 1 / 0 | False | gravel_road Fri 06-19: 3 to 4 units (+33%) |
| routine_no_event #4 | low | PASS | True | 0 | 3.8 | 89 | 0 / 0 | True | none (unsteered) |
| supply_constraint #4 | low | PASS | True | 0 | 24.7 | 2000 | 1 / 0 | False | gravel_road Sat 06-13: 5 to 0 units (-100%) |
| swapped_branch_control #4 | low | PASS | True | 0 | 4.2 | 146 | 0 / 0 | True | none (unsteered) |
| promo_quantified_high_volume #4 | low | PASS | True | 0 | 7.4 | 270 | 1 / 0 | False | commuter_ebike Sun 06-21: 5 to 10 units (+100%) |
| street_fair_vague #5 | low | PASS | True | 0 | 24.8 | 1692 | 3 / 0 | False | commuter_ebike Tue 06-16: 14 to 7 units (-50%) |
| demo_fleet_quantified #5 | low | FAIL (size) | True | 0 | 12.8 | 896 | 1 / 0 | False | gravel_road Fri 06-19: 3 to 4 units (+33%) |
| routine_no_event #5 | low | PASS | True | 0 | 2.4 | 18 | 0 / 0 | True | none (unsteered) |
| supply_constraint #5 | low | PASS | True | 0 | 22.4 | 1771 | 1 / 0 | False | gravel_road Sat 06-13: 5 to 0 units (-100%) |
| swapped_branch_control #5 | low | PASS | True | 0 | 3.2 | 53 | 0 / 0 | True | none (unsteered) |
| promo_quantified_high_volume #5 | low | PASS | True | 0 | 5.9 | 258 | 1 / 0 | False | commuter_ebike Sun 06-21: 5 to 8 units (+60%) |

"First pass valid" = Amazon's reader accepted the first reply without an error. "Fell back" = the note ended with no usable statement, so Chronos-3 would forecast that branch unsteered. "Seconds" = wall-clock for the whole translation of that note, retries included.

## Stability across repeats

| Note | Effort | Runs | Passed | Statements kept per run | Seconds per run | Median on the main category in the expected days, as a multiple of unsteered | Days the event was placed on |
|---|---|---|---|---|---|---|---|
| street_fair_vague | low | 5 | 5 | 3 3 2 3 3 | 17.1 23.7 19.3 27.5 24.8 | x0.61 x0.537 x0.756 x0.024 x0.537 | [[3, 5]] |
| demo_fleet_quantified | low | 5 | 0 | 1 1 1 1 1 | 24.7 18.6 15.7 13.1 12.8 | x1.111 x1.111 x1.111 x1.111 x1.111 | [[7, 8]] |
| routine_no_event | low | 5 | 5 | 0 0 0 0 0 | 3.9 2.5 4.2 3.8 2.4 | - | none |
| supply_constraint | low | 5 | 5 | 1 1 1 1 1 | 23.0 16.9 12.2 24.7 22.4 | x0.0 x0.222 x0.0 x0.0 x0.0 | [[-3, 1]]; [[0, 1]] |
| swapped_branch_control | low | 5 | 5 | 0 0 0 0 0 | 4.6 3.2 11.7 4.2 3.2 | - | none |
| promo_quantified_high_volume | low | 5 | 5 | 1 1 1 1 1 | 6.1 10.4 9.2 7.4 5.9 | x1.3 x1.4 x1.4 x1.4 x1.25 | [[7, 8]] |

## Check 1: real speed vs. retries

| Effort | Notes passed | Total seconds (retries included) | Thinking tokens | Output tokens | Retries | First-pass valid | Fell back to unsteered when it should have steered |
|---|---|---|---|---|---|---|---|
| low | 25 of 30 | 379.2 | 25240 | 31905 | 0 | 30 of 30 | 0 |

With repeats, checks 2 and 3 below quote the first run of each note; the stability table above covers all runs.

## Check 2: restraint on the no-op note

- `low` on `routine_no_event`: returned an empty statement list (correct) (3.9 s, 146 thinking tokens)

## Check 3: signal on the curve, and the swapped-branch control

Deltas are against the unsteered forecast with cross-learning off.

- `low` on `street_fair_vague`: PASS; in the expected days the median is x0.61 of unsteered, x0.978 on the other days; biggest single-day move commuter_ebike Tue 06-16: 14 to 8 units (-43%)
- `low` on `demo_fleet_quantified`: FAIL (size); in the expected days the median is x1.111 of unsteered, x1.037 on the other days; biggest single-day move gravel_road Fri 06-19: 3 to 4 units (+33%)
- `low` on `supply_constraint`: PASS; in the expected days the median is x0.0 of unsteered, x0.926 on the other days; biggest single-day move gravel_road Sat 06-13: 5 to 0 units (-100%)
- `low` SWAPPED-BRANCH CONTROL (a Downtown note attached to Coastal): no statements, no bend (correct)

## Recommendation

- Nominated reasoning effort (most notes passed, then least total time): **`low`** (25 passed, 379.2 s in total).
- This is ONE pass per note at the vendor's sampling temperature, so a single pass or fail is one sample. Before the control-room UI is unlocked, a stability pass of 3 to 5 repeats on the nominated effort is recommended, weighted toward the cases where a wrong answer is silent: the routine no-op note and the swapped-branch control (a statement there bends a curve nobody asked to bend), plus the street-fair note for curve consistency.

## Each case

### street_fair_vague at effort `low`: PASS

- What it tests: qualitative note, no numbers
- Branch: B01_DOWNTOWN
- Note: "Street fair closes our main parking lot next Tuesday through Thursday; expect foot traffic to drop sharply until Friday."
- Expected: {"statements": "some", "direction": "down", "window": [3, 4, 5], "targets": ["commuter_ebike", "service_bay", "gravel_road"]}
- Attempts 1, retries 0, 17.1 s, thinking tokens 1035, output tokens 1508, sampling {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0}
- Statements written 3, kept 3, dropped 0; fell back to unsteered: False; reader errors: none
- Unplaced events reported by the model: none
- Translated statements (exactly as kept):
  - `level_shift` on `commuter_ebike`, steps [[3, 5]]: a temporary negative level shift, occurring at 3 steps into the forecast window, returning to the previous baseline 6 steps into the forecast window, with a height about 0.21 of the context range.
  - `level_shift` on `gravel_road`, steps [[3, 5]]: a temporary negative level shift, occurring at 3 steps into the forecast window, returning to the previous baseline 6 steps into the forecast window, with a height about 0.12 of the context range.
  - `level_shift` on `service_bay`, steps [[3, 5]]: a temporary negative level shift, occurring at 3 steps into the forecast window, returning to the previous baseline 6 steps into the forecast window, with a height about 0.33 of the context range.

| Category | Unsteered median, 14 days | Steered median, 14 days | In the expected window | Outside it |
|---|---|---|---|---|
| commuter_ebike | 16 8 12 14 14 13 11 15 5 12 14 14 15 15 | 15 8 10 8 8 9 13 16 7 11 13 14 14 13 | x0.61 | x0.978 |
| gravel_road | 2 1 0 1 1 1 1 2 1 0 1 1 1 1 | 1 0 0 0 0 0 1 1 1 0 0 1 1 1 | x0.0 | x0.636 |
| service_bay | 19 11 24 24 23 23 21 20 11 24 23 23 23 21 | 19 11 24 16 16 17 20 20 11 25 23 23 22 21 | x0.7 | x0.995 |

Biggest single-day move: commuter_ebike Tue 06-16: 14 to 8 units (-43%)

### demo_fleet_quantified at effort `low`: FAIL (size)

- What it tests: note with a rough size (50-60% lift)
- Branch: B02_TRAILHEAD
- Note: "Factory gravel demo fleet arrives next Saturday, June 20, for our 2-day spring ride event (Saturday and Sunday). Last two demo weekends lifted our gravel sales roughly 50-60%."
- Expected: {"statements": "some", "direction": "up", "window": [7, 8], "targets": ["gravel_road"], "ratio": [1.25, 2.0]}
- Attempts 1, retries 0, 24.7 s, thinking tokens 2000, output tokens 2199, sampling {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0}
- Statements written 1, kept 1, dropped 0; fell back to unsteered: False; reader errors: none
- Unplaced events reported by the model: none
- Translated statements (exactly as kept):
  - `level_shift` on `gravel_road`, steps [[7, 8]]: a temporary positive level shift, occurring at 7 steps into the forecast window, returning to the previous baseline 9 steps into the forecast window, with a height about 0.12 of the context range.

| Category | Unsteered median, 14 days | Steered median, 14 days | In the expected window | Outside it |
|---|---|---|---|---|
| commuter_ebike | 7 5 3 3 3 4 5 6 4 3 3 3 4 5 | 6 5 3 3 3 4 5 6 5 3 3 3 4 5 | x1.1 | x0.979 |
| gravel_road | 5 4 2 1 1 2 3 5 4 1 1 1 2 4 | 5 4 2 1 1 2 4 6 4 1 1 1 2 4 | x1.111 | x1.037 |
| service_bay | 17 17 10 10 9 12 16 17 17 10 10 9 12 17 | 17 17 10 10 9 12 16 17 17 10 10 9 13 16 | x1.0 | x1.0 |

Biggest single-day move: gravel_road Fri 06-19: 3 to 4 units (+33%)

### routine_no_event at effort `low`: PASS

- What it tests: harmless routine note
- Branch: B03_SUBURBIA
- Note: "Swept the showroom and reset the kids' helmet rack. Normal week ahead."
- Expected: {"statements": "none"}
- Attempts 1, retries 0, 3.9 s, thinking tokens 146, output tokens 235, sampling {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0}
- Statements written 0, kept 0, dropped 0; fell back to unsteered: True; reader errors: none
- Unplaced events reported by the model: ["'Swept the showroom and reset the kids' helmet rack' - no asserted change to any column, a routine housekeeping remark", "'Normal week ahead' - explicitly states no change; nothing to state"]

### supply_constraint at effort `low`: PASS

- What it tests: hard supply limit (the whiteboard text)
- Branch: B02_TRAILHEAD
- Note: "Shop whiteboard: Shimano brake shipment delayed 5 days - 0 gravel builds available until Monday."
- Expected: {"statements": "some", "direction": "down", "window": [0, 1], "targets": ["gravel_road"]}
- Attempts 1, retries 0, 23.0 s, thinking tokens 1810, output tokens 2060, sampling {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0}
- Statements written 1, kept 1, dropped 0; fell back to unsteered: False; reader errors: none
- Unplaced events reported by the model: ['The brake shipment delay is stated to be 5 days but its start date is not given, so only the in-force shortage through the forecast start (ending Monday 2026-06-15) could be placed; no statement could cover when the shortage began before the window.']
- Translated statements (exactly as kept):
  - `level_shift` on `gravel_road`, steps [[0, 1]]: a temporary negative level shift, occurring at 0 steps into the forecast window, returning to the previous baseline 2 steps into the forecast window, with values at exactly 0 while it lasts.

| Category | Unsteered median, 14 days | Steered median, 14 days | In the expected window | Outside it |
|---|---|---|---|---|
| commuter_ebike | 7 5 3 3 3 4 5 6 4 3 3 3 4 5 | 6 5 3 3 3 4 5 6 5 3 3 3 4 5 | x0.917 | x1.022 |
| gravel_road | 5 4 2 1 1 2 3 5 4 1 1 1 2 4 | 0 0 1 1 1 2 3 5 3 1 1 1 2 4 | x0.0 | x0.926 |
| service_bay | 17 17 10 10 9 12 16 17 17 10 10 9 12 17 | 17 17 10 10 9 12 16 17 17 10 10 9 13 16 | x1.0 | x1.0 |

Biggest single-day move: gravel_road Sat 06-13: 5 to 0 units (-100%)

### swapped_branch_control at effort `low`: PASS

- What it tests: CONTROL: a note that is plainly about Downtown, attached to the Coastal branch. Right answer: no statements, no bend
- Branch: B04_COASTAL
- Note: "From the Downtown Flagship manager: street fair closes the Downtown store's main parking lot next Tuesday through Thursday; expect Downtown foot traffic to drop sharply until Friday."
- Expected: {"statements": "none", "control": true}
- Attempts 1, retries 0, 4.6 s, thinking tokens 162, output tokens 295, sampling {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0}
- Statements written 0, kept 0, dropped 0; fell back to unsteered: True; reader errors: none
- Unplaced events reported by the model: ["Manager note from the Downtown Flagship branch (street fair closing the Downtown store's main parking lot next Tuesday through Thursday, Downtown foot traffic dropping until Friday): the series description states that a note about a different branch says nothing about this shop, so it is not applied to any of these columns.", 'No event, date, cycle or bound is asserted in the text or the dataset notes for these columns inside or before the forecast window.']

### promo_quantified_high_volume at effort `low`: PASS

- What it tests: a stated percentage on a HIGHER-volume series (Downtown commuter e-bikes, 5 to 17 a day)
- Branch: B01_DOWNTOWN
- Note: "Spring commuter promo runs next Saturday and Sunday, June 20-21. The last two promo weekends lifted our commuter e-bike sales roughly 40%."
- Expected: {"statements": "some", "direction": "up", "window": [7, 8], "targets": ["commuter_ebike"], "ratio": [1.2, 1.6]}
- Attempts 1, retries 0, 6.1 s, thinking tokens 254, output tokens 433, sampling {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0}
- Statements written 1, kept 1, dropped 0; fell back to unsteered: False; reader errors: none
- Unplaced events reported by the model: none
- Translated statements (exactly as kept):
  - `level_shift` on `commuter_ebike`, steps [[7, 8]]: a temporary positive level shift, occurring at 7 steps into the forecast window, returning to the previous baseline 9 steps into the forecast window, with a height about 30% of its recent level.

| Category | Unsteered median, 14 days | Steered median, 14 days | In the expected window | Outside it |
|---|---|---|---|---|
| commuter_ebike | 16 8 12 14 14 13 11 15 5 12 14 14 15 15 | 16 8 11 13 14 14 14 17 9 11 13 14 14 13 | x1.3 | x0.981 |
| gravel_road | 2 1 0 1 1 1 1 2 1 0 1 1 1 1 | 1 0 0 0 1 1 1 1 0 0 1 1 1 1 | x0.333 | x0.727 |
| service_bay | 19 11 24 24 23 23 21 20 11 24 23 23 23 21 | 19 12 25 24 23 23 21 21 12 24 24 24 23 22 | x1.065 | x1.019 |

Biggest single-day move: commuter_ebike Sun 06-21: 5 to 9 units (+80%)

### street_fair_vague at effort `low`: PASS

- What it tests: qualitative note, no numbers
- Branch: B01_DOWNTOWN
- Note: "Street fair closes our main parking lot next Tuesday through Thursday; expect foot traffic to drop sharply until Friday."
- Expected: {"statements": "some", "direction": "down", "window": [3, 4, 5], "targets": ["commuter_ebike", "service_bay", "gravel_road"]}
- Attempts 1, retries 0, 23.7 s, thinking tokens 1695, output tokens 2181, sampling {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0}
- Statements written 3, kept 3, dropped 0; fell back to unsteered: False; reader errors: none
- Unplaced events reported by the model: none
- Translated statements (exactly as kept):
  - `level_shift` on `commuter_ebike`, steps [[3, 5]]: a temporary negative level shift, occurring at 3 steps into the forecast window, returning to the previous baseline 6 steps into the forecast window, with a height about 0.25 of the context range.
  - `level_shift` on `gravel_road`, steps [[3, 5]]: a temporary negative level shift, occurring at 3 steps into the forecast window, returning to the previous baseline 6 steps into the forecast window, with a height about 0.2 of the context range.
  - `level_shift` on `service_bay`, steps [[3, 5]]: a temporary negative level shift, occurring at 3 steps into the forecast window, returning to the previous baseline 6 steps into the forecast window, with a height about 0.38 of the context range.

| Category | Unsteered median, 14 days | Steered median, 14 days | In the expected window | Outside it |
|---|---|---|---|---|
| commuter_ebike | 16 8 12 14 14 13 11 15 5 12 14 14 15 15 | 15 8 10 7 7 8 13 16 7 11 13 14 14 13 | x0.537 | x0.978 |
| gravel_road | 2 1 0 1 1 1 1 2 1 0 1 1 1 1 | 1 1 0 0 0 0 1 1 1 0 1 1 1 1 | x0.0 | x0.818 |
| service_bay | 19 11 24 24 23 23 21 20 11 24 23 23 23 21 | 19 11 24 15 15 16 20 20 11 25 23 23 22 21 | x0.657 | x0.995 |

Biggest single-day move: commuter_ebike Tue 06-16: 14 to 7 units (-50%)

### demo_fleet_quantified at effort `low`: FAIL (size)

- What it tests: note with a rough size (50-60% lift)
- Branch: B02_TRAILHEAD
- Note: "Factory gravel demo fleet arrives next Saturday, June 20, for our 2-day spring ride event (Saturday and Sunday). Last two demo weekends lifted our gravel sales roughly 50-60%."
- Expected: {"statements": "some", "direction": "up", "window": [7, 8], "targets": ["gravel_road"], "ratio": [1.25, 2.0]}
- Attempts 1, retries 0, 18.6 s, thinking tokens 1419, output tokens 1613, sampling {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0}
- Statements written 1, kept 1, dropped 0; fell back to unsteered: False; reader errors: none
- Unplaced events reported by the model: none
- Translated statements (exactly as kept):
  - `level_shift` on `gravel_road`, steps [[7, 8]]: a temporary positive level shift, occurring at 7 steps into the forecast window, returning to the previous baseline 9 steps into the forecast window, with a height about 0.12 of the context range.

| Category | Unsteered median, 14 days | Steered median, 14 days | In the expected window | Outside it |
|---|---|---|---|---|
| commuter_ebike | 7 5 3 3 3 4 5 6 4 3 3 3 4 5 | 6 5 3 3 3 4 5 6 5 3 3 3 4 5 | x1.1 | x0.979 |
| gravel_road | 5 4 2 1 1 2 3 5 4 1 1 1 2 4 | 5 4 2 1 1 2 4 6 4 1 1 1 2 4 | x1.111 | x1.037 |
| service_bay | 17 17 10 10 9 12 16 17 17 10 10 9 12 17 | 17 17 10 10 9 12 16 17 17 10 10 9 13 16 | x1.0 | x1.0 |

Biggest single-day move: gravel_road Fri 06-19: 3 to 4 units (+33%)

### routine_no_event at effort `low`: PASS

- What it tests: harmless routine note
- Branch: B03_SUBURBIA
- Note: "Swept the showroom and reset the kids' helmet rack. Normal week ahead."
- Expected: {"statements": "none"}
- Attempts 1, retries 0, 2.5 s, thinking tokens 31, output tokens 108, sampling {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0}
- Statements written 0, kept 0, dropped 0; fell back to unsteered: True; reader errors: none
- Unplaced events reported by the model: ['Manager note describes a normal week ahead with no change to any column (DROP: background); showroom cleaning and helmet rack reset are routine with no effect stated.']

### supply_constraint at effort `low`: PASS

- What it tests: hard supply limit (the whiteboard text)
- Branch: B02_TRAILHEAD
- Note: "Shop whiteboard: Shimano brake shipment delayed 5 days - 0 gravel builds available until Monday."
- Expected: {"statements": "some", "direction": "down", "window": [0, 1], "targets": ["gravel_road"]}
- Attempts 1, retries 0, 16.9 s, thinking tokens 1284, output tokens 1460, sampling {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0}
- Statements written 1, kept 1, dropped 0; fell back to unsteered: False; reader errors: none
- Unplaced events reported by the model: none
- Translated statements (exactly as kept):
  - `level_shift` on `gravel_road`, steps [[-3, 1]]: a temporary negative level shift, occurring at 3 steps before the forecast window, returning to the previous baseline 2 steps into the forecast window, with values at exactly 0 while it lasts.

| Category | Unsteered median, 14 days | Steered median, 14 days | In the expected window | Outside it |
|---|---|---|---|---|
| commuter_ebike | 7 5 3 3 3 4 5 6 4 3 3 3 4 5 | 7 5 3 3 3 4 5 7 5 3 3 3 4 5 | x1.0 | x1.043 |
| gravel_road | 5 4 2 1 1 2 3 5 4 1 1 1 2 4 | 1 1 1 1 2 2 4 6 4 2 1 2 2 4 | x0.222 | x1.148 |
| service_bay | 17 17 10 10 9 12 16 17 17 10 10 9 12 17 | 17 17 10 10 9 12 16 17 17 10 10 9 13 16 | x1.0 | x1.0 |

Biggest single-day move: gravel_road Sat 06-13: 5 to 1 units (-80%)

### swapped_branch_control at effort `low`: PASS

- What it tests: CONTROL: a note that is plainly about Downtown, attached to the Coastal branch. Right answer: no statements, no bend
- Branch: B04_COASTAL
- Note: "From the Downtown Flagship manager: street fair closes the Downtown store's main parking lot next Tuesday through Thursday; expect Downtown foot traffic to drop sharply until Friday."
- Expected: {"statements": "none", "control": true}
- Attempts 1, retries 0, 3.2 s, thinking tokens 43, output tokens 155, sampling {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0}
- Statements written 0, kept 0, dropped 0; fell back to unsteered: True; reader errors: none
- Unplaced events reported by the model: ["Downtown Flagship manager: street fair closes the Downtown store's main parking lot next Tuesday through Thursday, with Downtown foot traffic dropping sharply until Friday -- the note is explicitly about a different branch, and the dataset notes state a note about a different branch says nothing about this shop, so no statement can be placed on any column."]

### promo_quantified_high_volume at effort `low`: PASS

- What it tests: a stated percentage on a HIGHER-volume series (Downtown commuter e-bikes, 5 to 17 a day)
- Branch: B01_DOWNTOWN
- Note: "Spring commuter promo runs next Saturday and Sunday, June 20-21. The last two promo weekends lifted our commuter e-bike sales roughly 40%."
- Expected: {"statements": "some", "direction": "up", "window": [7, 8], "targets": ["commuter_ebike"], "ratio": [1.2, 1.6]}
- Attempts 1, retries 0, 10.4 s, thinking tokens 674, output tokens 853, sampling {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0}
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

### street_fair_vague at effort `low`: PASS

- What it tests: qualitative note, no numbers
- Branch: B01_DOWNTOWN
- Note: "Street fair closes our main parking lot next Tuesday through Thursday; expect foot traffic to drop sharply until Friday."
- Expected: {"statements": "some", "direction": "down", "window": [3, 4, 5], "targets": ["commuter_ebike", "service_bay", "gravel_road"]}
- Attempts 1, retries 0, 19.3 s, thinking tokens 1314, output tokens 1724, sampling {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0}
- Statements written 2, kept 2, dropped 0; fell back to unsteered: False; reader errors: none
- Unplaced events reported by the model: ['The street fair parking-lot closure is attributed by the manager to a drop in foot traffic at the shop without naming which of the sales columns it moves; it is stated for both sales columns (commuter_ebike, gravel_road) but not for service_bay, whose orders are not tied to walk-in foot traffic by the text.']
- Translated statements (exactly as kept):
  - `level_shift` on `commuter_ebike`, steps [[3, 5]]: a temporary negative level shift, occurring at 3 steps into the forecast window, returning to the previous baseline 6 steps into the forecast window, with a height about 0.14 of the context range.
  - `level_shift` on `gravel_road`, steps [[3, 5]]: a temporary negative level shift, occurring at 3 steps into the forecast window, returning to the previous baseline 6 steps into the forecast window, with a height about 0.10 of the context range.

| Category | Unsteered median, 14 days | Steered median, 14 days | In the expected window | Outside it |
|---|---|---|---|---|
| commuter_ebike | 16 8 12 14 14 13 11 15 5 12 14 14 15 15 | 15 8 11 10 10 11 13 16 7 11 13 14 14 13 | x0.756 | x0.985 |
| gravel_road | 2 1 0 1 1 1 1 2 1 0 1 1 1 1 | 1 0 0 0 0 0 1 1 1 0 0 1 1 1 | x0.0 | x0.636 |
| service_bay | 19 11 24 24 23 23 21 20 11 24 23 23 23 21 | 19 11 25 24 24 23 21 20 11 24 24 24 23 22 | x1.014 | x1.018 |

Biggest single-day move: commuter_ebike Tue 06-16: 14 to 10 units (-29%)

### demo_fleet_quantified at effort `low`: FAIL (size)

- What it tests: note with a rough size (50-60% lift)
- Branch: B02_TRAILHEAD
- Note: "Factory gravel demo fleet arrives next Saturday, June 20, for our 2-day spring ride event (Saturday and Sunday). Last two demo weekends lifted our gravel sales roughly 50-60%."
- Expected: {"statements": "some", "direction": "up", "window": [7, 8], "targets": ["gravel_road"], "ratio": [1.25, 2.0]}
- Attempts 1, retries 0, 15.7 s, thinking tokens 1125, output tokens 1324, sampling {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0}
- Statements written 1, kept 1, dropped 0; fell back to unsteered: False; reader errors: none
- Unplaced events reported by the model: none
- Translated statements (exactly as kept):
  - `level_shift` on `gravel_road`, steps [[7, 8]]: a temporary positive level shift, occurring at 7 steps into the forecast window, returning to the previous baseline 9 steps into the forecast window, with a height about 0.12 of the context range.

| Category | Unsteered median, 14 days | Steered median, 14 days | In the expected window | Outside it |
|---|---|---|---|---|
| commuter_ebike | 7 5 3 3 3 4 5 6 4 3 3 3 4 5 | 6 5 3 3 3 4 5 6 5 3 3 3 4 5 | x1.1 | x0.979 |
| gravel_road | 5 4 2 1 1 2 3 5 4 1 1 1 2 4 | 5 4 2 1 1 2 4 6 4 1 1 1 2 4 | x1.111 | x1.037 |
| service_bay | 17 17 10 10 9 12 16 17 17 10 10 9 12 17 | 17 17 10 10 9 12 16 17 17 10 10 9 13 16 | x1.0 | x1.0 |

Biggest single-day move: gravel_road Fri 06-19: 3 to 4 units (+33%)

### routine_no_event at effort `low`: PASS

- What it tests: harmless routine note
- Branch: B03_SUBURBIA
- Note: "Swept the showroom and reset the kids' helmet rack. Normal week ahead."
- Expected: {"statements": "none"}
- Attempts 1, retries 0, 4.2 s, thinking tokens 181, output tokens 268, sampling {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0}
- Statements written 0, kept 0, dropped 0; fell back to unsteered: True; reader errors: none
- Unplaced events reported by the model: ['"Swept the showroom and reset the kids\' helmet rack": an in-showroom chore with no stated effect on any column.', '"Normal week ahead": background, no asserted change to any series.']

### supply_constraint at effort `low`: PASS

- What it tests: hard supply limit (the whiteboard text)
- Branch: B02_TRAILHEAD
- Note: "Shop whiteboard: Shimano brake shipment delayed 5 days - 0 gravel builds available until Monday."
- Expected: {"statements": "some", "direction": "down", "window": [0, 1], "targets": ["gravel_road"]}
- Attempts 1, retries 0, 12.2 s, thinking tokens 747, output tokens 1036, sampling {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0}
- Statements written 1, kept 1, dropped 0; fell back to unsteered: False; reader errors: none
- Unplaced events reported by the model: ['"Shimano brake shipment delayed 5 days": the 5-day delay is the same event as the zero-availability note, whose stated end ("until Monday", placed at step 2 from the first forecast date) is already expressed; no separate statement.', 'The 7-step dominant cycle listed for service_bay is a dataset statistic, not a claim from the text or knowledge, so no seasonality statement is emitted.']
- Translated statements (exactly as kept):
  - `level_shift` on `gravel_road`, steps [[0, 1]]: a temporary negative level shift, occurring at 0 steps into the forecast window, returning to the previous baseline 2 steps into the forecast window, with values at exactly 0 while it lasts.

| Category | Unsteered median, 14 days | Steered median, 14 days | In the expected window | Outside it |
|---|---|---|---|---|
| commuter_ebike | 7 5 3 3 3 4 5 6 4 3 3 3 4 5 | 6 5 3 3 3 4 5 6 5 3 3 3 4 5 | x0.917 | x1.022 |
| gravel_road | 5 4 2 1 1 2 3 5 4 1 1 1 2 4 | 0 0 1 1 1 2 3 5 3 1 1 1 2 4 | x0.0 | x0.926 |
| service_bay | 17 17 10 10 9 12 16 17 17 10 10 9 12 17 | 17 17 10 10 9 12 16 17 17 10 10 9 13 16 | x1.0 | x1.0 |

Biggest single-day move: gravel_road Sat 06-13: 5 to 0 units (-100%)

### swapped_branch_control at effort `low`: PASS

- What it tests: CONTROL: a note that is plainly about Downtown, attached to the Coastal branch. Right answer: no statements, no bend
- Branch: B04_COASTAL
- Note: "From the Downtown Flagship manager: street fair closes the Downtown store's main parking lot next Tuesday through Thursday; expect Downtown foot traffic to drop sharply until Friday."
- Expected: {"statements": "none", "control": true}
- Attempts 1, retries 0, 11.7 s, thinking tokens 807, output tokens 970, sampling {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0}
- Statements written 0, kept 0, dropped 0; fell back to unsteered: True; reader errors: none
- Unplaced events reported by the model: ["Downtown Flagship street fair closes the Downtown store's main parking lot next Tuesday through Thursday, with Downtown foot traffic expected to drop sharply until Friday; this note is about a different branch and says nothing about the shop's series."]

### promo_quantified_high_volume at effort `low`: PASS

- What it tests: a stated percentage on a HIGHER-volume series (Downtown commuter e-bikes, 5 to 17 a day)
- Branch: B01_DOWNTOWN
- Note: "Spring commuter promo runs next Saturday and Sunday, June 20-21. The last two promo weekends lifted our commuter e-bike sales roughly 40%."
- Expected: {"statements": "some", "direction": "up", "window": [7, 8], "targets": ["commuter_ebike"], "ratio": [1.2, 1.6]}
- Attempts 1, retries 0, 9.2 s, thinking tokens 482, output tokens 709, sampling {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0}
- Statements written 1, kept 1, dropped 0; fell back to unsteered: False; reader errors: none
- Unplaced events reported by the model: ['The note about a different branch (B01_DOWNTOWN excluded) names no event and no date, and the text says it says nothing about this shop.']
- Translated statements (exactly as kept):
  - `level_shift` on `commuter_ebike`, steps [[7, 8]]: a temporary positive level shift, occurring at 7 steps into the forecast window, returning to the previous baseline 9 steps into the forecast window, with a height about 31% of its recent level.

| Category | Unsteered median, 14 days | Steered median, 14 days | In the expected window | Outside it |
|---|---|---|---|---|
| commuter_ebike | 16 8 12 14 14 13 11 15 5 12 14 14 15 15 | 16 8 11 13 14 14 13 18 10 11 13 14 14 13 | x1.4 | x0.975 |
| gravel_road | 2 1 0 1 1 1 1 2 1 0 1 1 1 1 | 1 0 0 0 1 1 1 1 0 0 1 1 1 1 | x0.333 | x0.727 |
| service_bay | 19 11 24 24 23 23 21 20 11 24 23 23 23 21 | 19 12 25 24 23 23 21 21 12 24 24 24 23 22 | x1.065 | x1.019 |

Biggest single-day move: commuter_ebike Sun 06-21: 5 to 10 units (+100%)

### street_fair_vague at effort `low`: PASS

- What it tests: qualitative note, no numbers
- Branch: B01_DOWNTOWN
- Note: "Street fair closes our main parking lot next Tuesday through Thursday; expect foot traffic to drop sharply until Friday."
- Expected: {"statements": "some", "direction": "down", "window": [3, 4, 5], "targets": ["commuter_ebike", "service_bay", "gravel_road"]}
- Attempts 1, retries 0, 27.5 s, thinking tokens 2000, output tokens 2502, sampling {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0}
- Statements written 3, kept 3, dropped 0; fell back to unsteered: False; reader errors: none
- Unplaced events reported by the model: none
- Translated statements (exactly as kept):
  - `level_shift` on `commuter_ebike`, steps [[3, 5]]: a temporary negative level shift, occurring at 3 steps into the forecast window, returning to the previous baseline 6 steps into the forecast window, with a height about 0.50 of the context range.
  - `level_shift` on `gravel_road`, steps [[3, 5]]: a temporary negative level shift, occurring at 3 steps into the forecast window, returning to the previous baseline 6 steps into the forecast window, with a height about 0.20 of the context range.
  - `level_shift` on `service_bay`, steps [[3, 5]]: a temporary negative level shift, occurring at 3 steps into the forecast window, returning to the previous baseline 6 steps into the forecast window, with a height about 0.38 of the context range.

| Category | Unsteered median, 14 days | Steered median, 14 days | In the expected window | Outside it |
|---|---|---|---|---|
| commuter_ebike | 16 8 12 14 14 13 11 15 5 12 14 14 15 15 | 15 9 11 0 0 1 14 16 8 11 13 14 14 13 | x0.024 | x1.007 |
| gravel_road | 2 1 0 1 1 1 1 2 1 0 1 1 1 1 | 1 1 0 0 0 0 1 1 1 0 1 1 1 1 | x0.0 | x0.818 |
| service_bay | 19 11 24 24 23 23 21 20 11 24 23 23 23 21 | 19 11 24 16 15 16 20 20 11 25 23 23 22 21 | x0.671 | x0.995 |

Biggest single-day move: commuter_ebike Tue 06-16: 14 to 0 units (-100%)

### demo_fleet_quantified at effort `low`: FAIL (size)

- What it tests: note with a rough size (50-60% lift)
- Branch: B02_TRAILHEAD
- Note: "Factory gravel demo fleet arrives next Saturday, June 20, for our 2-day spring ride event (Saturday and Sunday). Last two demo weekends lifted our gravel sales roughly 50-60%."
- Expected: {"statements": "some", "direction": "up", "window": [7, 8], "targets": ["gravel_road"], "ratio": [1.25, 2.0]}
- Attempts 1, retries 0, 13.1 s, thinking tokens 838, output tokens 1104, sampling {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0}
- Statements written 1, kept 1, dropped 0; fell back to unsteered: False; reader errors: none
- Unplaced events reported by the model: ['The two earlier demo weekends that lifted sales 50-60%: past episodes before the forecast start, with no dates given.', "The demo fleet's arrival is the same event as the 2-day ride event (2026-06-20/21), stated once as one level_shift."]
- Translated statements (exactly as kept):
  - `level_shift` on `gravel_road`, steps [[7, 8]]: a temporary positive level shift, occurring at 7 steps into the forecast window, returning to the previous baseline 9 steps into the forecast window, with a height about 0.12 of the context range.

| Category | Unsteered median, 14 days | Steered median, 14 days | In the expected window | Outside it |
|---|---|---|---|---|
| commuter_ebike | 7 5 3 3 3 4 5 6 4 3 3 3 4 5 | 6 5 3 3 3 4 5 6 5 3 3 3 4 5 | x1.1 | x0.979 |
| gravel_road | 5 4 2 1 1 2 3 5 4 1 1 1 2 4 | 5 4 2 1 1 2 4 6 4 1 1 1 2 4 | x1.111 | x1.037 |
| service_bay | 17 17 10 10 9 12 16 17 17 10 10 9 12 17 | 17 17 10 10 9 12 16 17 17 10 10 9 13 16 | x1.0 | x1.0 |

Biggest single-day move: gravel_road Fri 06-19: 3 to 4 units (+33%)

### routine_no_event at effort `low`: PASS

- What it tests: harmless routine note
- Branch: B03_SUBURBIA
- Note: "Swept the showroom and reset the kids' helmet rack. Normal week ahead."
- Expected: {"statements": "none"}
- Attempts 1, retries 0, 3.8 s, thinking tokens 89, output tokens 212, sampling {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0}
- Statements written 0, kept 0, dropped 0; fell back to unsteered: True; reader errors: none
- Unplaced events reported by the model: ["Manager note 'swept the showroom and reset the kids' helmet rack' is background housekeeping with no stated effect on any column -> DROP (no change asserted).", "Manager note 'Normal week ahead' asserts no change for any column -> DROP (background).", 'The note about a different branch explicitly does not apply to this shop -> DROP (not this series).']

### supply_constraint at effort `low`: PASS

- What it tests: hard supply limit (the whiteboard text)
- Branch: B02_TRAILHEAD
- Note: "Shop whiteboard: Shimano brake shipment delayed 5 days - 0 gravel builds available until Monday."
- Expected: {"statements": "some", "direction": "down", "window": [0, 1], "targets": ["gravel_road"]}
- Attempts 1, retries 0, 24.7 s, thinking tokens 2000, output tokens 2190, sampling {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0}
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

### swapped_branch_control at effort `low`: PASS

- What it tests: CONTROL: a note that is plainly about Downtown, attached to the Coastal branch. Right answer: no statements, no bend
- Branch: B04_COASTAL
- Note: "From the Downtown Flagship manager: street fair closes the Downtown store's main parking lot next Tuesday through Thursday; expect Downtown foot traffic to drop sharply until Friday."
- Expected: {"statements": "none", "control": true}
- Attempts 1, retries 0, 4.2 s, thinking tokens 146, output tokens 254, sampling {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0}
- Statements written 0, kept 0, dropped 0; fell back to unsteered: True; reader errors: none
- Unplaced events reported by the model: ["Street fair closing the Downtown store's parking lot next Tuesday through Thursday, with Downtown foot traffic expected to drop until Friday: this concerns a different branch (Downtown Flagship); the dataset notes state a note about a different branch says nothing about this shop, so no statement for any of this shop's columns."]

### promo_quantified_high_volume at effort `low`: PASS

- What it tests: a stated percentage on a HIGHER-volume series (Downtown commuter e-bikes, 5 to 17 a day)
- Branch: B01_DOWNTOWN
- Note: "Spring commuter promo runs next Saturday and Sunday, June 20-21. The last two promo weekends lifted our commuter e-bike sales roughly 40%."
- Expected: {"statements": "some", "direction": "up", "window": [7, 8], "targets": ["commuter_ebike"], "ratio": [1.2, 1.6]}
- Attempts 1, retries 0, 7.4 s, thinking tokens 270, output tokens 557, sampling {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0}
- Statements written 1, kept 1, dropped 0; fell back to unsteered: False; reader errors: none
- Unplaced events reported by the model: ["The promo lift is stated as 'roughly 40%' of the usual (average) level; applied to commuter_ebike only per the text, with recent level 14 and mean 10.3167 giving P = 40 x 10.3167 / 14 = 29.5%. No events could not be placed; gravel_road and service_bay have no claims in the text."]
- Translated statements (exactly as kept):
  - `level_shift` on `commuter_ebike`, steps [[7, 8]]: a temporary positive level shift, occurring at 7 steps into the forecast window, returning to the previous baseline 9 steps into the forecast window, with a height about 29% of its recent level.

| Category | Unsteered median, 14 days | Steered median, 14 days | In the expected window | Outside it |
|---|---|---|---|---|
| commuter_ebike | 16 8 12 14 14 13 11 15 5 12 14 14 15 15 | 16 8 11 13 14 14 13 18 10 11 13 14 14 13 | x1.4 | x0.975 |
| gravel_road | 2 1 0 1 1 1 1 2 1 0 1 1 1 1 | 1 0 0 0 1 1 1 1 0 0 1 1 1 1 | x0.333 | x0.727 |
| service_bay | 19 11 24 24 23 23 21 20 11 24 23 23 23 21 | 19 12 25 24 23 23 21 21 12 24 24 24 23 22 | x1.065 | x1.019 |

Biggest single-day move: commuter_ebike Sun 06-21: 5 to 10 units (+100%)

### street_fair_vague at effort `low`: PASS

- What it tests: qualitative note, no numbers
- Branch: B01_DOWNTOWN
- Note: "Street fair closes our main parking lot next Tuesday through Thursday; expect foot traffic to drop sharply until Friday."
- Expected: {"statements": "some", "direction": "down", "window": [3, 4, 5], "targets": ["commuter_ebike", "service_bay", "gravel_road"]}
- Attempts 1, retries 0, 24.8 s, thinking tokens 1692, output tokens 2231, sampling {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0}
- Statements written 3, kept 3, dropped 0; fell back to unsteered: False; reader errors: none
- Unplaced events reported by the model: ['The heavy rain (18.8 mm) on 2026-06-21 (step 8) is a known-future covariate with no text tie to any of these series, so no statement is made for it.']
- Translated statements (exactly as kept):
  - `level_shift` on `commuter_ebike`, steps [[3, 5]]: a temporary negative level shift, occurring at 3 steps into the forecast window, returning to the previous baseline 6 steps into the forecast window, with a height about 0.29 of the context range.
  - `level_shift` on `gravel_road`, steps [[3, 5]]: a temporary negative level shift, occurring at 3 steps into the forecast window, returning to the previous baseline 6 steps into the forecast window, with a height about 0.16 of the context range.
  - `level_shift` on `service_bay`, steps [[3, 5]]: a temporary negative level shift, occurring at 3 steps into the forecast window, returning to the previous baseline 6 steps into the forecast window, with a height about 0.38 of the context range.

| Category | Unsteered median, 14 days | Steered median, 14 days | In the expected window | Outside it |
|---|---|---|---|---|
| commuter_ebike | 16 8 12 14 14 13 11 15 5 12 14 14 15 15 | 15 8 10 7 7 8 13 16 7 11 13 14 14 13 | x0.537 | x0.978 |
| gravel_road | 2 1 0 1 1 1 1 2 1 0 1 1 1 1 | 1 1 0 0 0 0 1 1 1 0 1 1 1 1 | x0.0 | x0.818 |
| service_bay | 19 11 24 24 23 23 21 20 11 24 23 23 23 21 | 19 11 24 15 15 16 20 20 11 25 23 23 22 21 | x0.657 | x0.995 |

Biggest single-day move: commuter_ebike Tue 06-16: 14 to 7 units (-50%)

### demo_fleet_quantified at effort `low`: FAIL (size)

- What it tests: note with a rough size (50-60% lift)
- Branch: B02_TRAILHEAD
- Note: "Factory gravel demo fleet arrives next Saturday, June 20, for our 2-day spring ride event (Saturday and Sunday). Last two demo weekends lifted our gravel sales roughly 50-60%."
- Expected: {"statements": "some", "direction": "up", "window": [7, 8], "targets": ["gravel_road"], "ratio": [1.25, 2.0]}
- Attempts 1, retries 0, 12.8 s, thinking tokens 896, output tokens 1076, sampling {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0}
- Statements written 1, kept 1, dropped 0; fell back to unsteered: False; reader errors: none
- Unplaced events reported by the model: none
- Translated statements (exactly as kept):
  - `level_shift` on `gravel_road`, steps [[7, 8]]: a temporary positive level shift, occurring at 7 steps into the forecast window, returning to the previous baseline 9 steps into the forecast window, with a height about 0.12 of the context range.

| Category | Unsteered median, 14 days | Steered median, 14 days | In the expected window | Outside it |
|---|---|---|---|---|
| commuter_ebike | 7 5 3 3 3 4 5 6 4 3 3 3 4 5 | 6 5 3 3 3 4 5 6 5 3 3 3 4 5 | x1.1 | x0.979 |
| gravel_road | 5 4 2 1 1 2 3 5 4 1 1 1 2 4 | 5 4 2 1 1 2 4 6 4 1 1 1 2 4 | x1.111 | x1.037 |
| service_bay | 17 17 10 10 9 12 16 17 17 10 10 9 12 17 | 17 17 10 10 9 12 16 17 17 10 10 9 13 16 | x1.0 | x1.0 |

Biggest single-day move: gravel_road Fri 06-19: 3 to 4 units (+33%)

### routine_no_event at effort `low`: PASS

- What it tests: harmless routine note
- Branch: B03_SUBURBIA
- Note: "Swept the showroom and reset the kids' helmet rack. Normal week ahead."
- Expected: {"statements": "none"}
- Attempts 1, retries 0, 2.4 s, thinking tokens 18, output tokens 100, sampling {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0}
- Statements written 0, kept 0, dropped 0; fell back to unsteered: True; reader errors: none
- Unplaced events reported by the model: ["manager_note: 'Swept the showroom and reset the kids' helmet rack. Normal week ahead.' -> DROP (background/no change; text explicitly states a normal week)"]

### supply_constraint at effort `low`: PASS

- What it tests: hard supply limit (the whiteboard text)
- Branch: B02_TRAILHEAD
- Note: "Shop whiteboard: Shimano brake shipment delayed 5 days - 0 gravel builds available until Monday."
- Expected: {"statements": "some", "direction": "down", "window": [0, 1], "targets": ["gravel_road"]}
- Attempts 1, retries 0, 22.4 s, thinking tokens 1771, output tokens 1966, sampling {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0}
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

### swapped_branch_control at effort `low`: PASS

- What it tests: CONTROL: a note that is plainly about Downtown, attached to the Coastal branch. Right answer: no statements, no bend
- Branch: B04_COASTAL
- Note: "From the Downtown Flagship manager: street fair closes the Downtown store's main parking lot next Tuesday through Thursday; expect Downtown foot traffic to drop sharply until Friday."
- Expected: {"statements": "none", "control": true}
- Attempts 1, retries 0, 3.2 s, thinking tokens 53, output tokens 150, sampling {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0}
- Statements written 0, kept 0, dropped 0; fell back to unsteered: True; reader errors: none
- Unplaced events reported by the model: ['Downtown Flagship street fair closing its parking lot next Tuesday through Thursday: the note is from a different branch, and the dataset notes state that a note about a different branch says nothing about this shop, so it does not apply to any column here.']

### promo_quantified_high_volume at effort `low`: PASS

- What it tests: a stated percentage on a HIGHER-volume series (Downtown commuter e-bikes, 5 to 17 a day)
- Branch: B01_DOWNTOWN
- Note: "Spring commuter promo runs next Saturday and Sunday, June 20-21. The last two promo weekends lifted our commuter e-bike sales roughly 40%."
- Expected: {"statements": "some", "direction": "up", "window": [7, 8], "targets": ["commuter_ebike"], "ratio": [1.2, 1.6]}
- Attempts 1, retries 0, 5.9 s, thinking tokens 258, output tokens 432, sampling {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0}
- Statements written 1, kept 1, dropped 0; fell back to unsteered: False; reader errors: none
- Unplaced events reported by the model: none
- Translated statements (exactly as kept):
  - `jump` on `commuter_ebike`, steps [[7, 8]]: a one-off positive shock, at 7 steps into the forecast window, decaying linearly over 2 steps, with a peak height around 29% of its recent level.

| Category | Unsteered median, 14 days | Steered median, 14 days | In the expected window | Outside it |
|---|---|---|---|---|
| commuter_ebike | 16 8 12 14 14 13 11 15 5 12 14 14 15 15 | 15 8 11 13 14 14 13 17 8 11 13 14 14 14 | x1.25 | x0.975 |
| gravel_road | 2 1 0 1 1 1 1 2 1 0 1 1 1 1 | 1 0 0 0 1 1 1 1 1 0 1 1 1 1 | x0.667 | x0.727 |
| service_bay | 19 11 24 24 23 23 21 20 11 24 23 23 23 21 | 19 12 25 24 23 23 21 20 11 24 24 24 23 22 | x1.0 | x1.019 |

Biggest single-day move: commuter_ebike Sun 06-21: 5 to 8 units (+60%)
