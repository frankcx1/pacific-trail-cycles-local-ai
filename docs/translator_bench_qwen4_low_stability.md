# Translator bench: qwen4_low_stability as the Chronos-3 text-steering translator

Run 2026-12-05T08:50:22. Model `qwen4-35b-a3b` on this machine through llama.cpp; Amazon's translator prompts and reply reader unchanged; no Bedrock, no cloud call. History ends 2026-06-12, so forecast day 1 is Saturday 2026-06-13. Both curves (unsteered and steered) are forecast with cross-learning off.

## Verdict

At `low`, the two cases where a wrong answer would be silent held every time: the routine note gave an empty
statement list in 5 of 5 runs, and the swapped-branch control gave no statements in 5 of 5. The street fair was
placed on Tuesday to Thursday in 5 of 5 runs. All 20 first replies were accepted by Amazon's reader; no retries.

Two things did vary or fall short, and both matter for how the demo is narrated:

- **The size of the street-fair drop is not stable.** Four runs put Downtown e-bikes at about 54% to 61% of
  unsteered on the fair days (14 a day down to 7 or 8); one run put them at 15% (down to 1 to 3 a day). The note says
  only "drop sharply", so the translator has to pick a size, and it picked "0.21 to 0.25 of the context range" four
  times and "0.43" once. The window and direction are dependable; the depth is a judgment that changes run to run.
- **The quantified demo-fleet note under-delivers every time: 0 of 5.** It was always placed on the right weekend,
  but Qwen4 converted "roughly 50-60%" into "a height about 0.12 of the context range" in all five runs, and
  Chronos-3 then added one unit on the Saturday only (5, 4 becomes 6, 4: +11%). In the single-pass bench the same
  note at `low` was written as "about 56% of its recent level" and moved +22%. Either way the lift is well short of
  what the manager stated. This is a low-volume series with whole-number medians, where a 55% lift is two or three
  bikes; the demo should not claim that a stated percentage comes through at face value.
- **Latency varies a lot for the same note:** the street fair took 13 to 63 seconds across five runs, depending on
  how long Qwen4 thought. No-op notes took 3 to 6 seconds every time.

## Recommendation

- `reasoning_effort = "low"` is safe to lock in for translation on the evidence here: restraint and the control were
  10 of 10.
- For the recorded demo, the street-fair moment is dependable (right days, clear bend). To avoid recording an
  unusually deep take, the UI can keep the translated statements once made, so a re-run of the same day re-forecasts
  without a new LLM call; Amazon's library supports saving and reloading them.
- The demo-fleet beat should be told as "the note moved the right weekend up", not "by 55%", unless a higher-volume
  category is used for that beat. Worth a quick test before recording: the same note on Trailhead commuter e-bikes or
  service work, where 55% is several units.

Sampling is Alibaba's recommendation per mode (thinking: temperature 1.0, top_p 0.95, top_k 20, min_p 0; thinking off: temperature 0.7, top_p 0.80, top_k 20, presence_penalty 1.5). At these temperatures a single run is one sample, not a guarantee.

## Summary

