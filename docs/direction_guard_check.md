# Direction check: does Python catch a translation that points the wrong way?

Run 2026-12-05T19:55:54, 273.5 s, real Qwen4 and Chronos-3. Raw data: `docs/direction_guard_check.json`. Script: `tests/direction_guard_check.py`. Code: `backend/direction_guard.py`, used in `backend/orchestrator.py` (translate stage).

**Result: all four parts pass.**

| Case | What the test did | What the pipeline did | Pass |
|---|---|---|---|
| Sentence reader | read the direction of all 21 sentence forms recorded so far | misread 0 | yes |
| A | flipped the first Downtown translation to "positive" | direction retries 1; accepted 3 statements, direction down; Downtown 14-day change {'commuter_ebike': -12.0, 'gravel_road': -46.2, 'service_bay': -11.9} | yes |
| B | flipped every Downtown translation | rejected 1 note; accepted 0 statements; Downtown steered: False; recorded: ['direction check: note says down, first translation said up; both translations contradicted the note; this note steers nothing today'] | yes |
| C | nothing (control) | direction retries 0, rejections 0; accepted direction down; Downtown 14-day change {'commuter_ebike': -12.6, 'gravel_road': -46.2, 'service_bay': -11.9} | yes |

The rule: for a manager note whose parsed direction is up or down, a translation whose directional statements all point the other way is rejected and Qwen4 is asked once more; if the second answer contradicts too, that note steers nothing that day and the reason is recorded with the note. Mixed-direction translations are accepted. Whiteboard notes are not checked (the photo step's direction is not used as a gate).

What it does not do: it checks direction only. A translation that points the right way but is too deep, too shallow, or leaves a series out still gets through (seen today: the service bay left out, or understated, in 2 of 10 runs).
