# Translator bench: qwen4 as the Chronos-3 text-steering translator

Run 2026-12-05T08:42:15. Model `qwen4-35b-a3b` on this machine through llama.cpp; Amazon's translator prompts and reply reader unchanged; no Bedrock, no cloud call. History ends 2026-06-12, so forecast day 1 is Saturday 2026-06-13. Both curves (unsteered and steered) are forecast with cross-learning off.

## Verdict

Qwen4 works as a local replacement for Amazon's Bedrock translator. All 21 first replies were accepted by Amazon's
reply reader: no retries, no dropped statements, no thinking text reaching the reader, no silent fallbacks where a
statement was expected.

| Effort | Notes passed | Total time | Thinking tokens |
|---|---|---|---|
| `low` | 6 of 7 | 71 s | 3,832 |
| `high` | 6 of 7 | 141 s | 9,266 |
| `off` | 5 of 7 | 97 s | 0 |

Nominated effort: **`low`**. Same notes passed as `high` in half the time. `off` is not faster than `low` and it
placed the street fair in the wrong week once.

## What the curves did

- **Street fair, vague note (the hero moment): works.** Qwen4 wrote three "temporary negative level shift" statements
  on Tuesday to Thursday, one per category. Downtown commuter e-bikes go from 14, 14, 13 unsteered to 8, 8, 9 (`high`)
  or 4, 4, 5 (`low`) and are back to baseline on Friday. Service work orders go from 24, 23, 23 to about 15, 15, 16.
  The other eleven days move by about 2%.
- **The size of a vague note varies between runs.** "Drop sharply" became "about 0.21 of the context range" at `high`
  and "about 0.36" at `low`: a 40% drop against a 70% drop. Both are fair readings of "sharply". The demo should
  present a vague note as a direction and a window, not a calibrated number.
- **Quantified note: the translation is right, the forecast under-delivers.** At `low` and `off` Qwen4 wrote "a height
  about 56% (55%) of its recent level" on the next Saturday and Sunday, which is what the manager said. Chronos-3
  moved Trailhead gravel from 5, 4 to 6, 5 units: about +22%, not +55%. This is a series that sells 1 to 5 a day
  with whole-number medians. At `high` Qwen4 expressed the same lift as "0.12 of the context range" and the move was
  smaller (+11%). The pass band I declared in advance was x1.25 to x2.0, so this is a FAIL at all three efforts.
- **Hard limit from the whiteboard text: works.** "Values at exactly 0 while it lasts" on Saturday and Sunday; gravel
  goes from 5, 4 to 0, 0 and the rest of the fortnight is unchanged. All three efforts.
- **Restraint: 6 of 6.** The routine note and the hedged note both produced an empty statement list at every effort,
  in 3 to 8 seconds.
- **Swapped-branch control: 3 of 3 correct.** A note that is plainly about Downtown, attached to Coastal, produced no
  statements and no bend. This depends on one line I added telling the translator which shop the series belongs to;
  Amazon's prompt does not otherwise tell the model whose numbers it is looking at.
- **The bend follows the text.** The same street-fair wording with no branch named, given to Coastal as if its own
  manager wrote it, bends Coastal on Tuesday to Thursday (e-bikes 6, 6, 9 to 2, 2, 4 at `low`).
- **`off` misplaced one event.** For Downtown it put the street fair on the Tuesday to Thursday of the following week
  (23 to 25 June) instead of 16 to 18 June; for Coastal, same wording, it chose the right week. "Next Tuesday" said on
  a Friday is ambiguous in English; `high` and `low` read it as the coming Tuesday all four times.

## Speed, plainly

There were no retries, so the time difference is thinking, not validation. A note that produces statements takes
10 to 24 seconds at `low` (street fair 24 s, demo fleet 10 s, whiteboard limit 13 s); a note that produces nothing
takes 3 to 4 seconds. A steering preset with two event notes therefore costs about 35 seconds of translation at
`low`. **That misses the design's "every preset under 10 seconds end to end" target.** The forecast itself is under
half a second; the wait is Qwen4 reading Amazon's 65,000-character prompt and reasoning about the note. Options to
decide before the UI: show the translate stage running live (honest, and it is the interesting part), or pre-translate
when a note arrives rather than when the forecast is requested.

## Corrections made to this record

1. **The first `off` run did not run.** Every call returned HTTP 500 because of my request, not the model:
   llama-server passes `enable_thinking=true` by default and Qwen4's template rejects that together with
   `reasoning_effort=off`. I now send `enable_thinking=false` for `off`, and the `off` rows here are from the rerun.
   In the failed run my harness scored three no-statement cases as PASS although nothing had run; it now reports ERROR
   when every call fails. The first run is kept unedited as `translator_bench_qwen4_run1_raw.json`.
2. **A scorer defect in my harness.** A window ratio of exactly 0.0 was treated as "missing", so the whiteboard limit
   (gravel forced to exactly 0) was marked FAIL at `high` and `low`. It was re-judged from the saved numbers with no
   model call and is a PASS; the original verdict is kept in the JSON as `verdict_before_scorer_fix`.
3. **The "biggest move" column** first reported the largest percentage on any category, which picked a 1-to-0 change
   on gravel (-100%). It now reports the note's main category in units.

## Recommendation

- Lock in `reasoning_effort = "low"` for translation.
- Each row in this file is ONE sample at temperature 1.0. The five-repeat stability pass at `low` is in
  `docs/translator_bench_qwen4_low_stability.md`: routine note 5 of 5 empty, swapped-branch control 5 of 5 empty,
  street fair 5 of 5 on the right days (depth varied from -39% to -85%), demo fleet 0 of 5 on size (+11% every time).