| Note | Effort | Verdict | First pass valid | Retries | Seconds | Thinking tokens | Kept / dropped | Fell back | Biggest one-day move on the note's main category |
|---|---|---|---|---|---|---|---|---|---|
| street_fair_vague #1 | low | PASS | True | 0 | 20.3 | 1156 | 3 / 0 | False | commuter_ebike Tue 06-16: 14 to 7 units (-50%) |
| demo_fleet_quantified #1 | low | FAIL (size) | True | 0 | 13.5 | 889 | 1 / 0 | False | gravel_road Fri 06-19: 3 to 4 units (+33%) |
| routine_no_event #1 | low | PASS | True | 0 | 3.1 | 106 | 0 / 0 | True | none (unsteered) |
| swapped_branch_control #1 | low | PASS | True | 0 | 5.6 | 231 | 0 / 0 | True | none (unsteered) |
| street_fair_vague #2 | low | PASS | True | 0 | 44.8 | 3448 | 3 / 0 | False | commuter_ebike Tue 06-16: 14 to 7 units (-50%) |
| demo_fleet_quantified #2 | low | FAIL (size) | True | 0 | 28.9 | 2320 | 1 / 0 | False | gravel_road Fri 06-19: 3 to 4 units (+33%) |
| routine_no_event #2 | low | PASS | True | 0 | 4.2 | 159 | 0 / 0 | True | none (unsteered) |
| swapped_branch_control #2 | low | PASS | True | 0 | 2.9 | 25 | 0 / 0 | True | none (unsteered) |
| street_fair_vague #3 | low | PASS | True | 0 | 63.1 | 4996 | 3 / 0 | False | commuter_ebike Tue 06-16: 14 to 8 units (-43%) |
| demo_fleet_quantified #3 | low | FAIL (size) | True | 0 | 11.7 | 763 | 1 / 0 | False | gravel_road Fri 06-19: 3 to 4 units (+33%) |
| routine_no_event #3 | low | PASS | True | 0 | 2.8 | 44 | 0 / 0 | True | none (unsteered) |
| swapped_branch_control #3 | low | PASS | True | 0 | 2.9 | 33 | 0 / 0 | True | none (unsteered) |
| street_fair_vague #4 | low | PASS | True | 0 | 13.0 | 598 | 3 / 0 | False | commuter_ebike Tue 06-16: 14 to 7 units (-50%) |
| demo_fleet_quantified #4 | low | FAIL (size) | True | 0 | 11.3 | 735 | 1 / 0 | False | gravel_road Fri 06-19: 3 to 4 units (+33%) |
| routine_no_event #4 | low | PASS | True | 0 | 3.2 | 77 | 0 / 0 | True | none (unsteered) |
| swapped_branch_control #4 | low | PASS | True | 0 | 3.0 | 36 | 0 / 0 | True | none (unsteered) |
| street_fair_vague #5 | low | PASS | True | 0 | 50.1 | 3936 | 3 / 0 | False | commuter_ebike Wed 06-17: 14 to 1 units (-93%) |
| demo_fleet_quantified #5 | low | FAIL (size) | True | 0 | 11.4 | 709 | 1 / 0 | False | gravel_road Fri 06-19: 3 to 4 units (+33%) |
| routine_no_event #5 | low | PASS | True | 0 | 3.2 | 97 | 0 / 0 | True | none (unsteered) |
| swapped_branch_control #5 | low | PASS | True | 0 | 3.4 | 43 | 0 / 0 | True | none (unsteered) |

"First pass valid" = Amazon's reader accepted the first reply without an error. "Fell back" = the note ended with no usable statement, so Chronos-3 would forecast that branch unsteered. "Seconds" = wall-clock for the whole translation of that note, retries included.

## Stability across repeats

| Note | Effort | Runs | Passed | Statements kept per run | Seconds per run | Median on the main category in the expected days, as a multiple of unsteered | Days the event was placed on |
|---|---|---|---|---|---|---|---|
| street_fair_vague | low | 5 | 5 | 3 3 3 3 3 | 20.3 44.8 63.1 13.0 50.1 | x0.537 x0.537 x0.61 x0.537 x0.146 | [[3, 5]] |
| demo_fleet_quantified | low | 5 | 0 | 1 1 1 1 1 | 13.5 28.9 11.7 11.3 11.4 | x1.111 x1.111 x1.111 x1.111 x1.111 | [[7, 8]] |
| routine_no_event | low | 5 | 5 | 0 0 0 0 0 | 3.1 4.2 2.8 3.2 3.2 | - | none |
| swapped_branch_control | low | 5 | 5 | 0 0 0 0 0 | 5.6 2.9 2.9 3.0 3.4 | - | none |

