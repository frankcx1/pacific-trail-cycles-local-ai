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