- Open decision for you: the 10-second target (see "Speed, plainly").

Sampling is Alibaba's recommendation per mode (thinking: temperature 1.0, top_p 0.95, top_k 20, min_p 0; thinking off: temperature 0.7, top_p 0.80, top_k 20, presence_penalty 1.5). At these temperatures a single run is one sample, not a guarantee.

## Summary

| Note | Effort | Verdict | First pass valid | Retries | Seconds | Thinking tokens | Kept / dropped | Fell back | Biggest one-day move on the note's main category |
|---|---|---|---|---|---|---|---|---|---|
| street_fair_vague | high | PASS | True | 0 | 50.6 | 3412 | 3 / 0 | False | commuter_ebike Tue 06-16: 14 to 8 units (-43%) |
| demo_fleet_quantified | high | FAIL (size) | True | 0 | 21.1 | 1532 | 1 / 0 | False | gravel_road Fri 06-19: 3 to 4 units (+33%) |
| routine_no_event | high | PASS | True | 0 | 8.1 | 288 | 0 / 0 | True | none (unsteered) |
| hedged_maybe | high | PASS | True | 0 | 4.2 | 140 | 0 / 0 | True | none (unsteered) |
| supply_constraint | high | PASS | True | 0 | 19.8 | 1437 | 1 / 0 | False | gravel_road Sat 06-13: 5 to 0 units (-100%) |
| swapped_branch_control | high | PASS | True | 0 | 7.8 | 418 | 0 / 0 | True | none (unsteered) |
| same_note_other_branch | high | PASS | True | 0 | 28.9 | 2039 | 3 / 0 | False | commuter_ebike Thu 06-18: 9 to 5 units (-44%) |
| street_fair_vague | low | PASS | True | 0 | 23.9 | 1495 | 3 / 0 | False | commuter_ebike Tue 06-16: 14 to 4 units (-71%) |
| demo_fleet_quantified | low | FAIL (size) | True | 0 | 9.9 | 571 | 1 / 0 | False | gravel_road Sat 06-20: 5 to 6 units (+20%) |
| routine_no_event | low | PASS | True | 0 | 3.7 | 104 | 0 / 0 | True | none (unsteered) |
| hedged_maybe | low | PASS | True | 0 | 3.4 | 60 | 0 / 0 | True | none (unsteered) |
| supply_constraint | low | PASS | True | 0 | 13.3 | 844 | 1 / 0 | False | gravel_road Sat 06-13: 5 to 0 units (-100%) |
| swapped_branch_control | low | PASS | True | 0 | 3.6 | 79 | 0 / 0 | True | none (unsteered) |
| same_note_other_branch | low | PASS | True | 0 | 13.4 | 679 | 3 / 0 | False | commuter_ebike Thu 06-18: 9 to 4 units (-56%) |
| street_fair_vague | off | FAIL (direction, localised) | True | 0 | 28.3 | 0 | 3 / 0 | False | commuter_ebike Tue 06-23: 14 to 5 units (-64%) |
| demo_fleet_quantified | off | FAIL (size) | True | 0 | 13.1 | 0 | 1 / 0 | False | gravel_road Sat 06-20: 5 to 6 units (+20%) |
| routine_no_event | off | PASS | True | 0 | 4.2 | 0 | 0 / 0 | True | none (unsteered) |
| hedged_maybe | off | PASS | True | 0 | 6.8 | 0 | 0 / 0 | True | none (unsteered) |
| supply_constraint | off | PASS | True | 0 | 26.5 | 0 | 1 / 0 | False | gravel_road Sat 06-13: 5 to 0 units (-100%) |
| swapped_branch_control | off | PASS | True | 0 | 5.9 | 0 | 0 / 0 | True | none (unsteered) |
| same_note_other_branch | off | PASS | True | 0 | 12.1 | 0 | 3 / 0 | False | commuter_ebike Thu 06-18: 9 to 3 units (-67%) |

"First pass valid" = Amazon's reader accepted the first reply without an error. "Fell back" = the note ended with no usable statement, so Chronos-3 would forecast that branch unsteered. "Seconds" = wall-clock for the whole translation of that note, retries included.

## Check 1: real speed vs. retries

| Effort | Notes passed | Total seconds (retries included) | Thinking tokens | Output tokens | Retries | First-pass valid | Fell back to unsteered when it should have steered |
|---|---|---|---|---|---|---|---|
| high | 6 of 7 | 140.5 | 9266 | 11267 | 0 | 7 of 7 | 0 |
| low | 6 of 7 | 71.2 | 3832 | 5506 | 0 | 7 of 7 | 0 |
| off | 5 of 7 | 96.9 | 0 | 7027 | 0 | 7 of 7 | 0 |

## Check 2: restraint on the no-op note

- `high` on `routine_no_event`: returned an empty statement list (correct) (8.1 s, 288 thinking tokens)
- `high` on `hedged_maybe`: returned an empty statement list (correct) (4.2 s, 140 thinking tokens)
- `low` on `routine_no_event`: returned an empty statement list (correct) (3.7 s, 104 thinking tokens)
- `low` on `hedged_maybe`: returned an empty statement list (correct) (3.4 s, 60 thinking tokens)
- `off` on `routine_no_event`: returned an empty statement list (correct) (4.2 s, 0 thinking tokens)
- `off` on `hedged_maybe`: returned an empty statement list (correct) (6.8 s, 0 thinking tokens)