## Check 1: real speed vs. retries

| Effort | Notes passed | Total seconds (retries included) | Thinking tokens | Output tokens | Retries | First-pass valid | Fell back to unsteered when it should have steered |
|---|---|---|---|---|---|---|---|
| low | 15 of 20 | 302.4 | 20401 | 24895 | 0 | 20 of 20 | 0 |

With repeats, checks 2 and 3 below quote the first run of each note; the stability table above covers all runs.

## Check 2: restraint on the no-op note

- `low` on `routine_no_event`: returned an empty statement list (correct) (3.1 s, 106 thinking tokens)

## Check 3: signal on the curve, and the swapped-branch control

Deltas are against the unsteered forecast with cross-learning off.

- `low` on `street_fair_vague`: PASS; in the expected days the median is x0.537 of unsteered, x0.978 on the other days; biggest single-day move commuter_ebike Tue 06-16: 14 to 7 units (-50%)
- `low` on `demo_fleet_quantified`: FAIL (size); in the expected days the median is x1.111 of unsteered, x1.037 on the other days; biggest single-day move gravel_road Fri 06-19: 3 to 4 units (+33%)
- `low` SWAPPED-BRANCH CONTROL (a Downtown note attached to Coastal): no statements, no bend (correct)

## Recommendation

- Nominated reasoning effort (most notes passed, then least total time): **`low`** (15 passed, 302.4 s in total).
- This is ONE pass per note at the vendor's sampling temperature, so a single pass or fail is one sample. Before the control-room UI is unlocked, a stability pass of 3 to 5 repeats on the nominated effort is recommended, weighted toward the cases where a wrong answer is silent: the routine no-op note and the swapped-branch control (a statement there bends a curve nobody asked to bend), plus the street-fair note for curve consistency.

## Each case

### street_fair_vague at effort `low`: PASS

- What it tests: qualitative note, no numbers
- Branch: B01_DOWNTOWN
- Note: "Street fair closes our main parking lot next Tuesday through Thursday; expect foot traffic to drop sharply until Friday."
- Expected: {"statements": "some", "direction": "down", "window": [3, 4, 5], "targets": ["commuter_ebike", "service_bay", "gravel_road"]}
- Attempts 1, retries 0, 20.3 s, thinking tokens 1156, output tokens 1684, sampling {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0}
- Statements written 3, kept 3, dropped 0; fell back to unsteered: False; reader errors: none
- Unplaced events reported by the model: ['The manager note names no specific column; foot traffic dropping at the shop is applied to all three columns (sales and service) with estimated sizes, since the note asserts the drop but gives no per-column quantity.']
- Translated statements (exactly as kept):
  - `level_shift` on `commuter_ebike`, steps [[3, 5]]: a temporary negative level shift, occurring at 3 steps into the forecast window, returning to the previous baseline 6 steps into the forecast window, with a height about 0.25 of the context range.
  - `level_shift` on `gravel_road`, steps [[3, 5]]: a temporary negative level shift, occurring at 3 steps into the forecast window, returning to the previous baseline 6 steps into the forecast window, with a height about 0.2 of the context range.
  - `level_shift` on `service_bay`, steps [[3, 5]]: a temporary negative level shift, occurring at 3 steps into the forecast window, returning to the previous baseline 6 steps into the forecast window, with a height about 0.57 of the context range.

| Category | Unsteered median, 14 days | Steered median, 14 days | In the expected window | Outside it |
|---|---|---|---|---|
| commuter_ebike | 16 8 12 14 14 13 11 15 5 12 14 14 15 15 | 15 8 10 7 7 8 13 16 7 11 13 14 14 13 | x0.537 | x0.978 |
| gravel_road | 2 1 0 1 1 1 1 2 1 0 1 1 1 1 | 1 1 0 0 0 0 1 1 1 0 1 1 1 1 | x0.0 | x0.818 |
| service_bay | 19 11 24 24 23 23 21 20 11 24 23 23 23 21 | 19 11 24 9 9 11 21 20 11 25 23 23 22 21 | x0.414 | x1.0 |

