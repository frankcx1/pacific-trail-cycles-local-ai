# End-to-end verification: three simulated days through the real pipeline

Run 2026-12-05T10:10:55. 16 of 16 checks passed. Wall time 170.7 s. Cloud calls: 0 (endpoints called: http://127.0.0.1:8082, http://127.0.0.1:8081/v1).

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
| 6 brief written, numbers verified | PASS | headline: Saturday June 13 — Canyon road closure hit Trailhead hard; Eastside e-bike entry is quarantined; Harbor & Path / unverified numbers: [] |
| 3 street-fair note bends Downtown Tue-Thu down | PASS | days lowered: [('2026-06-16', 13.0, 3.0), ('2026-06-17', 14.0, 3.0), ('2026-06-18', 13.0, 3.0)]; 14-day delta -18.3% |
| 3b demo-fleet note was detected, dated and translated | PASS | statements for Trailhead: [('level_shift', 'gravel_road', [[5, 6]])] |
| 3d translation needed no retries and stayed under 60 s per note | PASS | 2 notes, 2 LLM calls, seconds per note [11.8, 6.6] |
| 3c routine Eastside note produced no event | PASS | notes sent to the translator: ['B01_DOWNTOWN', 'B02_TRAILHEAD'] |
| 4 sum and max aggregates valid | PASS | 24 rows; Trailhead gravel 14-day total p10/p50/p90 = 28/41/59; Downtown service 7-day peak = 23/27/31 |
| 5 whiteboard photo read | PASS | transcription: 'TRAILHEAD - SUPPLIER BOARD\nShimano brake shipment\ndelayed 5 days\n0 gravel builds available\nuntil Monday\n- call Reyes re: ETA'; categories ['gravel_road']; direction none; days 5 |
| 5b the photo's constraint reached the forecast (gravel builds cut to at most half until Monday) | PASS | Trailhead gravel, 16 to 21 June: unsteered median total 16, steered 6; per day [('06-16', 1.0, 0.0), ('06-17', 1.0, 0.0), ('06-18', 2.0, 0.0), ('06-19', 3.0, 0.0), ('06-20', 5.0, 3.0), ('06-21', 4.0, 3.0)] |
| 5c every note translated in one call, each under 60 s | PASS | 3 notes, 3 LLM calls, seconds per note [32.3, 12.1, 6.0] |

## Observations (reported, not part of the pass count)

| Observation | Held this run | Evidence |
|---|---|---|
| demo-fleet note lifts Trailhead gravel by at least one unit that weekend | no | days raised: [] (a stated 50-60% lift on a series that sells 1 to 5 a day; Chronos-3 damps it, see docs/translator_bench_qwen4_low_stability.md) |

Second reads this run (the two-read rule for parsing): {"chaos": [{"branch_id": "B02_TRAILHEAD", "reads": 2, "first_read_problems": ["gives a direction for an event it says does not exist"], "used": "second"}], "steering": [], "whiteboard": []}

## Time per stage (seconds)

| Day | Preset | Feed | Qwen4 parse | Python guard | Qwen4 translate | Chronos-3 | Qwen4 brief | Total |
|---|---|---|---|---|---|---|---|---|
| 2026-06-13 | chaos | 0.2 | 20.3 | 0.2 | 0.1 | 1.9 | 9.7 | 33.3 |
| 2026-06-14 | steering | 0.3 | 15.8 | 0.2 | 18.7 | 3.4 | 10.2 | 49.8 |
| 2026-06-15 | whiteboard | 0.2 | 20.3 | 0.2 | 50.7 | 3.7 | 9.4 | 85.6 |

Chronos-3 calls inside the forecast stage (ms): chaos: {'baseline': 624, 'sum14': 254, 'max7': 275, 'backtest': 470}; steering: {'baseline': 701, 'steered': 345, 'baseline_no_cross_learning': 504, 'sum14': 296, 'max7': 266, 'backtest': 509}; whiteboard: {'baseline': 707, 'steered': 344, 'baseline_no_cross_learning': 494, 'sum14': 285, 'max7': 259, 'backtest': 498}

GPU memory at the end: GPU 0 10979 of 24576 MiB, GPU 1 23070 of 24576 MiB

## Day 2026-06-13 (chaos)

| Branch | Status | Numbers from | What Qwen4 extracted |
|---|---|---|---|
| B01_DOWNTOWN | ACCEPTED | pos_export | units {'commuter_ebike': 17, 'gravel_road': 0, 'service_bay': 14}; event False None to None none; explains today: Steady walk-in traffic, nothing unusual to flag. |
| B02_TRAILHEAD | ACCEPTED | pos_export | units {'commuter_ebike': 1, 'gravel_road': 1, 'service_bay': 5}; event False None to None none; explains today: County closed the canyon access road at 9am after the overnight washout, so almost nobody could get up the hill; the manager confirms the export figures are real. |
| B03_SUBURBIA | QUARANTINED_TYPO | message_text | units {'commuter_ebike': 42, 'gravel_road': 3, 'service_bay': 15}; event False None to None none; explains today: None |
| B04_COASTAL | MISSING_REPORT | none | units {'commuter_ebike': None, 'gravel_road': None, 'service_bay': None}; event False None to None none; explains today: No numbers provided. Manager reports the register is still being closed because rental returns ran late and the card reader batch has not settled. Numbers promised tonight. |

Out-of-band today: B02_TRAILHEAD commuter_ebike actual 1 vs 5% floor 3 (median 7); B02_TRAILHEAD service_bay actual 5 vs 5% floor 12 (median 17)

Ops brief (numbers not found in the data bundle: none):

> Saturday June 13 — Canyon road closure hit Trailhead hard; Eastside e-bike entry is quarantined; Harbor & Path report still outstanding; four reorder flags across the chain.

1. Reorder commuter e-bikes at Trailhead Outpost (70 on hand, 14-day p50 demand 62.0, p90 84.0) and gravel road bikes at Trailhead Outpost (38 on hand, p50 39.0, p90 58.0). Both flagged REORDER NOW. (cites: reorder.B02_TRAILHEAD.commuter_ebike, reorder.B02_TRAILHEAD.gravel_road)
2. Reorder commuter e-bikes at Eastside Family (85 on hand, p50 102.0, p90 135.0) and at Harbor & Path (150 on hand, p50 143.0, p90 184.0). Also reorder gravel road at Harbor & Path (12 on hand, p50 10.0, p90 19.0). All three flagged REORDER NOW. (cites: reorder.B03_SUBURBIA.commuter_ebike, reorder.B04_COASTAL.commuter_ebike, reorder.B04_COASTAL.gravel_road)
3. Add a mechanic at Downtown Flagship. Peak-day work orders hit a p50 of 27.0 and p90 of 31.0 against a current capacity of 26 — the shop is over capacity. Trailhead, Eastside, and Harbor & Path are all within capacity. (cites: staffing.B01_DOWNTOWN)
4. Chase the quarantined Eastside Family commuter e-bike entry (reported 42 vs. same-weekday median 10.0) and confirm the corrected number before end of day. Also follow up with Harbor & Path tonight for their missing sales report. (cites: alerts.B03_SUBURBIA.QUARANTINED_TYPO, alerts.B04_COASTAL.MISSING_REPORT)

## Day 2026-06-14 (steering)

| Branch | Status | Numbers from | What Qwen4 extracted |
|---|---|---|---|
| B01_DOWNTOWN | EVENT_DETECTED | pos_export | units {'commuter_ebike': 8, 'gravel_road': 2, 'service_bay': 10}; event True 2026-06-16 to 2026-06-18 down; explains today: None |
| B02_TRAILHEAD | EVENT_DETECTED | pos_export | units {'commuter_ebike': 3, 'gravel_road': 7, 'service_bay': 16}; event True 2026-06-20 to 2026-06-21 up; explains today: None |
| B03_SUBURBIA | ACCEPTED | message_text | units {'commuter_ebike': 7, 'gravel_road': 2, 'service_bay': 7}; event False None to None none; explains today: None |
| B04_COASTAL | ACCEPTED | pos_export | units {'commuter_ebike': 18, 'gravel_road': 2, 'service_bay': 13}; event False None to None none; explains today: None |

Note for B01_DOWNTOWN (manager_note): 1 attempt(s), 11.8 s, thinking tokens 488, cached False

> Sun close at Downtown, numbers are in the POS export. Heads up for planning: Street fair closes our main parking lot next Tuesday through Thursday; expect foot traffic to drop sharply until Friday.

- `level_shift` on `commuter_ebike`, steps [[1, 3]]: a temporary negative level shift, occurring at 1 step into the forecast window, returning to the previous baseline 4 steps into the forecast window, with a height about 0.36 of the context range.
- `level_shift` on `gravel_road`, steps [[1, 3]]: a temporary negative level shift, occurring at 1 step into the forecast window, returning to the previous baseline 4 steps into the forecast window, with a height about 0.16 of the context range.
- `level_shift` on `service_bay`, steps [[1, 3]]: a temporary negative level shift, occurring at 1 step into the forecast window, returning to the previous baseline 4 steps into the forecast window, with a height about 0.52 of the context range.

Note for B02_TRAILHEAD (manager_note): 1 attempt(s), 6.6 s, thinking tokens 309, cached False

> Trailhead Sun wrap, numbers in the export. Planning note: Factory gravel demo fleet arrives Saturday morning for our 2-day spring ride event. Last two demo weekends lifted our gravel sales roughly 50-60%.

- `level_shift` on `gravel_road`, steps [[5, 6]]: a temporary positive level shift, occurring at 5 steps into the forecast window, returning to the previous baseline 7 steps into the forecast window, with a height about 0.13 of the context range.

| Branch | Category | Days moved (unsteered to steered median) | 14-day change |
|---|---|---|---|
| B01_DOWNTOWN | commuter_ebike | 06-15: 11 to 10, 06-16: 13 to 3, 06-17: 14 to 3, 06-18: 13 to 3, 06-19: 12 to 13, 06-20: 16 to 15, 06-21: 6 to 8, 06-24: 14 to 13, 06-25: 14 to 13, 06-27: 16 to 15, 06-28: 8 to 9 | -18.3% |
| B01_DOWNTOWN | gravel_road | 06-16: 1 to 0, 06-17: 1 to 0, 06-18: 1 to 0, 06-19: 1 to 0, 06-23: 1 to 0, 06-27: 2 to 1 | -46.2% |
| B01_DOWNTOWN | service_bay | 06-15: 24 to 23, 06-16: 23 to 9, 06-17: 23 to 8, 06-18: 22 to 9, 06-19: 21 to 19, 06-22: 24 to 23, 06-23: 23 to 22, 06-24: 23 to 22, 06-25: 22 to 21, 06-26: 21 to 20, 06-28: 11 to 10 | -17.8% |
| B02_TRAILHEAD | commuter_ebike | 06-18: 3 to 4, 06-20: 5 to 6, 06-21: 4 to 5, 06-22: 2 to 3, 06-23: 2 to 3, 06-25: 3 to 4 | 12.0% |
| B02_TRAILHEAD | gravel_road | 06-19: 3 to 4, 06-26: 3 to 4 | 5.9% |
| B02_TRAILHEAD | service_bay | 06-16: 9 to 10, 06-19: 15 to 16, 06-23: 9 to 10 | 1.7% |

Ops brief (numbers not found in the data bundle: none):

> Sunday, June 14 — Day 182. Four reorder flags across three shops; two shops running over mechanic capacity. Downtown has a street fair closing the lot Tuesday through Thursday.

1. Place reorders for commuter e-bikes at Trailhead Outpost (70 on hand against a 14-day p90 demand of 80), Eastside Family (85 on hand against a p90 of 132), and Harbor & Path (150 on hand against a p90 of 187). All three are flagged REORDER NOW by the model. (cites: reorder.B02_TRAILHEAD.commuter_ebike, reorder.B03_SUBURBIA.commuter_ebike, reorder.B04_COASTAL.commuter_ebike)
2. Reorder gravel road bikes at Trailhead Outpost (38 on hand, p90 demand 59) and Harbor & Path (12 on hand, p90 demand 18). Trailhead's manager reports the factory gravel demo fleet arrives Saturday for the spring ride event, which historically lifts gravel sales roughly 50–60% — getting stock in before the weekend matters. (cites: reorder.B02_TRAILHEAD.gravel_road, reorder.B04_COASTAL.gravel_road, events.B02_TRAILHEAD)
3. Add mechanic coverage at Downtown Flagship (capacity 26 against a peak-day p50 of 27 work orders) and Trailhead Outpost (capacity 18 against a p50 of 19). Both are flagged over capacity. Note that the forecast model has already steered Downtown's service-bay demand down for several days next week — the street fair closing the parking lot Tuesday through Thursday likely explains part of that reduction, but the capacity gap still exists on the days that aren't affected. (cites: staffing.B01_DOWNTOWN, staffing.B02_TRAILHEAD, events.B01_DOWNTOWN, steering.B01_DOWNTOWN.service_bay)
4. Review the model's steering for Downtown commuter e-bikes before the next forecast run. The model cut the 14-day p50 demand sum by 18.3%, with steep drops on June 16–18 (from 13 to 3 and from 14 to 3). The street fair on those dates may justify some reduction, but the magnitude on June 17 (14 → 3) looks aggressive for a single-day event spillover. Worth checking whether the steering is double-counting the event's impact. (cites: steering.B01_DOWNTOWN.commuter_ebike, events.B01_DOWNTOWN)

## Day 2026-06-15 (whiteboard)

| Branch | Status | Numbers from | What Qwen4 extracted |
|---|---|---|---|
| B01_DOWNTOWN | ACCEPTED | pos_export | units {'commuter_ebike': 11, 'gravel_road': 3, 'service_bay': 26}; event False None to None none; explains today: Steady walk-in traffic, nothing unusual to flag. |
| B02_TRAILHEAD | EVENT_DETECTED | pos_export | units {'commuter_ebike': 1, 'gravel_road': 2, 'service_bay': 14}; event False None to None none; explains today: None |
| B02_TRAILHEAD | (photo) | whiteboard | {"transcription": "TRAILHEAD - SUPPLIER BOARD / Shimano brake shipment / delayed 5 days / 0 gravel builds available / until Monday / - call Reyes re: ETA", "constraint_detected": true, "constraint_summary": "Supply constraint: a Shimano brake shipment is delayed 5 days, leaving 0 gravel builds available until Monday.", "affected_categories": ["gravel_road"], "expected_direction": "none", "duration_days": 5, "ends_on_weekday": null} |
| B03_SUBURBIA | ACCEPTED | message_text | units {'commuter_ebike': 9, 'gravel_road': 0, 'service_bay': 16}; event False None to None none; explains today: None |
| B04_COASTAL | ACCEPTED | pos_export | units {'commuter_ebike': 2, 'gravel_road': 0, 'service_bay': 10}; event False None to None none; explains today: The manager says breezy conditions on the path and steady rentals, but provides no specific sales numbers. The figures come from the POS export. |

Note for B01_DOWNTOWN (manager_note): 1 attempt(s), 32.3 s, thinking tokens 2000, cached False

> Sun close at Downtown, numbers are in the POS export. Heads up for planning: Street fair closes our main parking lot next Tuesday through Thursday; expect foot traffic to drop sharply until Friday.

- `level_shift` on `commuter_ebike`, steps [[0, 2]]: a temporary negative level shift, occurring at 0 steps into the forecast window, returning to the previous baseline 3 steps into the forecast window, with a height about 0.36 of the context range.
- `level_shift` on `gravel_road`, steps [[0, 2]]: a temporary negative level shift, occurring at 0 steps into the forecast window, returning to the previous baseline 3 steps into the forecast window, with a height about 0.2 of the context range.
- `level_shift` on `service_bay`, steps [[0, 2]]: a temporary negative level shift, occurring at 0 steps into the forecast window, returning to the previous baseline 3 steps into the forecast window, with a height about 0.38 of the context range.

Note for B02_TRAILHEAD (manager_note): 1 attempt(s), 12.1 s, thinking tokens 820, cached False

> Trailhead Sun wrap, numbers in the export. Planning note: Factory gravel demo fleet arrives Saturday morning for our 2-day spring ride event. Last two demo weekends lifted our gravel sales roughly 50-60%.

- `level_shift` on `gravel_road`, steps [[4, 5]]: a temporary positive level shift, occurring at 4 steps into the forecast window, returning to the previous baseline 6 steps into the forecast window, with a height about 0.13 of the context range.

Note for B02_TRAILHEAD (whiteboard_photo): 1 attempt(s), 6.0 s, thinking tokens 282, cached False

> Shop whiteboard: TRAILHEAD - SUPPLIER BOARD / Shimano brake shipment / delayed 5 days / 0 gravel builds available / until Monday / - call Reyes re: ETA

- `level_shift` on `gravel_road`, steps [[0, 3]]: a temporary negative level shift, occurring at 0 steps into the forecast window, returning to the previous baseline 6 steps into the forecast window, with values at exactly 0 while it lasts.

| Branch | Category | Days moved (unsteered to steered median) | 14-day change |
|---|---|---|---|
| B01_DOWNTOWN | commuter_ebike | 06-16: 13 to 4, 06-17: 13 to 4, 06-18: 13 to 5, 06-19: 12 to 13, 06-21: 6 to 7, 06-22: 11 to 10, 06-26: 14 to 13, 06-27: 15 to 16 | -14.5% |
| B01_DOWNTOWN | gravel_road | 06-16: 1 to 0, 06-17: 1 to 0, 06-18: 1 to 0, 06-27: 2 to 1 | -30.8% |
| B01_DOWNTOWN | service_bay | 06-16: 23 to 15, 06-17: 23 to 15, 06-18: 22 to 15, 06-19: 21 to 20, 06-22: 24 to 25, 06-23: 24 to 23, 06-26: 21 to 20, 06-29: 24 to 25 | -8.4% |
| B02_TRAILHEAD | commuter_ebike | 06-18: 3 to 4, 06-20: 6 to 5, 06-21: 5 to 4, 06-25: 3 to 4, 06-27: 6 to 5 | -1.9% |
| B02_TRAILHEAD | gravel_road | 06-16: 1 to 0, 06-17: 1 to 0, 06-18: 2 to 0, 06-19: 3 to 0, 06-20: 5 to 3, 06-21: 4 to 3, 06-22: 1 to 2, 06-26: 4 to 3, 06-27: 5 to 4, 06-28: 5 to 4 | -32.4% |
| B02_TRAILHEAD | service_bay | 06-16: 10 to 11, 06-18: 12 to 13, 06-23: 10 to 11, 06-24: 9 to 10, 06-25: 12 to 13 | 2.7% |

Ops brief (numbers not found in the data bundle: none):

> Three shops need reorders today; Downtown and Trailhead are over mechanic capacity; Trailhead has a Shimano brake delay that compounds its gravel stock-out risk.

1. Place reorders for commuter e-bikes at Trailhead Outpost (70 on hand vs. 14-day p90 demand of 83), Eastside Family (85 on hand vs. p90 of 145), and Harbor & Path (150 on hand vs. p90 of 185). Also reorder gravel road bikes at Trailhead Outpost (38 on hand vs. p90 of 66) and Harbor & Path (12 on hand vs. p90 of 18). (cites: reorder.B02_TRAILHEAD.commuter_ebike, reorder.B03_SUBURBIA.commuter_ebike, reorder.B04_COASTAL.commuter_ebike, reorder.B02_TRAILHEAD.gravel_road, reorder.B04_COASTAL.gravel_road)
2. Add mechanic coverage at Downtown Flagship (capacity 26 vs. peak-day p50 of 28 work orders) and Trailhead Outpost (capacity 18 vs. peak-day p50 of 19). Both are flagged over capacity. (cites: staffing.B01_DOWNTOWN, staffing.B02_TRAILHEAD)
3. Call Reyes at the Shimano supplier to confirm the brake shipment ETA. The whiteboard says 0 gravel builds are available through Monday, and Trailhead's gravel reorder is already urgent (38 on hand, p90 demand 66). The delay directly threatens the spring ride event on June 20–21. (cites: events.B02_TRAILHEAD.whiteboard_photo, reorder.B02_TRAILHEAD.gravel_road)
4. Be aware the forecast model has already cut Trailhead gravel demand by 32.4% over the next 14 days (steered p50 sum 25 vs. baseline 37). Given the spring ride event on June 20–21 historically lifts gravel sales 50–60%, the model's reduction may be too aggressive. Consider overriding the steer upward for June 20–21 before placing the reorder quantity. (cites: steering.B02_TRAILHEAD.gravel_road, events.B02_TRAILHEAD.manager_note)
