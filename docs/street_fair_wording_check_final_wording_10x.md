# Street-fair note: which wording does the pipeline handle steadily?

Run 2026-12-05T19:47:12, 10 repeats per wording, 665.7 s. Raw data: `docs/street_fair_wording_check.json`. Script: `tests/street_fair_wording_check.py` (method and caveat in its header).

What the simulator sells at Downtown on the three fair days (fixed by the seed; the fair halves sales): 06-16: 12 e-bikes, 0 gravel, 15 work orders; 06-17: 8 e-bikes, 0 gravel, 6 work orders; 06-18: 7 e-bikes, 0 gravel, 10 work orders.

A trial is **clean** when the translation covers exactly Tuesday to Thursday and none of the nine day-by-series actuals would raise an alert against the steered forecast (2 or more units outside the 5-95% band).

| Wording | Clean | Exactly Tue-Thu | Depths given to e-bikes (share of range) | Steered e-bike median, Tue / Wed / Thu | Would alert |
|---|---|---|---|---|---|
| half of usual, in words | 7 of 10 | 10 of 10 | 37, 37, 37, 37, 37, 37, 37, 37, 37, 37 | 7/8/8; 7/7/8; 8/8/9; 7/7/8; 7/7/8; 7/7/8; 7/7/8; 16/16/16; 7/7/8; 7/7/8 | 06-17 service_bay 6 below band 15-29, 06-18 service_bay 10 below band 15-29 // none // 06-17 service_bay 6 below band 12-27, 06-18 service_bay 10 below band 12-26 // none // none // none // none // 06-17 service_bay 6 below band 15-36, 06-18 service_bay 10 below band 15-35 // none // none |

## The wordings

- **half of usual, in words**: "Street fair closes our main parking lot next Tuesday through Thursday. On past street-fair days we did about half our usual business. Back to normal on Friday."