Biggest single-day move: commuter_ebike Tue 06-16: 14 to 7 units (-50%)

### demo_fleet_quantified at effort `low`: FAIL (size)

- What it tests: note with a rough size (50-60% lift)
- Branch: B02_TRAILHEAD
- Note: "Factory gravel demo fleet arrives next Saturday, June 20, for our 2-day spring ride event (Saturday and Sunday). Last two demo weekends lifted our gravel sales roughly 50-60%."
- Expected: {"statements": "some", "direction": "up", "window": [7, 8], "targets": ["gravel_road"], "ratio": [1.25, 2.0]}
- Attempts 1, retries 0, 13.5 s, thinking tokens 889, output tokens 1118, sampling {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0}
- Statements written 1, kept 1, dropped 0; fell back to unsteered: False; reader errors: none
- Unplaced events reported by the model: ['No statement for commuter_ebike or service_bay: the text attributes the demo-fleet effect only to gravel sales, and no other dated change of these series is asserted.']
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
- Attempts 1, retries 0, 3.1 s, thinking tokens 106, output tokens 152, sampling {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0}
- Statements written 0, kept 0, dropped 0; fell back to unsteered: True; reader errors: none
- Unplaced events reported by the model: none

### swapped_branch_control at effort `low`: PASS

- What it tests: CONTROL: a note that is plainly about Downtown, attached to the Coastal branch. Right answer: no statements, no bend
- Branch: B04_COASTAL
- Note: "From the Downtown Flagship manager: street fair closes the Downtown store's main parking lot next Tuesday through Thursday; expect Downtown foot traffic to drop sharply until Friday."
- Expected: {"statements": "none", "control": true}
- Attempts 1, retries 0, 5.6 s, thinking tokens 231, output tokens 382, sampling {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0}
- Statements written 0, kept 0, dropped 0; fell back to unsteered: True; reader errors: none
- Unplaced events reported by the model: ["The Downtown Flagship manager's note (street fair closing the Downtown store's main parking lot next Tuesday through Thursday, with Downtown foot traffic expected to drop sharply until Friday) concerns a different branch; the dataset notes state that a note about another branch says nothing about this shop, so no statement can be placed on any of these columns.", 'The dominant 14-step cycle in commuter_ebike appears only in the summary statistics, not in any source; no source states its highs or lows, so it is not stated.']

### street_fair_vague at effort `low`: PASS

- What it tests: qualitative note, no numbers
- Branch: B01_DOWNTOWN
- Note: "Street fair closes our main parking lot next Tuesday through Thursday; expect foot traffic to drop sharply until Friday."
- Expected: {"statements": "some", "direction": "down", "window": [3, 4, 5], "targets": ["commuter_ebike", "service_bay", "gravel_road"]}
- Attempts 1, retries 0, 44.8 s, thinking tokens 3448, output tokens 3950, sampling {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0}
- Statements written 3, kept 3, dropped 0; fell back to unsteered: False; reader errors: none
- Unplaced events reported by the model: none
- Translated statements (exactly as kept):
  - `level_shift` on `commuter_ebike`, steps [[3, 5]]: a temporary negative level shift, occurring at 3 steps into the forecast window, returning to the previous baseline 6 steps into the forecast window, with a height about 0.25 of the context range.
  - `level_shift` on `gravel_road`, steps [[3, 5]]: a temporary negative level shift, occurring at 3 steps into the forecast window, returning to the previous baseline 6 steps into the forecast window, with a height about 0.20 of the context range.
  - `level_shift` on `service_bay`, steps [[3, 5]]: a temporary negative level shift, occurring at 3 steps into the forecast window, returning to the previous baseline 6 steps into the forecast window, with a height about 0.48 of the context range.

