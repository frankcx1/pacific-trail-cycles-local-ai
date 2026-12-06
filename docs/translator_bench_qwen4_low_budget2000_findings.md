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
