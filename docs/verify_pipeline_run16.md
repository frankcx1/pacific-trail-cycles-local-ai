# End-to-end verification: three simulated days through the real pipeline

Run 2026-12-05T19:15:59. 23 of 23 checks passed. Wall time 185.5 s. Cloud calls: 0 (endpoints called: http://127.0.0.1:8082, http://127.0.0.1:8081/v1).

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
| 6 brief written, numbers verified | PASS | headline: Saturday 2026-06-13: 5 reorder flags across 3 shops; 1 shop over mechanic capacity on the peak day; 1 report m / unverified numbers: [] |
| 3 street-fair note bends Downtown Tue-Thu down | PASS | days lowered: [('2026-06-16', 13.0, 7.0), ('2026-06-17', 14.0, 7.0), ('2026-06-18', 13.0, 8.0)]; 14-day delta -12.0% |
| 3b demo-fleet note was detected, dated and translated | PASS | statements for Trailhead: [('level_shift', 'gravel_road', [[5, 6]])] |
| 3d translation needed no retries and stayed under 60 s per note | PASS | 2 notes, 2 LLM calls, seconds per note [10.7, 5.3] |
| 3c routine Eastside note produced no event | PASS | notes sent to the translator: ['B01_DOWNTOWN', 'B02_TRAILHEAD'] |
| 4 sum and max aggregates valid | PASS | 24 rows; Trailhead gravel 14-day total p10/p50/p90 = 28/41/59; Downtown service 7-day peak = 23/27/31 |
| 5 whiteboard photo read | PASS | transcription: 'TRAILHEAD - SUPPLIER BOARD\nShimano brake shipment\ndelayed 5 days\n0 gravel builds available\nuntil Monday\n- call Reyes re: ETA'; categories ['gravel_road']; direction none; days 5 |
| 5b the photo's constraint reached the forecast (gravel builds cut to at most half until Monday) | PASS | Trailhead gravel, 16 to 21 June: unsteered median total 16, steered 0; per day [('06-16', 1.0, 0.0), ('06-17', 1.0, 0.0), ('06-18', 2.0, 0.0), ('06-19', 3.0, 0.0), ('06-20', 5.0, 0.0), ('06-21', 4.0, 0.0)] |
| 5c every note translated in one call, each under 60 s | PASS | 3 notes, 1 LLM calls, seconds per note [0.0, 0.0, 25.3] |
| 9 the announced street fair plays out in the simulated sales and is not raised as an anomaly | PASS | Downtown actuals on 2026-06-16: {'commuter_ebike': 12.0, 'gravel_road': 0.0, 'service_bay': 15.0}; expected by the steered forecast, would have been flagged by numbers-only: [('service_bay', 15.0, 'steered p50 16', 'numbers-only 5% floor 17')]; Downtown anomaly flags: 0 |
| 9b the whiteboard limit plays out (no gravel builds sold at Trailhead) without an anomaly flag | PASS | Trailhead gravel sold 0; flags for it: [] |
| 9c day 4 needs no LLM translation at all (every active note is carried forward) | PASS | 3 active notes, 0 LLM calls, 3 carried; translate stage 57 ms; whole day 41.2 s |
| 7 unchanged notes are carried forward by arithmetic, with no LLM call | PASS | day 3: 3 notes, 1 LLM call(s); carried: [('B01_DOWNTOWN', {'shift_days': 1, 'statements_past_and_dropped': 0, 'translated_on': '2026-06-14'}), ('B02_TRAILHEAD', {'shift_days': 1, 'statements_past_and_dropped': 0, 'translated_on': '2026-06-14'})] |
| 7b a carried note keeps exactly the size it was first given | PASS | day 2: ['with a height about 0.08 of the context range./gravel_road', 'with a height about 37% of its recent level./commuter_ebike', 'with a height about 37% of its recent level./service_bay']; day 3: ['with a height about 0.08 of the context range./gravel_road', 'with a height about 37% of its recent level./commuter_ebike', 'with a height about 37% of its recent level./service_bay'] |
| 7c the carried street fair sits on steps 0 to 2 on day 3 (Tue to Thu) | PASS | episodes [[[0, 2]], [[0, 2]], [[0, 2]]] |
| 8 ops-brief counts match the computed counts and no number is spelled out | PASS | count problems per day: {'chaos': [], 'steering': [], 'whiteboard': [], 'day_after': []}; attempts per day: {'chaos': 1, 'steering': 1, 'whiteboard': 1, 'day_after': 2}; counts: {'chaos': {'shops_total': 4, 'missing_report_count': 1, 'quarantined_entry_count': 1, 'out_of_band_alert_count': 2, 'reorder_flag_count': 5, 'shops_with_a_reorder_flag_count': 3, 'over_capacity_shop_count': 1, 'under_capacity_shop_count': 3, 'active_event_note_count': 0}, 'steering': {'shops_total': 4, 'missing_report_count': 0, 'quarantined_entry_count': 0, 'out_of_band_alert_count': 0, 'reorder_flag_count': 5, 'shops_with_a_reorder_flag_count': 3, 'over_capacity_shop_count': 2, 'under_capacity_shop_count': 2, 'active_event_note_count': 2}, 'whiteboard': {'shops_total': 4, 'missing_report_count': 0, 'quarantined_entry_count': 0, 'out_of_band_alert_count': 0, 'reorder_flag_count': 5, 'shops_with_a_reorder_flag_count': 3, 'over_capacity_shop_count': 2, 'under_capacity_shop_count': 2, 'active_event_note_count': 3}, 'day_after': {'shops_total': 4, 'missing_report_count': 0, 'quarantined_entry_count': 0, 'out_of_band_alert_count': 0, 'reorder_flag_count': 5, 'shops_with_a_reorder_flag_count': 3, 'over_capacity_shop_count': 1, 'under_capacity_shop_count': 3, 'active_event_note_count': 3}} |

## Observations (reported, not part of the pass count)

| Observation | Held this run | Evidence |
|---|---|---|
| demo-fleet note lifts Trailhead gravel by at least one unit that weekend | yes | days raised: [('2026-06-20', 5.0, 6.0), ('2026-06-21', 4.0, 5.0)] (a stated 50-60% lift on a series that sells 1 to 5 a day; Chronos-3 damps it, see docs/translator_bench_qwen4_low_stability.md) |
| every day with a shop over mechanic capacity has a mechanic staffing action, written by Qwen4 | yes | staffing action written by, per day: {'chaos': 'qwen4', 'steering': 'qwen4', 'whiteboard': 'qwen4', 'day_after': 'qwen4'}; shops over capacity per day: {'chaos': ['B01_DOWNTOWN'], 'steering': ['B01_DOWNTOWN', 'B02_TRAILHEAD'], 'whiteboard': ['B01_DOWNTOWN', 'B02_TRAILHEAD'], 'day_after': ['B01_DOWNTOWN']}; brief attempts per day: {'chaos': 1, 'steering': 1, 'whiteboard': 1, 'day_after': 2} |

Second reads this run (the two-read rule for parsing): {"chaos": [{"branch_id": "B02_TRAILHEAD", "reads": 2, "first_read_problems": ["gives a direction for an event it says does not exist"], "used": "second"}], "steering": [{"branch_id": "B02_TRAILHEAD", "reads": 2, "first_read_problems": ["gives a direction for an event it says does not exist"], "used": "second"}], "whiteboard": [], "day_after": [{"branch_id": "B02_TRAILHEAD", "reads": 2, "first_read_problems": ["gives a direction for an event it says does not exist"], "used": "second"}]}

## Time per stage (seconds)

| Day | Preset | Feed | Qwen4 parse | Python guard | Qwen4 translate | Chronos-3 | Qwen4 brief | Total |
|---|---|---|---|---|---|---|---|---|
| 2026-06-13 | chaos | 0.2 | 22.0 | 0.2 | 0.0 | 2.6 | 8.1 | 34.4 |
| 2026-06-14 | steering | 0.3 | 21.4 | 0.2 | 16.4 | 3.1 | 7.3 | 49.8 |
| 2026-06-15 | whiteboard | 0.2 | 19.4 | 0.2 | 26.2 | 3.8 | 7.6 | 58.6 |
| 2026-06-16 | day_after | 0.2 | 23.3 | 0.2 | 0.1 | 2.9 | 13.5 | 41.2 |

Chronos-3 calls inside the forecast stage (ms): chaos: {'baseline': 682, 'sum14': 291, 'max7': 261, 'backtest': 489}; steering: {'baseline': 597, 'steered': 377, 'baseline_no_cross_learning': 518, 'sum14': 274, 'max7': 277, 'backtest': 518}; whiteboard: {'baseline': 676, 'steered': 366, 'baseline_no_cross_learning': 505, 'sum14': 244, 'max7': 264, 'backtest': 538}; day_after: {'baseline': 625, 'steered': 366, 'baseline_no_cross_learning': 507, 'sum14': 287, 'max7': 278, 'backtest': 534}

GPU memory at the end: GPU 0 11961 of 24576 MiB, GPU 1 22986 of 24576 MiB

## Day 2026-06-13 (chaos)

| Branch | Status | Numbers from | What Qwen4 extracted |
|---|---|---|---|
| B01_DOWNTOWN | ACCEPTED | pos_export | units {'commuter_ebike': 17, 'gravel_road': 0, 'service_bay': 14}; event False None to None none; explains today: Steady walk-in traffic, nothing unusual to flag. |
| B02_TRAILHEAD | ACCEPTED | pos_export | units {'commuter_ebike': 1, 'gravel_road': 1, 'service_bay': 5}; event False None to None none; explains today: County closed the canyon access road at 9am after an overnight washout, so almost nobody could reach the shop. |
| B03_SUBURBIA | QUARANTINED_TYPO | message_text | units {'commuter_ebike': 42, 'gravel_road': 3, 'service_bay': 15}; event False None to None none; explains today: No explanation given; manager states 'Normal week ahead.' |
| B04_COASTAL | MISSING_REPORT | none | units {'commuter_ebike': None, 'gravel_road': None, 'service_bay': None}; event False None to None none; explains today: Register not yet closed; rental returns ran late and card reader batch hasn't settled. Manager will send numbers tonight. |

Out-of-band today: B02_TRAILHEAD commuter_ebike actual 1 vs 5% floor 3 (median 7); B02_TRAILHEAD service_bay actual 5 vs 5% floor 12 (median 17)

Ops brief (numbers not found in the data bundle: none):

> Saturday 2026-06-13: 5 reorder flags across 3 shops; 1 shop over mechanic capacity on the peak day; 1 report missing; 1 entry quarantined; 2 out-of-band alerts. The canyon access road closure at Trailhead Outpost depressed both commuter e-bike and service bay sales well below the expected band, so those anomalies are weather-driven rather than demand signals and should not trigger panic reorders on their own.

1. Downtown Flagship is over mechanic capacity with a peak-day median of 27.0 work orders against a mechanic capacity of 26; schedule one additional mechanic or shift a technician from a nearby shop to cover the gap. (cites: staffing.B01_DOWNTOWN)
2. Place reorders for Trailhead Outpost commuter e-bikes (70 on hand vs. expected 14-day demand of 62.0) and gravel road (38 on hand vs. expected 14-day demand of 39.0), plus Eastside Family commuter e-bikes (85 on hand vs. expected 14-day demand of 102.0) and Harbor & Path commuter e-bikes (150 on hand vs. expected 14-day demand of 143.0) and gravel road (12 on hand vs. expected 14-day demand of 10.0). (cites: reorder.B02_TRAILHEAD.commuter_ebike, reorder.B02_TRAILHEAD.gravel_road, reorder.B03_SUBURBIA.commuter_ebike, reorder.B04_COASTAL.commuter_ebike, reorder.B04_COASTAL.gravel_road)
3. Follow up with Eastside Family on the quarantined commuter e-bike entry of 42, which is more than 3x the same-weekday median of 10; confirm whether it is a data-entry typo or a genuine bulk sale. (cites: alerts.B03_SUBURBIA)
4. Chase Harbor & Path for the missing daily sales report; the manager indicated the card reader batch has not settled and numbers will arrive tonight. (cites: alerts.B04_COASTAL)

## Day 2026-06-14 (steering)

| Branch | Status | Numbers from | What Qwen4 extracted |
|---|---|---|---|
| B01_DOWNTOWN | EVENT_DETECTED | pos_export | units {'commuter_ebike': 8, 'gravel_road': 2, 'service_bay': 10}; event True 2026-06-16 to 2026-06-18 down; explains today: None |
| B02_TRAILHEAD | EVENT_DETECTED | pos_export | units {'commuter_ebike': 3, 'gravel_road': 7, 'service_bay': 16}; event True 2026-06-20 to 2026-06-21 up; explains today: None |
| B03_SUBURBIA | ACCEPTED | message_text | units {'commuter_ebike': 7, 'gravel_road': 2, 'service_bay': 7}; event False None to None none; explains today: None |
| B04_COASTAL | ACCEPTED | pos_export | units {'commuter_ebike': None, 'gravel_road': None, 'service_bay': None}; event False None to None none; explains today: No explanation given. Manager notes breezy conditions on the path and steady rentals. |

Note for B01_DOWNTOWN (manager_note): 1 attempt(s), 10.7 s, thinking tokens 370, cached False

> Sun close at Downtown, numbers are in the POS export. Heads up for planning: Street fair closes our main parking lot next Tuesday through Thursday. On past street-fair days we did about half our usual business. Back to normal on Friday.

- `level_shift` on `commuter_ebike`, steps [[1, 3]]: a temporary negative level shift, occurring at 1 step into the forecast window, returning to the previous baseline 4 steps into the forecast window, with a height about 37% of its recent level.
- `level_shift` on `gravel_road`, steps [[1, 3]]: a temporary negative level shift, occurring at 1 step into the forecast window, returning to the previous baseline 4 steps into the forecast window, with a height about 0.08 of the context range.
- `level_shift` on `service_bay`, steps [[1, 3]]: a temporary negative level shift, occurring at 1 step into the forecast window, returning to the previous baseline 4 steps into the forecast window, with a height about 37% of its recent level.

Note for B02_TRAILHEAD (manager_note): 1 attempt(s), 5.3 s, thinking tokens 165, cached False

> Trailhead Sun wrap, numbers in the export. Planning note: Factory gravel demo fleet arrives Saturday morning for our 2-day spring ride event. Last two demo weekends lifted our gravel sales roughly 50-60%.

- `level_shift` on `gravel_road`, steps [[5, 6]]: a temporary positive level shift, occurring at 5 steps into the forecast window, returning to the previous baseline 7 steps into the forecast window, with a height about 56% of its recent level.

| Branch | Category | Days moved (unsteered to steered median) | 14-day change |
|---|---|---|---|
| B01_DOWNTOWN | commuter_ebike | 06-15: 11 to 10, 06-16: 13 to 7, 06-17: 14 to 7, 06-18: 13 to 8, 06-20: 16 to 15, 06-21: 6 to 7, 06-24: 14 to 13, 06-25: 14 to 13, 06-26: 14 to 13, 06-28: 8 to 9 | -12.0% |
| B01_DOWNTOWN | gravel_road | 06-16: 1 to 0, 06-17: 1 to 0, 06-18: 1 to 0, 06-19: 1 to 0, 06-23: 1 to 0, 06-27: 2 to 1 | -46.2% |
| B01_DOWNTOWN | service_bay | 06-15: 24 to 23, 06-16: 23 to 14, 06-17: 23 to 14, 06-18: 22 to 14, 06-19: 21 to 19, 06-23: 23 to 22, 06-24: 23 to 22, 06-25: 22 to 21, 06-26: 21 to 20, 06-28: 11 to 10 | -11.9% |
| B02_TRAILHEAD | commuter_ebike | 06-16: 2 to 3, 06-18: 3 to 4, 06-20: 5 to 6, 06-21: 4 to 5, 06-22: 2 to 3, 06-23: 2 to 3, 06-25: 3 to 4 | 14.0% |
| B02_TRAILHEAD | gravel_road | 06-17: 1 to 2, 06-20: 5 to 6, 06-21: 4 to 5 | 8.8% |
| B02_TRAILHEAD | service_bay | 06-16: 9 to 10, 06-19: 15 to 16, 06-23: 9 to 10, 06-26: 15 to 16, 06-28: 16 to 17 | 2.9% |

Ops brief (numbers not found in the data bundle: none):

> Sunday 2026-06-14: 5 reorder flags across 3 shops; 2 shops over mechanic capacity on the peak day; 2 event notes steering the forecast. The Downtown street fair next Tuesday through Thursday and the Trailhead spring ride event Saturday and Sunday are both reshaping the near-term forecast, making it urgent to top up Trailhead inventory and shore up mechanic coverage at both over-capacity shops before the weekend rush.

1. Add mechanic coverage at Downtown Flagship — peak-day work orders are 27 but mechanic capacity is only 26; schedule an extra technician or cross-train from Eastside Family, which has spare capacity. (cites: staffing.B01_DOWNTOWN)
2. Add mechanic coverage at Trailhead Outpost — peak-day work orders are 19 but mechanic capacity is only 18; bring in a relief mechanic ahead of the spring ride event weekend. (cites: staffing.B02_TRAILHEAD)
3. Place reorders for Trailhead Outpost commuter e-bikes (70 on hand vs expected demand of 59) and gravel road bikes (38 on hand vs expected demand of 41) to build buffer before the spring ride event weekend. (cites: reorder.B02_TRAILHEAD.commuter_ebike, reorder.B02_TRAILHEAD.gravel_road)
4. Place reorders for Eastside Family commuter e-bikes (85 on hand vs expected demand of 100) and Harbor & Path commuter e-bikes (150 on hand vs expected demand of 149) and gravel road bikes (12 on hand vs expected demand of 10). (cites: reorder.B03_SUBURBIA.commuter_ebike, reorder.B04_COASTAL.commuter_ebike, reorder.B04_COASTAL.gravel_road)

## Day 2026-06-15 (whiteboard)

| Branch | Status | Numbers from | What Qwen4 extracted |
|---|---|---|---|
| B01_DOWNTOWN | ACCEPTED | pos_export | units {'commuter_ebike': 11, 'gravel_road': 3, 'service_bay': 26}; event False None to None none; explains today: Steady walk-in traffic, nothing unusual to flag. |
| B02_TRAILHEAD | EVENT_DETECTED | pos_export | units {'commuter_ebike': 1, 'gravel_road': 2, 'service_bay': 14}; event False None to None none; explains today: None |
| B02_TRAILHEAD | (photo) | whiteboard | {"transcription": "TRAILHEAD - SUPPLIER BOARD / Shimano brake shipment / delayed 5 days / 0 gravel builds available / until Monday / - call Reyes re: ETA", "constraint_detected": true, "constraint_summary": "Supply constraint: Shimano brake shipment delayed 5 days, leaving 0 gravel builds available until Monday.", "affected_categories": ["gravel_road"], "expected_direction": "none", "duration_days": 5, "ends_on_weekday": "Monday"} |
| B03_SUBURBIA | ACCEPTED | message_text | units {'commuter_ebike': 9, 'gravel_road': 0, 'service_bay': 16}; event False None to None none; explains today: None |
| B04_COASTAL | ACCEPTED | pos_export | units {'commuter_ebike': 2, 'gravel_road': 0, 'service_bay': 10}; event False None to None none; explains today: None |

Note for B01_DOWNTOWN (manager_note): 1 attempt(s), 0.0 s, thinking tokens 370, cached True

> Sun close at Downtown, numbers are in the POS export. Heads up for planning: Street fair closes our main parking lot next Tuesday through Thursday. On past street-fair days we did about half our usual business. Back to normal on Friday.

- `level_shift` on `commuter_ebike`, steps [[0, 2]]: a temporary negative level shift, occurring at 0 steps into the forecast window, returning to the previous baseline 3 steps into the forecast window, with a height about 37% of its recent level.
- `level_shift` on `gravel_road`, steps [[0, 2]]: a temporary negative level shift, occurring at 0 steps into the forecast window, returning to the previous baseline 3 steps into the forecast window, with a height about 0.08 of the context range.
- `level_shift` on `service_bay`, steps [[0, 2]]: a temporary negative level shift, occurring at 0 steps into the forecast window, returning to the previous baseline 3 steps into the forecast window, with a height about 37% of its recent level.

Note for B02_TRAILHEAD (manager_note): 1 attempt(s), 0.0 s, thinking tokens 165, cached True

> Trailhead Sun wrap, numbers in the export. Planning note: Factory gravel demo fleet arrives Saturday morning for our 2-day spring ride event. Last two demo weekends lifted our gravel sales roughly 50-60%.

- `level_shift` on `gravel_road`, steps [[4, 5]]: a temporary positive level shift, occurring at 4 steps into the forecast window, returning to the previous baseline 6 steps into the forecast window, with a height about 56% of its recent level.

Note for B02_TRAILHEAD (whiteboard_photo): 1 attempt(s), 25.3 s, thinking tokens 2000, cached False

> Shop whiteboard: TRAILHEAD - SUPPLIER BOARD / Shimano brake shipment / delayed 5 days / 0 gravel builds available / until Monday / - call Reyes re: ETA

- `level_shift` on `gravel_road`, steps [[0, 5]]: a temporary negative level shift, occurring at 0 steps into the forecast window, returning to the previous baseline 6 steps into the forecast window, with values at exactly 0 while it lasts.

| Branch | Category | Days moved (unsteered to steered median) | 14-day change |
|---|---|---|---|
| B01_DOWNTOWN | commuter_ebike | 06-16: 13 to 9, 06-17: 13 to 9, 06-18: 13 to 9, 06-19: 12 to 13, 06-22: 11 to 10, 06-25: 14 to 13, 06-27: 15 to 16 | -7.0% |
| B01_DOWNTOWN | gravel_road | 06-16: 1 to 0, 06-17: 1 to 0, 06-18: 1 to 0, 06-27: 2 to 1 | -30.8% |
| B01_DOWNTOWN | service_bay | 06-16: 23 to 16, 06-17: 23 to 15, 06-18: 22 to 16, 06-19: 21 to 20, 06-22: 24 to 25, 06-23: 24 to 23, 06-26: 21 to 20, 06-28: 11 to 10, 06-29: 24 to 25 | -8.0% |
| B02_TRAILHEAD | commuter_ebike | 06-18: 3 to 4, 06-20: 6 to 5, 06-21: 5 to 4, 06-25: 3 to 4, 06-27: 6 to 5 | -1.9% |
| B02_TRAILHEAD | gravel_road | 06-16: 1 to 0, 06-17: 1 to 0, 06-18: 2 to 0, 06-19: 3 to 0, 06-20: 5 to 0, 06-21: 4 to 0, 06-22: 1 to 2, 06-26: 4 to 3, 06-27: 5 to 4, 06-28: 5 to 4, 06-29: 2 to 1 | -51.4% |
| B02_TRAILHEAD | service_bay | 06-16: 10 to 11, 06-18: 12 to 13, 06-23: 10 to 11, 06-24: 9 to 10, 06-25: 12 to 13 | 2.7% |

Ops brief (numbers not found in the data bundle: none):

> Monday 2026-06-15: 5 reorder flags across 3 shops; 2 shops over mechanic capacity on the peak day; 3 event notes steering the forecast. The Shimano brake shipment delay at Trailhead Outpost compounds its already-thin gravel stock just as the spring ride demo event approaches next weekend.

1. Add a mechanic shift at Downtown Flagship: peak-day work orders are 28.0 against a mechanic capacity of 26, leaving the shop short on the busiest day. (cites: staffing.B01_DOWNTOWN)
2. Add a mechanic shift at Trailhead Outpost: peak-day work orders are 19.0 against a mechanic capacity of 18. (cites: staffing.B02_TRAILHEAD)
3. Place reorders at Trailhead Outpost for commuter e-bike (70 on hand vs expected demand of 60) and gravel road (38 on hand vs expected demand of 45); also reorder commuter e-bike at Eastside Family (85 on hand vs expected demand of 109) and at Harbor & Path for commuter e-bike (150 on hand vs expected demand of 146) and gravel road (12 on hand vs expected demand of 10). (cites: reorder.B02_TRAILHEAD.commuter_ebike, reorder.B02_TRAILHEAD.gravel_road, reorder.B03_SUBURBIA.commuter_ebike, reorder.B04_COASTAL.commuter_ebike, reorder.B04_COASTAL.gravel_road)
4. Call Reyes to confirm the Shimano brake shipment ETA at Trailhead Outpost; the whiteboard notes 0 gravel builds available until Monday with a 5-day delay running through 2026-06-21, the same window as the spring ride demo event. (cites: events.B02_TRAILHEAD_whiteboard, events.B02_TRAILHEAD_demo)

## Day 2026-06-16 (day_after)

| Branch | Status | Numbers from | What Qwen4 extracted |
|---|---|---|---|
| B01_DOWNTOWN | ACCEPTED | pos_export | units {'commuter_ebike': 12, 'gravel_road': 0, 'service_bay': 15}; event False None to None none; explains today: None |
| B02_TRAILHEAD | ACCEPTED | pos_export | units {'commuter_ebike': 1, 'gravel_road': 0, 'service_bay': 6}; event False None to None none; explains today: Group ride went out on time and the shop was busy after; manager reports no issues. |
| B03_SUBURBIA | ACCEPTED | message_text | units {'commuter_ebike': 7, 'gravel_road': 0, 'service_bay': 9}; event False None to None none; explains today: None |
| B04_COASTAL | ACCEPTED | pos_export | units {'commuter_ebike': 6, 'gravel_road': 0, 'service_bay': 10}; event False None to None none; explains today: No explanation provided. Manager reported rentals were steady and nothing to report. |

Note for B01_DOWNTOWN (manager_note): 1 attempt(s), 0.0 s, thinking tokens 370, cached True

> Sun close at Downtown, numbers are in the POS export. Heads up for planning: Street fair closes our main parking lot next Tuesday through Thursday. On past street-fair days we did about half our usual business. Back to normal on Friday.

- `level_shift` on `commuter_ebike`, steps [[-1, 1]]: a temporary negative level shift, occurring at 1 step before the forecast window, returning to the previous baseline 2 steps into the forecast window, with a height about 37% of its recent level.
- `level_shift` on `gravel_road`, steps [[-1, 1]]: a temporary negative level shift, occurring at 1 step before the forecast window, returning to the previous baseline 2 steps into the forecast window, with a height about 0.08 of the context range.
- `level_shift` on `service_bay`, steps [[-1, 1]]: a temporary negative level shift, occurring at 1 step before the forecast window, returning to the previous baseline 2 steps into the forecast window, with a height about 37% of its recent level.

Note for B02_TRAILHEAD (manager_note): 1 attempt(s), 0.0 s, thinking tokens 165, cached True

> Trailhead Sun wrap, numbers in the export. Planning note: Factory gravel demo fleet arrives Saturday morning for our 2-day spring ride event. Last two demo weekends lifted our gravel sales roughly 50-60%.

- `level_shift` on `gravel_road`, steps [[3, 4]]: a temporary positive level shift, occurring at 3 steps into the forecast window, returning to the previous baseline 5 steps into the forecast window, with a height about 56% of its recent level.

Note for B02_TRAILHEAD (whiteboard_photo): 1 attempt(s), 0.0 s, thinking tokens 2000, cached True

> Shop whiteboard: TRAILHEAD - SUPPLIER BOARD / Shimano brake shipment / delayed 5 days / 0 gravel builds available / until Monday / - call Reyes re: ETA

- `level_shift` on `gravel_road`, steps [[-1, 4]]: a temporary negative level shift, occurring at 1 step before the forecast window, returning to the previous baseline 5 steps into the forecast window, with values at exactly 0 while it lasts.

| Branch | Category | Days moved (unsteered to steered median) | 14-day change |
|---|---|---|---|
| B01_DOWNTOWN | commuter_ebike | 06-17: 13 to 10, 06-18: 13 to 10, 06-19: 11 to 13, 06-21: 5 to 7, 06-24: 13 to 14, 06-25: 13 to 14, 06-28: 9 to 8, 06-29: 10 to 11, 06-30: 10 to 12 | 1.2% |
| B01_DOWNTOWN | gravel_road | 06-17: 1 to 0, 06-18: 1 to 0 | -16.7% |
| B01_DOWNTOWN | service_bay | 06-17: 22 to 16, 06-18: 21 to 16, 06-20: 19 to 20, 06-21: 11 to 12, 06-22: 23 to 25, 06-23: 22 to 24, 06-24: 22 to 23, 06-25: 21 to 22, 06-26: 20 to 22, 06-27: 19 to 20, 06-28: 11 to 12, 06-29: 23 to 25, 06-30: 22 to 23 | 1.4% |
| B02_TRAILHEAD | commuter_ebike | 06-22: 2 to 3, 06-24: 2 to 3, 06-25: 3 to 4, 06-28: 5 to 4, 06-29: 2 to 3 | 6.5% |
| B02_TRAILHEAD | gravel_road | 06-17: 1 to 0, 06-18: 2 to 0, 06-19: 3 to 0, 06-20: 5 to 1, 06-21: 4 to 1, 06-22: 1 to 2, 06-29: 1 to 2 | -31.4% |
| B02_TRAILHEAD | service_bay | 06-19: 16 to 15, 06-23: 9 to 10, 06-26: 16 to 15, 06-29: 9 to 10, 06-30: 9 to 10 | 0.6% |

Ops brief (numbers not found in the data bundle: none):

> Tuesday 2026-06-16: 5 reorder flags across 3 shops; 1 shop over mechanic capacity on the peak day; 3 event notes steering the forecast. Downtown Flagship's service bay is over capacity for the peak day, and a street fair plus a delayed Shimano brake shipment are squeezing Trailhead Outpost's gravel pipeline just before a demo weekend.

1. Add a relief mechanic at Downtown Flagship: peak-day work orders are at 27 (p90 of 32) against a mechanic capacity of 26, leaving no headroom. (cites: staffing.B01_DOWNTOWN)
2. Place a combined gravel-road reorder for Trailhead Outpost (38 on hand vs expected demand of 41, p90 of 60) and Harbor & Path (12 on hand vs expected demand of 10, p90 of 17), noting that a Shimano brake shipment is delayed 5 days at Trailhead Outpost. (cites: reorder.B02_TRAILHEAD.gravel_road, reorder.B04_COASTAL.gravel_road, events.B02_TRAILHEAD)
3. Reorder commuter e-bikes at Eastside Family (85 on hand vs expected demand of 101, p90 of 136) and Harbor & Path (150 on hand vs expected demand of 137, p90 of 174). (cites: reorder.B03_SUBURBIA.commuter_ebike, reorder.B04_COASTAL.commuter_ebike)
4. Reorder commuter e-bikes at Trailhead Outpost (70 on hand vs expected demand of 56, p90 of 78) ahead of the spring ride demo event on 2026-06-20 to 2026-06-21, which historically lifts gravel sales by 50-60%. (cites: reorder.B02_TRAILHEAD.commuter_ebike, events.B02_TRAILHEAD)