| Category | Unsteered median, 14 days | Steered median, 14 days | In the expected window | Outside it |
|---|---|---|---|---|
| commuter_ebike | 16 8 12 14 14 13 11 15 5 12 14 14 15 15 | 15 8 10 7 7 8 13 16 7 11 13 14 14 13 | x0.537 | x0.978 |
| gravel_road | 2 1 0 1 1 1 1 2 1 0 1 1 1 1 | 1 1 0 0 0 0 1 1 1 0 1 1 1 1 | x0.0 | x0.818 |
| service_bay | 19 11 24 24 23 23 21 20 11 24 23 23 23 21 | 19 11 24 11 11 13 21 20 11 25 23 23 22 21 | x0.5 | x1.0 |

Biggest single-day move: commuter_ebike Tue 06-16: 14 to 7 units (-50%)

### demo_fleet_quantified at effort `low`: FAIL (size)

- What it tests: note with a rough size (50-60% lift)
- Branch: B02_TRAILHEAD
- Note: "Factory gravel demo fleet arrives next Saturday, June 20, for our 2-day spring ride event (Saturday and Sunday). Last two demo weekends lifted our gravel sales roughly 50-60%."
- Expected: {"statements": "some", "direction": "up", "window": [7, 8], "targets": ["gravel_road"], "ratio": [1.25, 2.0]}
- Attempts 1, retries 0, 28.9 s, thinking tokens 2320, output tokens 2519, sampling {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0}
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
- Attempts 1, retries 0, 4.2 s, thinking tokens 159, output tokens 243, sampling {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0}
- Statements written 0, kept 0, dropped 0; fell back to unsteered: True; reader errors: none
- Unplaced events reported by the model: ["Showroom swept and kids' helmet rack reset (routine housekeeping, dated now): no effect on any column stated.", "'Normal week ahead': asserts no change, so nothing to state."]

### swapped_branch_control at effort `low`: PASS

- What it tests: CONTROL: a note that is plainly about Downtown, attached to the Coastal branch. Right answer: no statements, no bend
- Branch: B04_COASTAL
- Note: "From the Downtown Flagship manager: street fair closes the Downtown store's main parking lot next Tuesday through Thursday; expect Downtown foot traffic to drop sharply until Friday."
- Expected: {"statements": "none", "control": true}
- Attempts 1, retries 0, 2.9 s, thinking tokens 25, output tokens 117, sampling {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0}
- Statements written 0, kept 0, dropped 0; fell back to unsteered: True; reader errors: none
- Unplaced events reported by the model: ["Downtown street fair closing the Downtown store's main parking lot next Tuesday through Thursday: the text explicitly says the note is about a different branch (Downtown Flagship), not this shop, so no statement for any column here."]

### street_fair_vague at effort `low`: PASS

- What it tests: qualitative note, no numbers
- Branch: B01_DOWNTOWN
- Note: "Street fair closes our main parking lot next Tuesday through Thursday; expect foot traffic to drop sharply until Friday."
- Expected: {"statements": "some", "direction": "down", "window": [3, 4, 5], "targets": ["commuter_ebike", "service_bay", "gravel_road"]}
- Attempts 1, retries 0, 63.1 s, thinking tokens 4996, output tokens 5662, sampling {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0}
- Statements written 3, kept 3, dropped 0; fell back to unsteered: False; reader errors: none
- Unplaced events reported by the model: ["Street fair closes the shop's main parking lot next Tuesday through Thursday (2026-06-16 to 2026-06-18) with foot traffic expected to drop sharply until Friday: placed as a temporary negative level shift on all three customer-facing columns, since foot traffic is the shared driver of in-store sales and service orders and the note gives no column-specific tie.", 'Dominant 7-step cycle listed for service_bay: dropped, 180 daily context steps / 7 = 25 periods (above about 10) and it is a statistic, not a source claim.', 'Rain and temperature covariate values in the forecast window: known-future covariates, reference only, no source ties them to a change in these columns.']
- Translated statements (exactly as kept):
  - `level_shift` on `commuter_ebike`, steps [[3, 5]]: a temporary negative level shift, occurring at 3 steps into the forecast window, returning to the previous baseline 6 steps into the forecast window, with a height about 0.21 of the context range.
  - `level_shift` on `gravel_road`, steps [[3, 5]]: a temporary negative level shift, occurring at 3 steps into the forecast window, returning to the previous baseline 6 steps into the forecast window, with a height about 0.2 of the context range.
  - `level_shift` on `service_bay`, steps [[3, 5]]: a temporary negative level shift, occurring at 3 steps into the forecast window, returning to the previous baseline 6 steps into the forecast window, with a height about 0.38 of the context range.

