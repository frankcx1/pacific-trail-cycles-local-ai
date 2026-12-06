# Street-fair note: which wording does the pipeline handle steadily?

Run 2026-12-05T19:12:27, 4 repeats per wording, 1368.7 s. Raw data: `docs/street_fair_wording_check.json`. Script: `tests/street_fair_wording_check.py` (method and caveat in its header).

What the simulator sells at Downtown on the three fair days (fixed by the seed; the fair halves sales): 06-16: 12 e-bikes, 0 gravel, 15 work orders; 06-17: 8 e-bikes, 0 gravel, 6 work orders; 06-18: 7 e-bikes, 0 gravel, 10 work orders.

A trial is **clean** when the translation covers exactly Tuesday to Thursday and none of the nine day-by-series actuals would raise an alert against the steered forecast (2 or more units outside the 5-95% band).

| Wording | Clean | Exactly Tue-Thu | Depths given to e-bikes (share of range) | Steered e-bike median, Tue / Wed / Thu | Would alert |
|---|---|---|---|---|---|
| vague (original) | 1 of 4 | 4 of 4 | 0.36, 0.25, 0.46, 0.36 | 3/3/4; 6/6/6; 0/0/0; 2/2/3 | 06-16 commuter_ebike 12 above band 0-10 // none // 06-16 commuter_ebike 12 above band 0-7 // 06-16 commuter_ebike 12 above band 0-10, 06-16 service_bay 15 above band 0-12 |
| percent, until Friday (run 15) | 2 of 4 | 3 of 4 | 0.14, 33, 33, 45 | 9/9/10; 8/8/9; 8/8/9; 7/7/8 | 06-17 service_bay 6 below band 11-26 // none // none // 06-17 service_bay 6 below band 15-29, 06-18 service_bay 10 below band 15-29 |
| percent, three days | 0 of 4 | 4 of 4 | 33, 33, 33, 33 | 8/9/9; 8/9/9; 8/9/9; 8/9/9 | 06-17 service_bay 6 below band 15-29, 06-18 service_bay 10 below band 15-29 // 06-17 service_bay 6 below band 15-29, 06-18 service_bay 10 below band 15-29 // 06-17 service_bay 6 below band 15-29, 06-18 service_bay 10 below band 15-29 // 06-17 service_bay 6 below band 15-29, 06-18 service_bay 10 below band 15-29 |
| units a day | 3 of 4 | 4 of 4 | 50, 50, 27, 50 | 5/6/6; 5/6/6; 9/9/9; 5/6/6 | none // none // 06-17 service_bay 6 below band 10-26 // none |
| half of usual, in words | 4 of 4 | 4 of 4 | 37, 52, 37, 37 | 7/7/8; 5/5/6; 7/7/8; 7/7/8 | none // none // none // none |

## The wordings

- **vague (original)**: "Street fair closes our main parking lot next Tuesday through Thursday; expect foot traffic to drop sharply until Friday."
- **percent, until Friday (run 15)**: "Street fair closes our main parking lot next Tuesday through Thursday; past street fairs cut foot traffic roughly 40 to 50% until Friday."
- **percent, three days**: "Street fair closes our main parking lot next Tuesday through Thursday. Past street fairs cut our sales by roughly 40 to 50% on those three days. Back to normal on Friday."
- **units a day**: "Street fair closes our main parking lot next Tuesday through Thursday. On past street-fair days we sold about half our usual: roughly 6 or 7 commuter e-bikes and about 12 service work orders a day. Back to normal on Friday."
- **half of usual, in words**: "Street fair closes our main parking lot next Tuesday through Thursday. On past street-fair days we did about half our usual business. Back to normal on Friday."
