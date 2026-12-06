# End-to-end verification: three simulated days through the real pipeline

Run 2026-12-05T09:18:03. 14 of 15 checks passed. Wall time 354.9 s. Cloud calls: 0 (endpoints called: http://127.0.0.1:8082, http://127.0.0.1:8081/v1).

Models: official Qwen4-35B-A3B (Q4_K_M) on GPU 1 through llama.cpp, with its image projector; Chronos-3 large on GPU 0. Reasoning effort: parse off, whiteboard off, translate low, brief off.

## Checks

| Check | Result | Evidence |
|---|---|---|
| 1 typo quarantined | PASS | Qwen4 read 42 e-bikes from the message; stored value None status QUARANTINED |
| 1b rest of that message kept | PASS | 2 other Eastside categories stored as VALID |
| 1c missing report flagged | PASS | Harbor & Path sent no numbers |
| 2 washout caught by Chronos-3 | PASS | commuter_ebike actual 1 vs expected p05 3 (median 7); service_bay actual 5 vs expected p05 12 (median 17) |
| 2a washout numbers stored as real, not quarantined | PASS | commuter_ebike 1.0 VALID; gravel_road 1.0 VALID; service_bay 5.0 VALID |
| 2c the 'road reopens tomorrow' remark is not treated as a forecast event | PASS | notes sent to the translator on the chaos day: [] |
| 2b no false alarms elsewhere | PASS | 0 other flags: [] |
| 6 brief written, numbers verified | PASS | headline: Eastside Family commuter-ebike entry quarantined; Harbor & Path report missing; three shops need reorders / unverified numbers: [] |
| 3 street-fair note bends Downtown Tue-Thu down | PASS | days lowered: [('2026-06-16', 13.0, 5.0), ('2026-06-17', 14.0, 5.0), ('2026-06-18', 13.0, 6.0)]; 14-day delta -15.4% |
| 3b demo-fleet note lifts Trailhead gravel that weekend | FAIL | days raised: [] |
| 3d translation needed no retries and stayed under 60 s per note | PASS | 1 notes, 1 LLM calls, seconds per note [13.9] |
| 3c routine Eastside note produced no event | PASS | notes sent to the translator: ['B01_DOWNTOWN'] |
| 4 sum and max aggregates valid | PASS | 24 rows; Trailhead gravel 14-day total p10/p50/p90 = 28/41/59; Downtown service 7-day peak = 23/27/31 |
| 5 whiteboard photo read | PASS | transcription: 'TRAILHEAD - SUPPLIER BOARD\n\nShimano brake shipment\ndelayed 5 days\n\n0 gravel builds available\nuntil Monday\n\n- call Reyes re: ETA'; categories ['gravel_road']; direction none; days 0 |
| 5b the photo's constraint reached the forecast | PASS | Trailhead gravel days changed: [('2026-06-16', 1.0, 0.0), ('2026-06-17', 1.0, 0.0), ('2026-06-18', 2.0, 0.0), ('2026-06-19', 3.0, 0.0), ('2026-06-20', 5.0, 0.0), ('2026-06-21', 4.0, 0.0)] |

## Time per stage (seconds)

| Day | Preset | Feed | Qwen4 parse | Python guard | Qwen4 translate | Chronos-3 | Qwen4 brief | Total |
|---|---|---|---|---|---|---|---|---|
| 2026-06-13 | chaos | 0.2 | 16.2 | 0.2 | 0.0 | 3.2 | 8.2 | 29.1 |
| 2026-06-14 | steering | 0.1 | 16.8 | 0.2 | 14.0 | 7.5 | 6.4 | 46.2 |
| 2026-06-15 | whiteboard | 0.1 | 18.7 | 0.2 | 247.4 | 2.9 | 7.6 | 278.0 |

Chronos-3 calls inside the forecast stage (ms): chaos: {'baseline': 1690, 'sum14': 350, 'max7': 265, 'backtest': 571}; steering: {'baseline': 709, 'steered': 4377, 'baseline_no_cross_learning': 502, 'sum14': 268, 'max7': 285, 'backtest': 525}; whiteboard: {'baseline': 668, 'steered': 398, 'baseline_no_cross_learning': 517, 'sum14': 266, 'max7': 278, 'backtest': 502}

GPU memory at the end: GPU 0 10747 of 24576 MiB, GPU 1 23092 of 24576 MiB

## Day 2026-06-13 (chaos)

| Branch | Status | Numbers from | What Qwen4 extracted |
|---|---|---|---|
| B01_DOWNTOWN | ACCEPTED | pos_export | units {'commuter_ebike': 17, 'gravel_road': 0, 'service_bay': 14}; event False None to None none; explains today: Steady walk-in traffic, nothing unusual to flag. |
| B02_TRAILHEAD | ACCEPTED | pos_export | units {'commuter_ebike': 1, 'gravel_road': 1, 'service_bay': 5}; event False None to None down; explains today: County closed the canyon access road at 9am after an overnight washout, so almost nobody could get up to the shop. The low numbers are real, not a mistake. |
| B03_SUBURBIA | QUARANTINED_TYPO | message_text | units {'commuter_ebike': 42, 'gravel_road': 3, 'service_bay': 15}; event False None to None none; explains today: No reason given for today's result. |
| B04_COASTAL | MISSING_REPORT | none | units {'commuter_ebike': None, 'gravel_road': None, 'service_bay': None}; event False None to None none; explains today: None |

Out-of-band today: B02_TRAILHEAD commuter_ebike actual 1 vs 5% floor 3 (median 7); B02_TRAILHEAD service_bay actual 5 vs 5% floor 12 (median 17)

Ops brief (numbers not found in the data bundle: none):

> Eastside Family commuter-ebike entry quarantined; Harbor & Path report missing; three shops need reorders

1. Correct the Eastside Family commuter-ebike figure — 42 reported against a same-weekday median of 10 is almost certainly a typo. Pull the receipt tape or POS log and re-enter the true count so inventory and the forecast aren't thrown off. (cites: alerts[0], today.B03_SUBURBIA.commuter_ebike)
2. Chase Harbor & Path for tonight's sales numbers. All three categories are null and the manager says the card-reader batch hasn't settled. Without the report the reorder model is working from stale data. (cites: alerts[1], today.B04_COASTAL.commuter_ebike, today.B04_COASTAL.gravel_road, today.B04_COASTAL.service_bay)
3. Place reorders for Trailhead Outpost commuter-ebike (70 on hand vs. 62 median 14-day demand) and gravel-road (38 on hand vs. 39 median 14-day demand). Both are flagged REORDER NOW. Note the canyon road closure explains today's low sales but doesn't change the inventory gap going forward. (cites: reorder.B02_TRAILHEAD.commuter_ebike, reorder.B02_TRAILHEAD.gravel_road, anomalies[0], anomalies[1])
4. Place reorders for Eastside Family commuter-ebike (85 on hand vs. 102 median 14-day demand) and Harbor & Path commuter-ebike (150 on hand vs. 143 median 14-day demand) plus gravel-road (12 on hand vs. 10 median 14-day demand). All four are flagged REORDER NOW. Confirm Harbor & Path's numbers arrive tonight before finalizing. (cites: reorder.B03_SUBURBIA.commuter_ebike, reorder.B04_COASTAL.commuter_ebike, reorder.B04_COASTAL.gravel_road)

## Day 2026-06-14 (steering)

| Branch | Status | Numbers from | What Qwen4 extracted |
|---|---|---|---|
| B01_DOWNTOWN | EVENT_DETECTED | pos_export | units {'commuter_ebike': 8, 'gravel_road': 2, 'service_bay': 10}; event True 2026-06-16 to 2026-06-18 down; explains today: None |
| B02_TRAILHEAD | ACCEPTED | pos_export | units {'commuter_ebike': 3, 'gravel_road': 7, 'service_bay': 16}; event False None to None up; explains today: None |
| B03_SUBURBIA | ACCEPTED | message_text | units {'commuter_ebike': 7, 'gravel_road': 2, 'service_bay': 7}; event False None to None none; explains today: No explanation given; manager states "Normal week ahead." |
| B04_COASTAL | ACCEPTED | pos_export | units {'commuter_ebike': 18, 'gravel_road': 2, 'service_bay': 13}; event False None to None none; explains today: None |

Statements for B01_DOWNTOWN (1 attempt(s), 13.9 s, cached False):
- `level_shift` on `commuter_ebike`, steps [[1, 3]]: a temporary negative level shift, occurring at 1 step into the forecast window, returning to the previous baseline 4 steps into the forecast window, with a height about 0.29 of the context range.
- `level_shift` on `gravel_road`, steps [[1, 3]]: a temporary negative level shift, occurring at 1 step into the forecast window, returning to the previous baseline 4 steps into the forecast window, with a height about 0.20 of the context range.
- `level_shift` on `service_bay`, steps [[1, 3]]: a temporary negative level shift, occurring at 1 step into the forecast window, returning to the previous baseline 4 steps into the forecast window, with a height about 0.38 of the context range.

| Branch | Category | Days moved (unsteered to steered median) | 14-day change |
|---|---|---|---|
| B01_DOWNTOWN | commuter_ebike | 06-15: 11 to 10, 06-16: 13 to 5, 06-17: 14 to 5, 06-18: 13 to 6, 06-20: 16 to 15, 06-21: 6 to 7, 06-24: 14 to 13, 06-25: 14 to 13 | -15.4% |
| B01_DOWNTOWN | gravel_road | 06-16: 1 to 0, 06-17: 1 to 0, 06-18: 1 to 0, 06-23: 1 to 0, 06-27: 2 to 1 | -38.5% |
| B01_DOWNTOWN | service_bay | 06-15: 24 to 23, 06-16: 23 to 13, 06-17: 23 to 12, 06-18: 22 to 13, 06-19: 21 to 19, 06-22: 24 to 23, 06-23: 23 to 22, 06-24: 23 to 22, 06-25: 22 to 21, 06-26: 21 to 20 | -13.3% |

Ops brief (numbers not found in the data bundle: none):

> Four REORDER NOW flags across three shops; Downtown and Trailhead both running over mechanic capacity.

1. Place reorders for commuter e-bikes at Trailhead Outpost (70 on hand against a 14-day p50 demand of 59.0), Eastside Family (85 on hand, p50 100.0), and Harbor & Path (150 on hand, p50 149.0). (cites: reorder.B02_TRAILHEAD.commuter_ebike, reorder.B03_SUBURBIA.commuter_ebike, reorder.B04_COASTAL.commuter_ebike)
2. Place reorders for gravel road bikes at Trailhead Outpost (38 on hand, p50 41.0) and Harbor & Path (12 on hand, p50 10.0). (cites: reorder.B02_TRAILHEAD.gravel_road, reorder.B04_COASTAL.gravel_road)
3. Add a mechanic shift at Downtown Flagship — peak-day work orders hit a p50 of 27.0 and a p90 of 31.0, but capacity is only 26. (cites: staffing.B01_DOWNTOWN)
4. Add a mechanic shift at Trailhead Outpost — peak-day p50 is 19.0 and p90 is 23.0, but capacity is only 18. (cites: staffing.B02_TRAILHEAD)

## Day 2026-06-15 (whiteboard)

| Branch | Status | Numbers from | What Qwen4 extracted |
|---|---|---|---|
| B01_DOWNTOWN | ACCEPTED | pos_export | units {'commuter_ebike': 11, 'gravel_road': 3, 'service_bay': 26}; event False None to None none; explains today: Steady walk-in traffic, nothing unusual to flag. |
| B02_TRAILHEAD | EVENT_DETECTED | pos_export | units {'commuter_ebike': 1, 'gravel_road': 2, 'service_bay': 14}; event False None to None none; explains today: None |
| B02_TRAILHEAD | (photo) | whiteboard | {"transcription": "TRAILHEAD - SUPPLIER BOARD /  / Shimano brake shipment / delayed 5 days /  / 0 gravel builds available / until Monday /  / - call Reyes re: ETA", "constraint_detected": true, "constraint_summary": "This whiteboard states a supply constraint. A delayed Shimano brake shipment has resulted in zero gravel builds being available until Monday.", "affected_categories": ["gravel_road"], "expected_direction": "none", "duration_days": 0, "ends_on_weekday": null} |
| B03_SUBURBIA | ACCEPTED | message_text | units {'commuter_ebike': 9, 'gravel_road': 0, 'service_bay': 16}; event False None to None none; explains today: None |
| B04_COASTAL | ACCEPTED | pos_export | units {'commuter_ebike': 2, 'gravel_road': 0, 'service_bay': 10}; event False None to None none; explains today: None |

Statements for B01_DOWNTOWN (2 attempt(s), 223.4 s, cached False):
- `level_shift` on `commuter_ebike`, steps [[0, 2]]: a temporary negative level shift, occurring at 0 steps into the forecast window, returning to the previous baseline 3 steps into the forecast window, with a height about 0.25 of the context range.
- `level_shift` on `gravel_road`, steps [[0, 2]]: a temporary negative level shift, occurring at 0 steps into the forecast window, returning to the previous baseline 3 steps into the forecast window, with a height about 0.20 of the context range.
- `level_shift` on `service_bay`, steps [[0, 2]]: a temporary negative level shift, occurring at 0 steps into the forecast window, returning to the previous baseline 3 steps into the forecast window, with a height about 0.38 of the context range.

Statements for B02_TRAILHEAD (1 attempt(s), 23.7 s, cached False):
- `level_shift` on `gravel_road`, steps [[0, 5]]: a temporary negative level shift, occurring at 0 steps into the forecast window, returning to the previous baseline 6 steps into the forecast window, with values at exactly 0 while it lasts.

| Branch | Category | Days moved (unsteered to steered median) | 14-day change |
|---|---|---|---|
| B01_DOWNTOWN | commuter_ebike | 06-16: 13 to 8, 06-17: 13 to 8, 06-18: 13 to 8, 06-22: 11 to 10, 06-25: 14 to 13, 06-26: 14 to 13, 06-27: 15 to 16 | -9.9% |
| B01_DOWNTOWN | gravel_road | 06-16: 1 to 0, 06-17: 1 to 0, 06-18: 1 to 0, 06-27: 2 to 1 | -30.8% |
| B01_DOWNTOWN | service_bay | 06-16: 23 to 15, 06-17: 23 to 14, 06-18: 22 to 15, 06-19: 21 to 20, 06-20: 19 to 20, 06-22: 24 to 25, 06-23: 24 to 23, 06-26: 21 to 20, 06-29: 24 to 25 | -8.4% |
| B02_TRAILHEAD | commuter_ebike | 06-18: 3 to 4, 06-20: 6 to 5, 06-21: 5 to 4, 06-25: 3 to 4, 06-27: 6 to 5 | -1.9% |
| B02_TRAILHEAD | gravel_road | 06-16: 1 to 0, 06-17: 1 to 0, 06-18: 2 to 0, 06-19: 3 to 0, 06-20: 5 to 0, 06-21: 4 to 0, 06-26: 4 to 3, 06-27: 5 to 4, 06-28: 5 to 4, 06-29: 2 to 1 | -54.1% |
| B02_TRAILHEAD | service_bay | 06-16: 10 to 11, 06-18: 12 to 13, 06-23: 10 to 11, 06-24: 9 to 10, 06-25: 12 to 13 | 2.7% |

Ops brief (numbers not found in the data bundle: none):

> Four open reorders, two shops over mechanic capacity, and a gravel supply disruption at Trailhead.

1. Place reorders at Trailhead (commuter e-bike and gravel road), Eastside Family (commuter e-bike), and Harbor & Path (commuter e-bike and gravel road). All five flagged REORDER NOW by the model. (cites: reorder.B02_TRAILHEAD.commuter_ebike, reorder.B02_TRAILHEAD.gravel_road)
2. Place reorders at Eastside Family (commuter e-bike) and Harbor & Path (commuter e-bike and gravel road). (cites: reorder.B03_SUBURBIA.commuter_ebike, reorder.B04_COASTAL.commuter_ebike, reorder.B04_COASTAL.gravel_road)
3. Add mechanic coverage at Downtown Flagship (capacity 26 vs. peak-day p50 of 28) and Trailhead (capacity 18 vs. peak-day p50 of 19). Both are flagged over capacity. (cites: staffing.B01_DOWNTOWN, staffing.B02_TRAILHEAD)
4. Call Reyes at Trailhead to confirm the Shimano brake shipment ETA. The whiteboard notes zero gravel builds available until Monday, and the shipment is delayed 5 days. This compounds the gravel-road REORDER NOW flag and the -54.1% steering cut the model applied to Trailhead gravel-road forecasts. (cites: events[1], reorder.B02_TRAILHEAD.gravel_road, steering[4])