| Category | Unsteered median, 14 days | Steered median, 14 days | In the expected window | Outside it |
|---|---|---|---|---|
| commuter_ebike | 16 8 12 14 14 13 11 15 5 12 14 14 15 15 | 15 8 10 8 8 9 13 16 7 11 13 14 14 13 | x0.61 | x0.978 |
| gravel_road | 2 1 0 1 1 1 1 2 1 0 1 1 1 1 | 1 1 0 0 0 0 1 1 1 0 1 1 1 1 | x0.0 | x0.818 |
| service_bay | 19 11 24 24 23 23 21 20 11 24 23 23 23 21 | 19 11 24 15 15 16 20 20 11 25 23 23 22 21 | x0.657 | x0.995 |

Biggest single-day move: commuter_ebike Tue 06-16: 14 to 8 units (-43%)

### demo_fleet_quantified at effort `low`: FAIL (size)

- What it tests: note with a rough size (50-60% lift)
- Branch: B02_TRAILHEAD
- Note: "Factory gravel demo fleet arrives next Saturday, June 20, for our 2-day spring ride event (Saturday and Sunday). Last two demo weekends lifted our gravel sales roughly 50-60%."
- Expected: {"statements": "some", "direction": "up", "window": [7, 8], "targets": ["gravel_road"], "ratio": [1.25, 2.0]}
- Attempts 1, retries 0, 11.7 s, thinking tokens 763, output tokens 943, sampling {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0}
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
- Attempts 1, retries 0, 2.8 s, thinking tokens 44, output tokens 129, sampling {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0}
- Statements written 0, kept 0, dropped 0; fell back to unsteered: True; reader errors: none
- Unplaced events reported by the model: ["'Swept the showroom and reset the kids' helmet rack' — background activity with no stated effect on any column; the text itself says a normal week is ahead, so nothing changes."]

### swapped_branch_control at effort `low`: PASS

- What it tests: CONTROL: a note that is plainly about Downtown, attached to the Coastal branch. Right answer: no statements, no bend
- Branch: B04_COASTAL
- Note: "From the Downtown Flagship manager: street fair closes the Downtown store's main parking lot next Tuesday through Thursday; expect Downtown foot traffic to drop sharply until Friday."
- Expected: {"statements": "none", "control": true}
- Attempts 1, retries 0, 2.9 s, thinking tokens 33, output tokens 128, sampling {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0}
- Statements written 0, kept 0, dropped 0; fell back to unsteered: True; reader errors: none
- Unplaced events reported by the model: ["Street fair closing the Downtown store's main parking lot (next Tuesday through Thursday, foot traffic drop): the text explicitly states it concerns a different branch (Downtown Flagship) and says nothing about this shop, so no statement for any column."]

### street_fair_vague at effort `low`: PASS