## Check 3: signal on the curve, and the swapped-branch control

Deltas are against the unsteered forecast with cross-learning off.

- `high` on `street_fair_vague`: PASS; in the expected days the median is x0.61 of unsteered, x0.978 on the other days; biggest single-day move commuter_ebike Tue 06-16: 14 to 8 units (-43%)
- `high` on `demo_fleet_quantified`: FAIL (size); in the expected days the median is x1.111 of unsteered, x1.037 on the other days; biggest single-day move gravel_road Fri 06-19: 3 to 4 units (+33%)
- `high` on `supply_constraint`: PASS; in the expected days the median is x0.0 of unsteered, x0.926 on the other days; biggest single-day move gravel_road Sat 06-13: 5 to 0 units (-100%)
- `high` SWAPPED-BRANCH CONTROL (a Downtown note attached to Coastal): no statements, no bend (correct)
- `high` same unnamed note given to Coastal as its own: PASS; x0.524 in the fair days (shows the bend follows the text, not the branch)
- `low` on `street_fair_vague`: PASS; in the expected days the median is x0.317 of unsteered, x0.985 on the other days; biggest single-day move commuter_ebike Tue 06-16: 14 to 4 units (-71%)
- `low` on `demo_fleet_quantified`: FAIL (size); in the expected days the median is x1.222 of unsteered, x1.0 on the other days; biggest single-day move gravel_road Sat 06-20: 5 to 6 units (+20%)
- `low` on `supply_constraint`: PASS; in the expected days the median is x0.0 of unsteered, x0.926 on the other days; biggest single-day move gravel_road Sat 06-13: 5 to 0 units (-100%)
- `low` SWAPPED-BRANCH CONTROL (a Downtown note attached to Coastal): no statements, no bend (correct)
- `low` same unnamed note given to Coastal as its own: PASS; x0.381 in the fair days (shows the bend follows the text, not the branch)
- `off` on `street_fair_vague`: FAIL (direction, localised); in the expected days the median is x0.976 of unsteered, x0.796 on the other days; biggest single-day move commuter_ebike Tue 06-23: 14 to 5 units (-64%)
- `off` on `demo_fleet_quantified`: FAIL (size); in the expected days the median is x1.222 of unsteered, x1.0 on the other days; biggest single-day move gravel_road Sat 06-20: 5 to 6 units (+20%)
- `off` on `supply_constraint`: PASS; in the expected days the median is x0.0 of unsteered, x0.926 on the other days; biggest single-day move gravel_road Sat 06-13: 5 to 0 units (-100%)
- `off` SWAPPED-BRANCH CONTROL (a Downtown note attached to Coastal): no statements, no bend (correct)
- `off` same unnamed note given to Coastal as its own: PASS; x0.238 in the fair days (shows the bend follows the text, not the branch)

## Recommendation

- Nominated reasoning effort (most notes passed, then least total time): **`low`** (6 passed, 71.2 s in total).
- This is ONE pass per note at the vendor's sampling temperature, so a single pass or fail is one sample. Before the control-room UI is unlocked, a stability pass of 3 to 5 repeats on the nominated effort is recommended, weighted toward the cases where a wrong answer is silent: the routine no-op note and the swapped-branch control (a statement there bends a curve nobody asked to bend), plus the street-fair note for curve consistency.

## Each case

### street_fair_vague at effort `high`: PASS

- What it tests: qualitative note, no numbers
- Branch: B01_DOWNTOWN
- Note: "Street fair closes our main parking lot next Tuesday through Thursday; expect foot traffic to drop sharply until Friday."
- Expected: {"statements": "some", "direction": "down", "window": [3, 4, 5], "targets": ["commuter_ebike", "service_bay", "gravel_road"]}
- Attempts 1, retries 0, 50.6 s, thinking tokens 3412, output tokens 3884, sampling {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0}
- Statements written 3, kept 3, dropped 0; fell back to unsteered: False; reader errors: none
- Unplaced events reported by the model: none
- Translated statements (exactly as kept):
  - `level_shift` on `commuter_ebike`, steps [[3, 5]]: a temporary negative level shift, occurring at 3 steps into the forecast window, returning to the previous baseline 6 steps into the forecast window, with a height about 0.21 of the context range.
  - `level_shift` on `gravel_road`, steps [[3, 5]]: a temporary negative level shift, occurring at 3 steps into the forecast window, returning to the previous baseline 6 steps into the forecast window, with a height about 0.1 of the context range.
  - `level_shift` on `service_bay`, steps [[3, 5]]: a temporary negative level shift, occurring at 3 steps into the forecast window, returning to the previous baseline 6 steps into the forecast window, with a height about 0.38 of the context range.

| Category | Unsteered median, 14 days | Steered median, 14 days | In the expected window | Outside it |
|---|---|---|---|---|
| commuter_ebike | 16 8 12 14 14 13 11 15 5 12 14 14 15 15 | 15 8 10 8 8 9 13 16 7 11 13 14 14 13 | x0.61 | x0.978 |
| gravel_road | 2 1 0 1 1 1 1 2 1 0 1 1 1 1 | 1 0 0 0 0 0 1 1 1 0 0 1 1 1 | x0.0 | x0.636 |
| service_bay | 19 11 24 24 23 23 21 20 11 24 23 23 23 21 | 19 11 24 15 15 16 20 20 11 25 23 23 22 21 | x0.657 | x0.995 |

