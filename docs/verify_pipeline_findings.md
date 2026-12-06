## Verdict

The pipeline passes end to end: **23 of 23 checks in run 12**, the final code (also 23 of 23 in run 10, and 22 of
23 in run 11, where the one failure was a false alarm in my own verifier, since fixed), four simulated days on a fresh copy of the seeded
database, with everything real (Qwen4 on GPU 1, Chronos-3 on GPU 0, no cloud call). Runs 7, 8 and 9 passed too
(16 of 16, 16 of 16, 20 of 20; the check list grew as refinements were added).

It took twelve runs to get here. Runs 1 to 6 each exposed a real flaw, including two where the score looked fine and the
result was not (runs 1 and 5). The table is the engineering story; the raw output of every run is kept beside this
file (`verify_pipeline_run1_raw.json` to `_run9_raw.json`, and `verify_pipeline_run7/8/9/10.md`).

| Run | Score | What it exposed | What changed |
|---|---|---|---|
| 1 | 12 of 12 | Passed, but a genuine washout slump was quarantined as a "typo"; "road reopens tomorrow" became an open-ended forecast event; Chronos-3 refuses aggregation with text | Typo guard applies to hand-typed figures only; notes expire; reorder and peak cards always use the numbers-only forecast |
| 2 | 14 of 15 | Parser (thinking off) missed the demo-fleet event; re-reading "next Tuesday" a day later cost one translation 223 s | Dates are pinned when a note arrives and handed to the translator on later days |
| 3 | 12 of 15 | Parser (thinking on) once said a hand-typed closeout had no figures | Two-read rule: Python checks each read for contradictions and asks for a second read only then (`parse_reliability_check.md`) |
| 4 | 13 of 15 | Two translations over-thought until they ran out of output (108 s, 178 s) | 2,000-token cap on thinking per call (`translator_bench_qwen4_low_budget2000.md`) |
| 5 | 15 of 15 | Passed, but hollow: two notes for one shop in one prompt turned "0 gravel builds" into a mild dip | One note, one translation; statements merged per shop; the check now tests the constraint itself |
| 6 | 15 of 16 | Photo read correctly but translated weakly, because the limit was dated from a day the forecast does not cover | Whiteboard limits are dated from the first forecast day (`translator_bench_qwen4_whiteboard_forms.md`) |
| 7 | 16 of 16 | Nothing new | - |
| 8 | 16 of 16 | Nothing new (repeat of run 7 to see that it holds) | - |
| 9 | 20 of 20 | First run with the three refinements requested after review: ops-brief counts, carrying unchanged notes forward by arithmetic, announced events coming true in the simulator | - |
| 10 | 23 of 23 | Adds a fourth day so an announced event is seen playing out | - |
| 11 | 22 of 23 | First run after the ops brief was redesigned (Python writes the counts line and the alerts; Qwen4 the commentary and actions). The one failure was my verifier, not the brief: it read "an expected demand of 41 the reorder cannot wait" as a claim of 41 reorders | Count patterns now require the number to sit directly on the counted noun. Re-judged offline from the saved briefs: all four days clean (`verify_pipeline_run11_rejudged_briefs.json`) |
| 12 | 23 of 23 | Run after the last fix from the live UI pass: in one recording Qwen4 read the whiteboard correctly but judged it "not a constraint", so nothing reached the forecast | The photo step's yes/no judgment is no longer a gate: any board with writing becomes a note and the translator decides what it means. Check 5 now tests the transcription itself |

## What a day costs, with everything real (run 10)

| Day | Notes translated by Qwen4 | Notes carried forward | Parse | Translate | Chronos-3 | Ops brief | Total |
|---|---|---|---|---|---|---|---|
| 1. Chaos (no event notes) | 0 | 0 | 22.8 s | 0.0 s | 2.6 s | 9.4 s | 36 s |
| 2. Steering (street fair + demo fleet arrive) | 2 | 0 | 16.4 s | 32.9 s | 2.9 s | 8.8 s | 63 s |
| 3. Whiteboard (photo arrives; two notes carried) | 1 | 2 | 20.1 s | 8.0 s | 3.4 s | 8.7 s | 42 s |
| 4. Ordinary day (three notes carried) | 0 | 3 | 16.3 s | 0.1 s | 3.0 s | 11.8 s | 33 s |

Qwen4 is the wait at every step: about 4 to 5 seconds per message parsed, 8 to 30 seconds per note translated, about
10 seconds for the brief. All of Chronos-3's work in a day takes about 3 seconds. Before notes were carried forward,
day 3 spent 51 seconds translating three notes; it now spends 8 seconds on the one new note.

## The three refinements, verified live

- **Ops-brief counts.** Python now passes explicit counts (reorder flags, shops over and under capacity, missing
  reports, quarantined entries, alerts) and the brief must use them as digits. A verifier compares every stated
  count with the computed one, flags any number written as a word, and asks for one redraft if anything is off.
  Runs 9 and 10: no count problems on any of 7 days, first draft every time.
- **Unchanged notes are carried forward by arithmetic.** A note's first translation is kept; on each later day its
  positions are moved one step closer, in the `episodes` field and inside the sentence together, with no LLM call.
  An offline check against recorded runs reproduced, word for word, what Qwen4 wrote when asked afresh the next day.
  The stated size no longer changes from day to day (check 7b). On day 4 no translation call was needed at all.
- **Announced events come true and are judged fairly.** The simulator now applies an announced event to the sales of
  the days it names. A day is judged against yesterday's steered forecast where a note was steering that shop. On
  16 June (run 10) Downtown's service bay closed 15 work orders: the steered forecast expected 16, the numbers-only
  forecast would have raised a low alert (its 5% floor was 17). No alert was raised. Trailhead sold no gravel builds,
  as the whiteboard said, also without an alert.

## What is settled, and what is not

- Settled settings: parse with thinking off plus the two-read rule; photo reading at `low`; translation at `low` with
  a 2,000-token thinking cap, one note per call; ops brief with thinking off.
- The street-fair bend is dependable in placement (Tuesday to Thursday in every run) and variable in depth (Downtown
  e-bikes went from 13 or 14 a day to anywhere between 1 and 8 across runs).
- The demo-fleet lift on Trailhead gravel is reported below as an observation, not a pass: it was detected, dated and
  translated every time, and the forecast did not rise by even one unit in runs 4 to 10.
- One limit of carrying a note forward: if a sentence ever states a position in a form the shift does not
  recognise, that note is translated afresh instead. This has not happened in any run so far.