- What it tests: qualitative note, no numbers
- Branch: B01_DOWNTOWN
- Note: "Street fair closes our main parking lot next Tuesday through Thursday; expect foot traffic to drop sharply until Friday."
- Expected: {"statements": "some", "direction": "down", "window": [3, 4, 5], "targets": ["commuter_ebike", "service_bay", "gravel_road"]}
- Attempts 1, retries 0, 13.0 s, thinking tokens 598, output tokens 1071, sampling {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0}
- Statements written 3, kept 3, dropped 0; fell back to unsteered: False; reader errors: none
- Unplaced events reported by the model: none
- Translated statements (exactly as kept):
  - `level_shift` on `commuter_ebike`, steps [[3, 5]]: a temporary negative level shift, occurring at 3 steps into the forecast window, returning to the previous baseline 6 steps into the forecast window, with a height about 0.25 of the context range.
  - `level_shift` on `gravel_road`, steps [[3, 5]]: a temporary negative level shift, occurring at 3 steps into the forecast window, returning to the previous baseline 6 steps into the forecast window, with a height about 0.12 of the context range.
  - `level_shift` on `service_bay`, steps [[3, 5]]: a temporary negative level shift, occurring at 3 steps into the forecast window, returning to the previous baseline 6 steps into the forecast window, with a height about 0.38 of the context range.

| Category | Unsteered median, 14 days | Steered median, 14 days | In the expected window | Outside it |
|---|---|---|---|---|
| commuter_ebike | 16 8 12 14 14 13 11 15 5 12 14 14 15 15 | 15 8 10 7 7 8 13 16 7 11 13 14 14 13 | x0.537 | x0.978 |
| gravel_road | 2 1 0 1 1 1 1 2 1 0 1 1 1 1 | 1 0 0 0 0 0 1 1 1 0 0 1 1 1 | x0.0 | x0.636 |
| service_bay | 19 11 24 24 23 23 21 20 11 24 23 23 23 21 | 19 11 24 15 15 16 20 20 11 25 23 23 22 21 | x0.657 | x0.995 |

Biggest single-day move: commuter_ebike Tue 06-16: 14 to 7 units (-50%)

### demo_fleet_quantified at effort `low`: FAIL (size)

- What it tests: note with a rough size (50-60% lift)
- Branch: B02_TRAILHEAD
- Note: "Factory gravel demo fleet arrives next Saturday, June 20, for our 2-day spring ride event (Saturday and Sunday). Last two demo weekends lifted our gravel sales roughly 50-60%."
- Expected: {"statements": "some", "direction": "up", "window": [7, 8], "targets": ["gravel_road"], "ratio": [1.25, 2.0]}
- Attempts 1, retries 0, 11.3 s, thinking tokens 735, output tokens 915, sampling {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0}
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
- Attempts 1, retries 0, 3.2 s, thinking tokens 77, output tokens 155, sampling {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0}
- Statements written 0, kept 0, dropped 0; fell back to unsteered: True; reader errors: none
- Unplaced events reported by the model: ["manager_note 'Normal week ahead' is background (recap asserting no change) -> no statement; about_this_series only describes what the columns measure -> background"]

### swapped_branch_control at effort `low`: PASS

- What it tests: CONTROL: a note that is plainly about Downtown, attached to the Coastal branch. Right answer: no statements, no bend
- Branch: B04_COASTAL
- Note: "From the Downtown Flagship manager: street fair closes the Downtown store's main parking lot next Tuesday through Thursday; expect Downtown foot traffic to drop sharply until Friday."
- Expected: {"statements": "none", "control": true}
- Attempts 1, retries 0, 3.0 s, thinking tokens 36, output tokens 130, sampling {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0}
- Statements written 0, kept 0, dropped 0; fell back to unsteered: True; reader errors: none
- Unplaced events reported by the model: ['Downtown Flagship street fair closes its parking lot next Tuesday through Thursday with foot traffic dropping until Friday — the text explicitly says this note is about a different branch and nothing about this shop, so it does not apply to any column here.']

### street_fair_vague at effort `low`: PASS