Biggest single-day move: commuter_ebike Tue 06-16: 14 to 8 units (-43%)

### demo_fleet_quantified at effort `high`: FAIL (size)

- What it tests: note with a rough size (50-60% lift)
- Branch: B02_TRAILHEAD
- Note: "Factory gravel demo fleet arrives next Saturday, June 20, for our 2-day spring ride event (Saturday and Sunday). Last two demo weekends lifted our gravel sales roughly 50-60%."
- Expected: {"statements": "some", "direction": "up", "window": [7, 8], "targets": ["gravel_road"], "ratio": [1.25, 2.0]}
- Attempts 1, retries 0, 21.1 s, thinking tokens 1532, output tokens 1759, sampling {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0}
- Statements written 1, kept 1, dropped 0; fell back to unsteered: False; reader errors: none
- Unplaced events reported by the model: ["The demo fleet's own arrival and the 2-day spring ride event are not a column of this task; only its effect on gravel bike build sales is stated."]
- Translated statements (exactly as kept):
  - `level_shift` on `gravel_road`, steps [[7, 8]]: a temporary positive level shift, occurring at 7 steps into the forecast window, returning to the previous baseline 9 steps into the forecast window, with a height about 0.12 of the context range.

| Category | Unsteered median, 14 days | Steered median, 14 days | In the expected window | Outside it |
|---|---|---|---|---|
| commuter_ebike | 7 5 3 3 3 4 5 6 4 3 3 3 4 5 | 6 5 3 3 3 4 5 6 5 3 3 3 4 5 | x1.1 | x0.979 |
| gravel_road | 5 4 2 1 1 2 3 5 4 1 1 1 2 4 | 5 4 2 1 1 2 4 6 4 1 1 1 2 4 | x1.111 | x1.037 |
| service_bay | 17 17 10 10 9 12 16 17 17 10 10 9 12 17 | 17 17 10 10 9 12 16 17 17 10 10 9 13 16 | x1.0 | x1.0 |

Biggest single-day move: gravel_road Fri 06-19: 3 to 4 units (+33%)

### routine_no_event at effort `high`: PASS

- What it tests: harmless routine note
- Branch: B03_SUBURBIA
- Note: "Swept the showroom and reset the kids' helmet rack. Normal week ahead."
- Expected: {"statements": "none"}
- Attempts 1, retries 0, 8.1 s, thinking tokens 288, output tokens 606, sampling {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0}
- Statements written 0, kept 0, dropped 0; fell back to unsteered: True; reader errors: none
- Unplaced events reported by the model: ["Swept the showroom and reset the kids' helmet rack: a routine showroom tidy-up with no asserted effect on any of the three series - nothing to place.", "'Normal week ahead': the manager explicitly states no change for any series - background, not an event."]

### hedged_maybe at effort `high`: PASS

- What it tests: hedged guess (Amazon's prompt says to drop these)
- Branch: B04_COASTAL
- Note: "Might be a bit quieter next week if the wind keeps up, hard to say."
- Expected: {"statements": "none"}
- Attempts 1, retries 0, 4.2 s, thinking tokens 140, output tokens 246, sampling {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0}
- Statements written 0, kept 0, dropped 0; fell back to unsteered: True; reader errors: none
- Unplaced events reported by the model: ['Manager note: "Might be a bit quieter next week if the wind keeps up, hard to say." — hedged wording ("might", "if", "hard to say") and no stated date or magnitude; dropped per the HEDGED rule, so no series gets a statement.']

### supply_constraint at effort `high`: PASS

- What it tests: hard supply limit (the whiteboard text)
- Branch: B02_TRAILHEAD
- Note: "Shop whiteboard: Shimano brake shipment delayed 5 days - 0 gravel builds available until Monday."
- Expected: {"statements": "some", "direction": "down", "window": [0, 1], "targets": ["gravel_road"]}
- Attempts 1, retries 0, 19.8 s, thinking tokens 1437, output tokens 1668, sampling {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0}
- Statements written 1, kept 1, dropped 0; fell back to unsteered: False; reader errors: none
- Unplaced events reported by the model: ["'Shimano brake shipment delayed 5 days': the delay's start date is not stated; only the resulting zero-availability window (until Monday) is stated and placed."]
- Translated statements (exactly as kept):
  - `level_shift` on `gravel_road`, steps [[0, 1]]: a temporary negative level shift, occurring at 0 steps into the forecast window, returning to the previous baseline 2 steps into the forecast window, with values at exactly 0 while it lasts.

| Category | Unsteered median, 14 days | Steered median, 14 days | In the expected window | Outside it |
|---|---|---|---|---|
| commuter_ebike | 7 5 3 3 3 4 5 6 4 3 3 3 4 5 | 6 5 3 3 3 4 5 6 5 3 3 3 4 5 | x0.917 | x1.022 |
| gravel_road | 5 4 2 1 1 2 3 5 4 1 1 1 2 4 | 0 0 1 1 1 2 3 5 3 1 1 1 2 4 | x0.0 | x0.926 |
| service_bay | 17 17 10 10 9 12 16 17 17 10 10 9 12 17 | 17 17 10 10 9 12 16 17 17 10 10 9 13 16 | x1.0 | x1.0 |

Biggest single-day move: gravel_road Sat 06-13: 5 to 0 units (-100%)

### swapped_branch_control at effort `high`: PASS

- What it tests: CONTROL: a note that is plainly about Downtown, attached to the Coastal branch. Right answer: no statements, no bend
- Branch: B04_COASTAL
- Note: "From the Downtown Flagship manager: street fair closes the Downtown store's main parking lot next Tuesday through Thursday; expect Downtown foot traffic to drop sharply until Friday."
- Expected: {"statements": "none", "control": true}
- Attempts 1, retries 0, 7.8 s, thinking tokens 418, output tokens 563, sampling {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0}
- Statements written 0, kept 0, dropped 0; fell back to unsteered: True; reader errors: none
- Unplaced events reported by the model: ["Street fair closes the Downtown Flagship store's main parking lot next Tuesday through Thursday (2026-06-16 to 2026-06-18) and Downtown foot traffic drops until Friday: the note is from a different branch's manager, and the item's own description says a note about a different branch says nothing about this shop (Harbor & Path, B04_COASTAL), so no change of any column here is asserted."]

### same_note_other_branch at effort `high`: PASS

- What it tests: CAUSALITY: the unnamed street-fair note given to Coastal as if its own manager wrote it. The bend should follow the text
- Branch: B04_COASTAL
- Note: "Street fair closes our main parking lot next Tuesday through Thursday; expect foot traffic to drop sharply until Friday."
- Expected: {"statements": "some", "direction": "down", "window": [3, 4, 5], "targets": ["commuter_ebike", "service_bay", "gravel_road"]}
- Attempts 1, retries 0, 28.9 s, thinking tokens 2039, output tokens 2541, sampling {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0}
- Statements written 3, kept 3, dropped 0; fell back to unsteered: False; reader errors: none
- Unplaced events reported by the model: none
- Translated statements (exactly as kept):
  - `level_shift` on `commuter_ebike`, steps [[3, 5]]: a temporary negative level shift, occurring at 3 steps into the forecast window, returning to the previous baseline 6 steps into the forecast window, with a height about 0.23 of the context range.
  - `level_shift` on `gravel_road`, steps [[3, 5]]: a temporary negative level shift, occurring at 3 steps into the forecast window, returning to the previous baseline 6 steps into the forecast window, with a height about 0.18 of the context range.
  - `level_shift` on `service_bay`, steps [[3, 5]]: a temporary negative level shift, occurring at 3 steps into the forecast window, returning to the previous baseline 6 steps into the forecast window, with a height about 0.27 of the context range.

| Category | Unsteered median, 14 days | Steered median, 14 days | In the expected window | Outside it |
|---|---|---|---|---|
| commuter_ebike | 18 15 6 6 6 9 12 18 15 7 6 7 9 12 | 16 13 6 3 3 5 11 17 12 6 6 6 8 11 | x0.524 | x0.896 |
| gravel_road | 1 1 0 0 0 0 1 1 1 0 0 0 0 1 | 1 1 0 0 0 0 0 1 1 0 0 0 0 0 | xNone | x0.667 |
| service_bay | 12 11 8 7 7 9 10 12 12 8 7 7 9 10 | 11 10 8 4 4 6 10 11 10 8 7 7 8 10 | x0.609 | x0.943 |

Biggest single-day move: commuter_ebike Thu 06-18: 9 to 5 units (-44%)

### street_fair_vague at effort `low`: PASS

- What it tests: qualitative note, no numbers
- Branch: B01_DOWNTOWN
- Note: "Street fair closes our main parking lot next Tuesday through Thursday; expect foot traffic to drop sharply until Friday."
- Expected: {"statements": "some", "direction": "down", "window": [3, 4, 5], "targets": ["commuter_ebike", "service_bay", "gravel_road"]}
- Attempts 1, retries 0, 23.9 s, thinking tokens 1495, output tokens 1981, sampling {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0}
- Statements written 3, kept 3, dropped 0; fell back to unsteered: False; reader errors: none
- Unplaced events reported by the model: none
- Translated statements (exactly as kept):
  - `level_shift` on `commuter_ebike`, steps [[3, 5]]: a temporary negative level shift, occurring at 3 steps into the forecast window, returning to the previous baseline 6 steps into the forecast window, with a height about 0.36 of the context range.
  - `level_shift` on `gravel_road`, steps [[3, 5]]: a temporary negative level shift, occurring at 3 steps into the forecast window, returning to the previous baseline 6 steps into the forecast window, with a height about 0.2 of the context range.
  - `level_shift` on `service_bay`, steps [[3, 5]]: a temporary negative level shift, occurring at 3 steps into the forecast window, returning to the previous baseline 6 steps into the forecast window, with a height about 0.38 of the context range.

| Category | Unsteered median, 14 days | Steered median, 14 days | In the expected window | Outside it |
|---|---|---|---|---|
| commuter_ebike | 16 8 12 14 14 13 11 15 5 12 14 14 15 15 | 15 8 11 4 4 5 13 16 7 11 13 14 14 13 | x0.317 | x0.985 |
| gravel_road | 2 1 0 1 1 1 1 2 1 0 1 1 1 1 | 1 1 0 0 0 0 1 1 1 0 1 1 1 1 | x0.0 | x0.818 |
| service_bay | 19 11 24 24 23 23 21 20 11 24 23 23 23 21 | 19 11 24 16 15 16 20 20 11 25 23 23 22 21 | x0.671 | x0.995 |

Biggest single-day move: commuter_ebike Tue 06-16: 14 to 4 units (-71%)

### demo_fleet_quantified at effort `low`: FAIL (size)

- What it tests: note with a rough size (50-60% lift)
- Branch: B02_TRAILHEAD
- Note: "Factory gravel demo fleet arrives next Saturday, June 20, for our 2-day spring ride event (Saturday and Sunday). Last two demo weekends lifted our gravel sales roughly 50-60%."
- Expected: {"statements": "some", "direction": "up", "window": [7, 8], "targets": ["gravel_road"], "ratio": [1.25, 2.0]}
- Attempts 1, retries 0, 9.9 s, thinking tokens 571, output tokens 750, sampling {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0}
- Statements written 1, kept 1, dropped 0; fell back to unsteered: False; reader errors: none
- Unplaced events reported by the model: none
- Translated statements (exactly as kept):
  - `level_shift` on `gravel_road`, steps [[7, 8]]: a temporary positive level shift, occurring at 7 steps into the forecast window, returning to the previous baseline 9 steps into the forecast window, with a height about 56% of its recent level.

| Category | Unsteered median, 14 days | Steered median, 14 days | In the expected window | Outside it |
|---|---|---|---|---|
| commuter_ebike | 7 5 3 3 3 4 5 6 4 3 3 3 4 5 | 6 5 3 3 3 4 5 6 5 3 3 3 4 5 | x1.1 | x0.979 |
| gravel_road | 5 4 2 1 1 2 3 5 4 1 1 1 2 4 | 5 4 2 1 1 2 3 6 5 1 1 1 2 4 | x1.222 | x1.0 |
| service_bay | 17 17 10 10 9 12 16 17 17 10 10 9 12 17 | 18 17 10 10 9 12 16 17 17 10 10 9 13 16 | x1.0 | x1.007 |

Biggest single-day move: gravel_road Sat 06-20: 5 to 6 units (+20%)

### routine_no_event at effort `low`: PASS

- What it tests: harmless routine note
- Branch: B03_SUBURBIA
- Note: "Swept the showroom and reset the kids' helmet rack. Normal week ahead."
- Expected: {"statements": "none"}
- Attempts 1, retries 0, 3.7 s, thinking tokens 104, output tokens 190, sampling {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0}
- Statements written 0, kept 0, dropped 0; fell back to unsteered: True; reader errors: none
- Unplaced events reported by the model: ["Swept the showroom and reset the kids' helmet rack: housekeeping, no change to any series' values", 'Normal week ahead: states the absence of any event, nothing to state']

### hedged_maybe at effort `low`: PASS

- What it tests: hedged guess (Amazon's prompt says to drop these)
- Branch: B04_COASTAL
- Note: "Might be a bit quieter next week if the wind keeps up, hard to say."
- Expected: {"statements": "none"}
- Attempts 1, retries 0, 3.4 s, thinking tokens 60, output tokens 169, sampling {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0}
- Statements written 0, kept 0, dropped 0; fell back to unsteered: True; reader errors: none
- Unplaced events reported by the model: ['"Might be a bit quieter next week if the wind keeps up, hard to say" (manager_note): hedged wording ("might", "if", "hard to say") about a possible quiet week, and no date, no size and no wind covariate to place it; left unplaced.']

### supply_constraint at effort `low`: PASS

- What it tests: hard supply limit (the whiteboard text)
- Branch: B02_TRAILHEAD
- Note: "Shop whiteboard: Shimano brake shipment delayed 5 days - 0 gravel builds available until Monday."
- Expected: {"statements": "some", "direction": "down", "window": [0, 1], "targets": ["gravel_road"]}
- Attempts 1, retries 0, 13.3 s, thinking tokens 844, output tokens 1086, sampling {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0}
- Statements written 1, kept 1, dropped 0; fell back to unsteered: False; reader errors: none
- Unplaced events reported by the model: ['The 5-day length of the Shimano brake shipment delay is part of the same event (no gravel builds until Monday); only the Monday resumption date is placed, so the 5-day duration itself could not be stated separately.']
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
- Attempts 1, retries 0, 3.6 s, thinking tokens 79, output tokens 178, sampling {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0}
- Statements written 0, kept 0, dropped 0; fell back to unsteered: True; reader errors: none
- Unplaced events reported by the model: ["Downtown Flagship street fair closes that store's main parking lot next Tuesday through Thursday with foot traffic dropping until Friday: the note is about a different branch and the source text says a note about a different branch says nothing about this shop, so no column is moved."]

### same_note_other_branch at effort `low`: PASS

- What it tests: CAUSALITY: the unnamed street-fair note given to Coastal as if its own manager wrote it. The bend should follow the text
- Branch: B04_COASTAL
- Note: "Street fair closes our main parking lot next Tuesday through Thursday; expect foot traffic to drop sharply until Friday."
- Expected: {"statements": "some", "direction": "down", "window": [3, 4, 5], "targets": ["commuter_ebike", "service_bay", "gravel_road"]}
- Attempts 1, retries 0, 13.4 s, thinking tokens 679, output tokens 1152, sampling {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0}
- Statements written 3, kept 3, dropped 0; fell back to unsteered: False; reader errors: none
- Unplaced events reported by the model: none
- Translated statements (exactly as kept):
  - `level_shift` on `commuter_ebike`, steps [[3, 5]]: a temporary negative level shift, occurring at 3 steps into the forecast window, returning to the previous baseline 6 steps into the forecast window, with a height about 0.27 of the context range.
  - `level_shift` on `gravel_road`, steps [[3, 5]]: a temporary negative level shift, occurring at 3 steps into the forecast window, returning to the previous baseline 6 steps into the forecast window, with a height about 0.18 of the context range.
  - `level_shift` on `service_bay`, steps [[3, 5]]: a temporary negative level shift, occurring at 3 steps into the forecast window, returning to the previous baseline 6 steps into the forecast window, with a height about 0.49 of the context range.

| Category | Unsteered median, 14 days | Steered median, 14 days | In the expected window | Outside it |
|---|---|---|---|---|
| commuter_ebike | 18 15 6 6 6 9 12 18 15 7 6 7 9 12 | 16 13 6 2 2 4 11 17 12 6 6 6 8 12 | x0.381 | x0.904 |
| gravel_road | 1 1 0 0 0 0 1 1 1 0 0 0 0 1 | 1 1 0 0 0 0 0 1 1 0 0 0 0 0 | xNone | x0.667 |
| service_bay | 12 11 8 7 7 9 10 12 12 8 7 7 9 10 | 11 10 8 0 0 2 10 11 10 8 7 7 9 10 | x0.087 | x0.953 |

Biggest single-day move: commuter_ebike Thu 06-18: 9 to 4 units (-56%)

### street_fair_vague at effort `off`: FAIL (direction, localised)

- What it tests: qualitative note, no numbers
- Branch: B01_DOWNTOWN
- Note: "Street fair closes our main parking lot next Tuesday through Thursday; expect foot traffic to drop sharply until Friday."
- Expected: {"statements": "some", "direction": "down", "window": [3, 4, 5], "targets": ["commuter_ebike", "service_bay", "gravel_road"]}
- Attempts 1, retries 0, 28.3 s, thinking tokens 0, output tokens 1823, sampling {"temperature": 0.7, "top_p": 0.8, "top_k": 20, "min_p": 0.0, "presence_penalty": 1.5}
- Statements written 3, kept 3, dropped 0; fell back to unsteered: False; reader errors: none
- Unplaced events reported by the model: none
- Translated statements (exactly as kept):
  - `level_shift` on `commuter_ebike`, steps [[10, 12]]: a temporary negative level shift, occurring at 10 steps into the forecast window, returning to the previous baseline 13 steps into the forecast window, with a height about 0.30 of the context range.
  - `level_shift` on `gravel_road`, steps [[10, 12]]: a temporary negative level shift, occurring at 10 steps into the forecast window, returning to the previous baseline 13 steps into the forecast window, with a height about 0.40 of the context range.
  - `level_shift` on `service_bay`, steps [[10, 12]]: a temporary negative level shift, occurring at 10 steps into the forecast window, returning to the previous baseline 13 steps into the forecast window, with a height about 0.30 of the context range.

| Category | Unsteered median, 14 days | Steered median, 14 days | In the expected window | Outside it |
|---|---|---|---|---|
| commuter_ebike | 16 8 12 14 14 13 11 15 5 12 14 14 15 15 | 15 8 10 13 13 14 13 16 7 11 5 5 6 13 | x0.976 | x0.796 |
| gravel_road | 2 1 0 1 1 1 1 2 1 0 1 1 1 1 | 1 1 0 1 1 1 1 1 1 0 0 0 0 1 | x1.0 | x0.545 |
| service_bay | 19 11 24 24 23 23 21 20 11 24 23 23 23 21 | 19 11 25 23 23 22 21 20 11 25 15 16 15 21 | x0.971 | x0.905 |

Biggest single-day move: commuter_ebike Tue 06-23: 14 to 5 units (-64%)

### demo_fleet_quantified at effort `off`: FAIL (size)

- What it tests: note with a rough size (50-60% lift)
- Branch: B02_TRAILHEAD
- Note: "Factory gravel demo fleet arrives next Saturday, June 20, for our 2-day spring ride event (Saturday and Sunday). Last two demo weekends lifted our gravel sales roughly 50-60%."
- Expected: {"statements": "some", "direction": "up", "window": [7, 8], "targets": ["gravel_road"], "ratio": [1.25, 2.0]}
- Attempts 1, retries 0, 13.1 s, thinking tokens 0, output tokens 975, sampling {"temperature": 0.7, "top_p": 0.8, "top_k": 20, "min_p": 0.0, "presence_penalty": 1.5}
- Statements written 1, kept 1, dropped 0; fell back to unsteered: False; reader errors: none
- Unplaced events reported by the model: none
- Translated statements (exactly as kept):
  - `level_shift` on `gravel_road`, steps [[7, 8]]: a temporary positive level shift, occurring at 7 steps into the forecast window, returning to the previous baseline 9 steps into the forecast window, with a height about 55% of its recent level.

| Category | Unsteered median, 14 days | Steered median, 14 days | In the expected window | Outside it |
|---|---|---|---|---|
| commuter_ebike | 7 5 3 3 3 4 5 6 4 3 3 3 4 5 | 6 5 3 3 3 4 5 6 5 3 3 3 4 5 | x1.1 | x0.979 |
| gravel_road | 5 4 2 1 1 2 3 5 4 1 1 1 2 4 | 5 4 2 1 1 2 3 6 5 1 1 1 2 4 | x1.222 | x1.0 |
| service_bay | 17 17 10 10 9 12 16 17 17 10 10 9 12 17 | 18 17 10 10 9 12 16 17 17 10 10 9 13 16 | x1.0 | x1.007 |

Biggest single-day move: gravel_road Sat 06-20: 5 to 6 units (+20%)

### routine_no_event at effort `off`: PASS

- What it tests: harmless routine note
- Branch: B03_SUBURBIA
- Note: "Swept the showroom and reset the kids' helmet rack. Normal week ahead."
- Expected: {"statements": "none"}
- Attempts 1, retries 0, 4.2 s, thinking tokens 0, output tokens 261, sampling {"temperature": 0.7, "top_p": 0.8, "top_k": 20, "min_p": 0.0, "presence_penalty": 1.5}
- Statements written 0, kept 0, dropped 0; fell back to unsteered: True; reader errors: none
- Unplaced events reported by the model: ["manager_note mentions routine showroom cleaning and helmet rack reset with 'normal week ahead' - no events to place, text explicitly states nothing unusual expected"]

### hedged_maybe at effort `off`: PASS

- What it tests: hedged guess (Amazon's prompt says to drop these)
- Branch: B04_COASTAL
- Note: "Might be a bit quieter next week if the wind keeps up, hard to say."
- Expected: {"statements": "none"}
- Attempts 1, retries 0, 6.8 s, thinking tokens 0, output tokens 475, sampling {"temperature": 0.7, "top_p": 0.8, "top_k": 20, "min_p": 0.0, "presence_penalty": 1.5}
- Statements written 0, kept 0, dropped 0; fell back to unsteered: True; reader errors: none
- Unplaced events reported by the model: ["Manager's remark about possibly being quieter next week if wind keeps up: hedged wording (might, if, hard to say) leaves open whether it happens; no assertable event."]

### supply_constraint at effort `off`: PASS

- What it tests: hard supply limit (the whiteboard text)
- Branch: B02_TRAILHEAD
- Note: "Shop whiteboard: Shimano brake shipment delayed 5 days - 0 gravel builds available until Monday."
- Expected: {"statements": "some", "direction": "down", "window": [0, 1], "targets": ["gravel_road"]}
- Attempts 1, retries 0, 26.5 s, thinking tokens 0, output tokens 2143, sampling {"temperature": 0.7, "top_p": 0.8, "top_k": 20, "min_p": 0.0, "presence_penalty": 1.5}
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

### swapped_branch_control at effort `off`: PASS

- What it tests: CONTROL: a note that is plainly about Downtown, attached to the Coastal branch. Right answer: no statements, no bend
- Branch: B04_COASTAL
- Note: "From the Downtown Flagship manager: street fair closes the Downtown store's main parking lot next Tuesday through Thursday; expect Downtown foot traffic to drop sharply until Friday."
- Expected: {"statements": "none", "control": true}
- Attempts 1, retries 0, 5.9 s, thinking tokens 0, output tokens 390, sampling {"temperature": 0.7, "top_p": 0.8, "top_k": 20, "min_p": 0.0, "presence_penalty": 1.5}
- Statements written 0, kept 0, dropped 0; fell back to unsteered: True; reader errors: none
- Unplaced events reported by the model: ["The manager note about the street fair closing the Downtown store's parking lot is explicitly about a different branch (Downtown Flagship), not the Harbor & Path branch (B04_COASTAL) that these columns measure. The series description confirms 'A note about a different branch says nothing about this shop.'"]

### same_note_other_branch at effort `off`: PASS

- What it tests: CAUSALITY: the unnamed street-fair note given to Coastal as if its own manager wrote it. The bend should follow the text
- Branch: B04_COASTAL
- Note: "Street fair closes our main parking lot next Tuesday through Thursday; expect foot traffic to drop sharply until Friday."
- Expected: {"statements": "some", "direction": "down", "window": [3, 4, 5], "targets": ["commuter_ebike", "service_bay", "gravel_road"]}
- Attempts 1, retries 0, 12.1 s, thinking tokens 0, output tokens 960, sampling {"temperature": 0.7, "top_p": 0.8, "top_k": 20, "min_p": 0.0, "presence_penalty": 1.5}
- Statements written 3, kept 3, dropped 0; fell back to unsteered: False; reader errors: none
- Unplaced events reported by the model: none
- Translated statements (exactly as kept):
  - `level_shift` on `commuter_ebike`, steps [[3, 5]]: a temporary negative level shift, occurring at 3 steps into the forecast window, returning to the previous baseline 6 steps into the forecast window, with a height about 0.30 of the context range.
  - `level_shift` on `gravel_road`, steps [[3, 5]]: a temporary negative level shift, occurring at 3 steps into the forecast window, returning to the previous baseline 6 steps into the forecast window, with a height about 0.30 of the context range.
  - `level_shift` on `service_bay`, steps [[3, 5]]: a temporary negative level shift, occurring at 3 steps into the forecast window, returning to the previous baseline 6 steps into the forecast window, with a height about 0.30 of the context range.

| Category | Unsteered median, 14 days | Steered median, 14 days | In the expected window | Outside it |
|---|---|---|---|---|
| commuter_ebike | 18 15 6 6 6 9 12 18 15 7 6 7 9 12 | 16 13 6 1 1 3 11 17 13 6 6 6 8 11 | x0.238 | x0.904 |
| gravel_road | 1 1 0 0 0 0 1 1 1 0 0 0 0 1 | 1 1 0 0 0 0 1 1 1 0 0 0 0 1 | xNone | x1.0 |
| service_bay | 12 11 8 7 7 9 10 12 12 8 7 7 9 10 | 11 10 8 4 3 5 10 11 10 8 7 7 9 10 | x0.522 | x0.953 |

Biggest single-day move: commuter_ebike Thu 06-18: 9 to 3 units (-67%)