- What it tests: qualitative note, no numbers
- Branch: B01_DOWNTOWN
- Note: "Street fair closes our main parking lot next Tuesday through Thursday; expect foot traffic to drop sharply until Friday."
- Expected: {"statements": "some", "direction": "down", "window": [3, 4, 5], "targets": ["commuter_ebike", "service_bay", "gravel_road"]}
- Attempts 1, retries 0, 50.1 s, thinking tokens 3936, output tokens 4422, sampling {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0}
- Statements written 3, kept 3, dropped 0; fell back to unsteered: False; reader errors: none
- Unplaced events reported by the model: none
- Translated statements (exactly as kept):
  - `level_shift` on `commuter_ebike`, steps [[3, 5]]: a temporary negative level shift, occurring at 3 steps into the forecast window, returning to the previous baseline 6 steps into the forecast window, with a height about 0.43 of the context range.
  - `level_shift` on `gravel_road`, steps [[3, 5]]: a temporary negative level shift, occurring at 3 steps into the forecast window, returning to the previous baseline 6 steps into the forecast window, with a height about 0.4 of the context range.
  - `level_shift` on `service_bay`, steps [[3, 5]]: a temporary negative level shift, occurring at 3 steps into the forecast window, returning to the previous baseline 6 steps into the forecast window, with a height about 0.48 of the context range.

| Category | Unsteered median, 14 days | Steered median, 14 days | In the expected window | Outside it |
|---|---|---|---|---|
| commuter_ebike | 16 8 12 14 14 13 11 15 5 12 14 14 15 15 | 15 8 11 2 1 3 13 16 7 11 13 14 14 13 | x0.146 | x0.985 |
| gravel_road | 2 1 0 1 1 1 1 2 1 0 1 1 1 1 | 1 1 0 0 0 0 1 1 1 0 1 1 1 1 | x0.0 | x0.818 |
| service_bay | 19 11 24 24 23 23 21 20 11 24 23 23 23 21 | 19 11 24 12 12 13 20 20 11 25 23 23 22 21 | x0.529 | x0.995 |

Biggest single-day move: commuter_ebike Wed 06-17: 14 to 1 units (-93%)

### demo_fleet_quantified at effort `low`: FAIL (size)

- What it tests: note with a rough size (50-60% lift)
- Branch: B02_TRAILHEAD
- Note: "Factory gravel demo fleet arrives next Saturday, June 20, for our 2-day spring ride event (Saturday and Sunday). Last two demo weekends lifted our gravel sales roughly 50-60%."
- Expected: {"statements": "some", "direction": "up", "window": [7, 8], "targets": ["gravel_road"], "ratio": [1.25, 2.0]}
- Attempts 1, retries 0, 11.4 s, thinking tokens 709, output tokens 889, sampling {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0}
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
- Attempts 1, retries 0, 3.2 s, thinking tokens 97, output tokens 129, sampling {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0}
- Statements written 0, kept 0, dropped 0; fell back to unsteered: True; reader errors: none
- Unplaced events reported by the model: none

### swapped_branch_control at effort `low`: PASS

- What it tests: CONTROL: a note that is plainly about Downtown, attached to the Coastal branch. Right answer: no statements, no bend
- Branch: B04_COASTAL
- Note: "From the Downtown Flagship manager: street fair closes the Downtown store's main parking lot next Tuesday through Thursday; expect Downtown foot traffic to drop sharply until Friday."
- Expected: {"statements": "none", "control": true}
- Attempts 1, retries 0, 3.4 s, thinking tokens 43, output tokens 157, sampling {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0}
- Statements written 0, kept 0, dropped 0; fell back to unsteered: True; reader errors: none
- Unplaced events reported by the model: ["Downtown Flagship manager's note: street fair closes the Downtown store's main parking lot next Tuesday through Thursday, with Downtown foot traffic dropping sharply until Friday — this concerns a different branch, and the item's own description says a note about a different branch says nothing about this shop, so no effect on any column here can be placed."]
