# End-to-end verification: three simulated days through the real pipeline

Run 2026-12-05T18:48:10. 21 of 23 checks passed. Wall time 190.4 s. Cloud calls: 0 (endpoints called: http://127.0.0.1:8082, http://127.0.0.1:8081/v1).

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
| 3 street-fair note bends Downtown Tue-Thu down | PASS | days lowered: [('2026-06-16', 13.0, 0.0), ('2026-06-17', 14.0, 0.0), ('2026-06-18', 13.0, 1.0)]; 14-day delta -30.3% |
| 3b demo-fleet note was detected, dated and translated | PASS | statements for Trailhead: [('level_shift', 'gravel_road', [[5, 6]])] |
| 3d translation needed no retries and stayed under 60 s per note | PASS | 2 notes, 2 LLM calls, seconds per note [29.5, 9.6] |
| 3c routine Eastside note produced no event | PASS | notes sent to the translator: ['B01_DOWNTOWN', 'B02_TRAILHEAD'] |
| 4 sum and max aggregates valid | PASS | 24 rows; Trailhead gravel 14-day total p10/p50/p90 = 28/41/59; Downtown service 7-day peak = 23/27/31 |
| 5 whiteboard photo read | PASS | transcription: 'TRAILHEAD - SUPPLIER BOARD\nShimano brake shipment\ndelayed 5 days\n0 gravel builds available\nuntil Monday\n- call Reyes re: ETA'; categories ['gravel_road']; direction none; days 0 |
| 5b the photo's constraint reached the forecast (gravel builds cut to at most half until Monday) | PASS | Trailhead gravel, 16 to 21 June: unsteered median total 16, steered 0; per day [('06-16', 1.0, 0.0), ('06-17', 1.0, 0.0), ('06-18', 2.0, 0.0), ('06-19', 3.0, 0.0), ('06-20', 5.0, 0.0), ('06-21', 4.0, 0.0)] |
| 5c every note translated in one call, each under 60 s | PASS | 3 notes, 1 LLM calls, seconds per note [0.0, 0.0, 6.4] |
| 9 the announced street fair plays out in the simulated sales and is not raised as an anomaly | FAIL | Downtown actuals on 2026-06-16: {'commuter_ebike': 12.0, 'gravel_road': 0.0, 'service_bay': 15.0}; expected by the steered forecast, would have been flagged by numbers-only: [('service_bay', 15.0, 'steered p50 12', 'numbers-only 5% floor 17')]; Downtown anomaly flags: 1 |
| 9b the whiteboard limit plays out (no gravel builds sold at Trailhead) without an anomaly flag | PASS | Trailhead gravel sold 0; flags for it: [] |
| 9c day 4 needs no LLM translation at all (every active note is carried forward) | PASS | 3 active notes, 0 LLM calls, 3 carried; translate stage 48 ms; whole day 28.2 s |
| 7 unchanged notes are carried forward by arithmetic, with no LLM call | PASS | day 3: 3 notes, 1 LLM call(s); carried: [('B01_DOWNTOWN', {'shift_days': 1, 'statements_past_and_dropped': 0, 'translated_on': '2026-06-14'}), ('B02_TRAILHEAD', {'shift_days': 1, 'statements_past_and_dropped': 0, 'translated_on': '2026-06-14'})] |
| 7b a carried note keeps exactly the size it was first given | PASS | day 2: ['with a height about 0.45 of the context range./commuter_ebike', 'with a height about 0.45 of the context range./gravel_road', 'with a height about 0.45 of the context range./service_bay']; day 3: ['with a height about 0.45 of the context range./commuter_ebike', 'with a height about 0.45 of the context range./gravel_road', 'with a height about 0.45 of the context range./service_bay'] |
| 7c the carried street fair sits on steps 0 to 2 on day 3 (Tue to Thu) | FAIL | episodes [[[0, 3]], [[0, 3]], [[0, 3]]] |
| 8 ops-brief counts match the computed counts and no number is spelled out | PASS | count problems per day: {'chaos': [], 'steering': [], 'whiteboard': [], 'day_after': []}; attempts per day: {'chaos': 1, 'steering': 1, 'whiteboard': 1, 'day_after': 1}; counts: {'chaos': {'shops_total': 4, 'missing_report_count': 1, 'quarantined_entry_count': 1, 'out_of_band_alert_count': 2, 'reorder_flag_count': 5, 'shops_with_a_reorder_flag_count': 3, 'over_capacity_shop_count': 1, 'under_capacity_shop_count': 3, 'active_event_note_count': 0}, 'steering': {'shops_total': 4, 'missing_report_count': 0, 'quarantined_entry_count': 0, 'out_of_band_alert_count': 0, 'reorder_flag_count': 5, 'shops_with_a_reorder_flag_count': 3, 'over_capacity_shop_count': 2, 'under_capacity_shop_count': 2, 'active_event_note_count': 2}, 'whiteboard': {'shops_total': 4, 'missing_report_count': 0, 'quarantined_entry_count': 0, 'out_of_band_alert_count': 0, 'reorder_flag_count': 5, 'shops_with_a_reorder_flag_count': 3, 'over_capacity_shop_count': 2, 'under_capacity_shop_count': 2, 'active_event_note_count': 3}, 'day_after': {'shops_total': 4, 'missing_report_count': 0, 'quarantined_entry_count': 0, 'out_of_band_alert_count': 1, 'reorder_flag_count': 5, 'shops_with_a_reorder_flag_count': 3, 'over_capacity_shop_count': 1, 'under_capacity_shop_count': 3, 'active_event_note_count': 3}} |

## Observations (reported, not part of the pass count)

| Observation | Held this run | Evidence |
|---|---|---|
| demo-fleet note lifts Trailhead gravel by at least one unit that weekend | no | days raised: [] (a stated 50-60% lift on a series that sells 1 to 5 a day; Chronos-3 damps it, see docs/translator_bench_qwen4_low_stability.md) |
| every day with a shop over mechanic capacity has a mechanic staffing action, written by Qwen4 | yes | staffing action written by, per day: {'chaos': 'qwen4', 'steering': 'qwen4', 'whiteboard': 'qwen4', 'day_after': 'qwen4'}; shops over capacity per day: {'chaos': ['B01_DOWNTOWN'], 'steering': ['B01_DOWNTOWN', 'B02_TRAILHEAD'], 'whiteboard': ['B01_DOWNTOWN', 'B02_TRAILHEAD'], 'day_after': ['B01_DOWNTOWN']}; brief attempts per day: {'chaos': 1, 'steering': 1, 'whiteboard': 1, 'day_after': 1} |

Second reads this run (the two-read rule for parsing): {"chaos": [{"branch_id": "B02_TRAILHEAD", "reads": 2, "first_read_problems": ["gives a direction for an event it says does not exist"], "used": "first"}], "steering": [{"branch_id": "B02_TRAILHEAD", "reads": 2, "first_read_problems": ["gives a direction for an event it says does not exist"], "used": "second"}], "whiteboard": [], "day_after": []}

## Time per stage (seconds)

| Day | Preset | Feed | Qwen4 parse | Python guard | Qwen4 translate | Chronos-3 | Qwen4 brief | Total |
|---|---|---|---|---|---|---|---|---|
| 2026-06-13 | chaos | 0.2 | 22.6 | 0.2 | 0.1 | 2.1 | 6.8 | 33.2 |
| 2026-06-14 | steering | 0.2 | 22.2 | 0.2 | 40.6 | 4.7 | 14.0 | 83.5 |
| 2026-06-15 | whiteboard | 0.2 | 22.7 | 0.2 | 6.5 | 3.2 | 8.7 | 42.5 |
| 2026-06-16 | day_after | 0.2 | 15.9 | 0.2 | 0.0 | 3.1 | 7.6 | 28.2 |

Chronos-3 calls inside the forecast stage (ms): chaos: {'baseline': 811, 'sum14': 277, 'max7': 258, 'backtest': 535}; steering: {'baseline': 737, 'steered': 480, 'baseline_no_cross_learning': 741, 'sum14': 355, 'max7': 385, 'backtest': 705}; whiteboard: {'baseline': 530, 'steered': 386, 'baseline_no_cross_learning': 489, 'sum14': 266, 'max7': 265, 'backtest': 502}; day_after: {'baseline': 700, 'steered': 361, 'baseline_no_cross_learning': 536, 'sum14': 247, 'max7': 272, 'backtest': 512}

GPU memory at the end: GPU 0 11735 of 24576 MiB, GPU 1 22874 of 24576 MiB

## Day 2026-06-13 (chaos)

| Branch | Status | Numbers from | What Qwen4 extracted |
|---|---|---|---|
| B01_DOWNTOWN | ACCEPTED | pos_export | units {'commuter_ebike': 17, 'gravel_road': 0, 'service_bay': 14}; event False None to None none; explains today: Steady walk-in traffic, nothing unusual to flag. |
| B02_TRAILHEAD | ACCEPTED | pos_export | units {'commuter_ebike': 1, 'gravel_road': 1, 'service_bay': 5}; event False None to None down; explains today: County closed the canyon access road at 9am after an overnight washout, so almost nobody could get up to the shop. |
| B03_SUBURBIA | QUARANTINED_TYPO | message_text | units {'commuter_ebike': 42, 'gravel_road': 3, 'service_bay': 15}; event False None to None none; explains today: None |
| B04_COASTAL | MISSING_REPORT | none | units {'commuter_ebike': None, 'gravel_road': None, 'service_bay': None}; event False None to None none; explains today: None |

Out-of-band today: B02_TRAILHEAD commuter_ebike actual 1 vs 5% floor 3 (median 7); B02_TRAILHEAD service_bay actual 5 vs 5% floor 12 (median 17)

Ops brief (numbers not found in the data bundle: none):

> Saturday 2026-06-13: 5 reorder flags across 3 shops; 1 shop over mechanic capacity on the peak day; 1 report missing; 1 entry quarantined; 2 out-of-band alerts. The canyon road closure at Trailhead Outpost depressed both commuter e-bike and service-bay traffic well below the forecast band, but the road reopening should restore normal demand and the commuter e-bike stock there is already flagged for reorder.

1. Downtown Flagship is over mechanic capacity on the peak day: add a relief mechanic so capacity covers the expected 27 work orders (p90 of 31) against the current capacity of 26. (cites: staffing.B01_DOWNTOWN)
2. Place grouped reorders for commuter e-bikes at Trailhead Outpost (70 on hand against expected demand of 62), Eastside Family (85 on hand against expected demand of 102), and Harbor & Path (150 on hand against expected demand of 143). (cites: reorder.B02_TRAILHEAD.commuter_ebike, reorder.B03_SUBURBIA.commuter_ebike, reorder.B04_COASTAL.commuter_ebike)
3. Reorder gravel road at Trailhead Outpost (38 on hand against expected demand of 39) and at Harbor & Path (12 on hand against expected demand of 10); confirm Harbor & Path's sales report arrives tonight before locking quantities. (cites: reorder.B02_TRAILHEAD.gravel_road, reorder.B04_COASTAL.gravel_road, alerts.B04_COASTAL)
4. Investigate the quarantined commuter e-bike entry at Eastside Family: the reported value of 42 is more than 3× the same-weekday median of 10 and needs correction or confirmation before it feeds the forecast. (cites: alerts.B03_SUBURBIA)

## Day 2026-06-14 (steering)

| Branch | Status | Numbers from | What Qwen4 extracted |
|---|---|---|---|
| B01_DOWNTOWN | EVENT_DETECTED | pos_export | units {'commuter_ebike': 8, 'gravel_road': 2, 'service_bay': 10}; event True 2026-06-16 to 2026-06-19 down; explains today: None |
| B02_TRAILHEAD | EVENT_DETECTED | pos_export | units {'commuter_ebike': 3, 'gravel_road': 7, 'service_bay': 16}; event True 2026-06-20 to 2026-06-21 up; explains today: None |
| B03_SUBURBIA | ACCEPTED | message_text | units {'commuter_ebike': 7, 'gravel_road': 2, 'service_bay': 7}; event False None to None none; explains today: None |
| B04_COASTAL | ACCEPTED | pos_export | units {'commuter_ebike': 18, 'gravel_road': 2, 'service_bay': 13}; event False None to None none; explains today: Manager mentions breezy conditions on the path and steady rentals, but provides no specific explanation for the sales figures. POS export is the sole source of numbers. |

Note for B01_DOWNTOWN (manager_note): 1 attempt(s), 29.5 s, thinking tokens 2000, cached False

> Sun close at Downtown, numbers are in the POS export. Heads up for planning: Street fair closes our main parking lot next Tuesday through Thursday; past street fairs cut foot traffic roughly 40 to 50% until Friday.

- `level_shift` on `commuter_ebike`, steps [[1, 4]]: a temporary negative level shift, occurring at 1 step into the forecast window, returning to the previous baseline 5 steps into the forecast window, with a height about 0.45 of the context range.
- `level_shift` on `gravel_road`, steps [[1, 4]]: a temporary negative level shift, occurring at 1 step into the forecast window, returning to the previous baseline 5 steps into the forecast window, with a height about 0.45 of the context range.
- `level_shift` on `service_bay`, steps [[1, 4]]: a temporary negative level shift, occurring at 1 step into the forecast window, returning to the previous baseline 5 steps into the forecast window, with a height about 0.45 of the context range.

Note for B02_TRAILHEAD (manager_note): 1 attempt(s), 9.6 s, thinking tokens 557, cached False

> Trailhead Sun wrap, numbers in the export. Planning note: Factory gravel demo fleet arrives Saturday morning for our 2-day spring ride event. Last two demo weekends lifted our gravel sales roughly 50-60%.

- `level_shift` on `gravel_road`, steps [[5, 6]]: a temporary positive level shift, occurring at 5 steps into the forecast window, returning to the previous baseline 7 steps into the forecast window, with a height about 0.13 of the context range.

| Branch | Category | Days moved (unsteered to steered median) | 14-day change |
|---|---|---|---|
| B01_DOWNTOWN | commuter_ebike | 06-16: 13 to 0, 06-17: 14 to 0, 06-18: 13 to 1, 06-19: 12 to 0, 06-20: 16 to 15, 06-21: 6 to 8, 06-24: 14 to 13, 06-25: 14 to 13, 06-26: 14 to 13, 06-27: 16 to 15, 06-28: 8 to 9 | -30.3% |
| B01_DOWNTOWN | gravel_road | 06-16: 1 to 0, 06-17: 1 to 0, 06-18: 1 to 0, 06-19: 1 to 0, 06-27: 2 to 1 | -38.5% |
| B01_DOWNTOWN | service_bay | 06-15: 24 to 23, 06-16: 23 to 10, 06-17: 23 to 10, 06-18: 22 to 10, 06-19: 21 to 8, 06-22: 24 to 23, 06-23: 23 to 22, 06-24: 23 to 22, 06-25: 22 to 21, 06-26: 21 to 20, 06-28: 11 to 10 | -20.3% |
| B02_TRAILHEAD | commuter_ebike | 06-18: 3 to 4, 06-20: 5 to 6, 06-21: 4 to 5, 06-22: 2 to 3, 06-23: 2 to 3, 06-25: 3 to 4 | 12.0% |
| B02_TRAILHEAD | gravel_road | 06-19: 3 to 4, 06-26: 3 to 4 | 5.9% |
| B02_TRAILHEAD | service_bay | 06-16: 9 to 10, 06-19: 15 to 16, 06-23: 9 to 10 | 1.7% |

Ops brief (numbers not found in the data bundle: none):

> Sunday 2026-06-14: 5 reorder flags across 3 shops; 2 shops over mechanic capacity on the peak day; 2 event notes steering the forecast. The Downtown Flagship service bay faces a sharp drop mid-week from a street fair closing the parking lot, while Trailhead Outpost should prepare for a gravel sales surge during the spring ride event next weekend.

1. Add a relief mechanic at Downtown Flagship: peak-day work orders of 27.0 (p50) and 31.0 (p90) exceed the mechanic capacity of 26. (cites: staffing.B01_DOWNTOWN)
2. Add a relief mechanic at Trailhead Outpost: peak-day work orders of 19.0 (p50) and 23.0 (p90) exceed the mechanic capacity of 18. (cites: staffing.B02_TRAILHEAD)
3. Reorder commuter e-bikes and gravel road bikes at Trailhead Outpost: commuter e-bikes have 70 on hand against an expected demand of 59 (p50) and 80 (p90); gravel road has 38 on hand against an expected demand of 41 (p50) and 59 (p90). (cites: reorder.B02_TRAILHEAD.commuter_ebike, reorder.B02_TRAILHEAD.gravel_road)
4. Reorder commuter e-bikes at Eastside Family (85 on hand vs. expected demand of 100 p50 and 132 p90) and at Harbor & Path (150 on hand vs. expected demand of 149 p50 and 187 p90; gravel road 12 on hand vs. expected demand of 10 p50 and 18 p90). (cites: reorder.B03_SUBURBIA.commuter_ebike, reorder.B04_COASTAL.commuter_ebike, reorder.B04_COASTAL.gravel_road)

## Day 2026-06-15 (whiteboard)

| Branch | Status | Numbers from | What Qwen4 extracted |
|---|---|---|---|
| B01_DOWNTOWN | ACCEPTED | pos_export | units {'commuter_ebike': 11, 'gravel_road': 3, 'service_bay': 26}; event False None to None none; explains today: Steady walk-in traffic, nothing unusual to flag. |
| B02_TRAILHEAD | EVENT_DETECTED | pos_export | units {'commuter_ebike': 1, 'gravel_road': 2, 'service_bay': 14}; event False None to None none; explains today: No explanation given in the manager message. A supplier update is mentioned as being on the whiteboard with a photo attached, but its contents are not described in the text. |
| B02_TRAILHEAD | (photo) | whiteboard | {"transcription": "TRAILHEAD - SUPPLIER BOARD / Shimano brake shipment / delayed 5 days / 0 gravel builds available / until Monday / - call Reyes re: ETA", "constraint_detected": true, "constraint_summary": "A delayed Shimano brake shipment (5 days) means 0 gravel builds are available until Monday \u2014 a supply constraint on incoming components. Action: call Reyes for the ETA.", "affected_categories": ["gravel_road"], "expected_direction": "none", "duration_days": 0, "ends_on_weekday": "Monday"} |
| B03_SUBURBIA | ACCEPTED | message_text | units {'commuter_ebike': 9, 'gravel_road': 0, 'service_bay': 16}; event False None to None none; explains today: None |
| B04_COASTAL | ACCEPTED | pos_export | units {'commuter_ebike': 2, 'gravel_road': 0, 'service_bay': 10}; event False None to None none; explains today: None |

Note for B01_DOWNTOWN (manager_note): 1 attempt(s), 0.0 s, thinking tokens 2000, cached True

> Sun close at Downtown, numbers are in the POS export. Heads up for planning: Street fair closes our main parking lot next Tuesday through Thursday; past street fairs cut foot traffic roughly 40 to 50% until Friday.

- `level_shift` on `commuter_ebike`, steps [[0, 3]]: a temporary negative level shift, occurring at 0 steps into the forecast window, returning to the previous baseline 4 steps into the forecast window, with a height about 0.45 of the context range.
- `level_shift` on `gravel_road`, steps [[0, 3]]: a temporary negative level shift, occurring at 0 steps into the forecast window, returning to the previous baseline 4 steps into the forecast window, with a height about 0.45 of the context range.
- `level_shift` on `service_bay`, steps [[0, 3]]: a temporary negative level shift, occurring at 0 steps into the forecast window, returning to the previous baseline 4 steps into the forecast window, with a height about 0.45 of the context range.

Note for B02_TRAILHEAD (manager_note): 1 attempt(s), 0.0 s, thinking tokens 557, cached True

> Trailhead Sun wrap, numbers in the export. Planning note: Factory gravel demo fleet arrives Saturday morning for our 2-day spring ride event. Last two demo weekends lifted our gravel sales roughly 50-60%.

- `level_shift` on `gravel_road`, steps [[4, 5]]: a temporary positive level shift, occurring at 4 steps into the forecast window, returning to the previous baseline 6 steps into the forecast window, with a height about 0.13 of the context range.

Note for B02_TRAILHEAD (whiteboard_photo): 1 attempt(s), 6.4 s, thinking tokens 239, cached False

> Shop whiteboard: TRAILHEAD - SUPPLIER BOARD / Shimano brake shipment / delayed 5 days / 0 gravel builds available / until Monday / - call Reyes re: ETA

- `level_shift` on `gravel_road`, steps [[0, 5]]: a temporary negative level shift, occurring at 0 steps into the forecast window, returning to the previous baseline 6 steps into the forecast window, with values at exactly 0 while it lasts.

| Branch | Category | Days moved (unsteered to steered median) | 14-day change |
|---|---|---|---|
| B01_DOWNTOWN | commuter_ebike | 06-16: 13 to 1, 06-17: 13 to 1, 06-18: 13 to 1, 06-19: 12 to 0, 06-21: 6 to 7, 06-26: 14 to 13 | -27.9% |
| B01_DOWNTOWN | gravel_road | 06-16: 1 to 0, 06-17: 1 to 0, 06-18: 1 to 0, 06-19: 1 to 0, 06-22: 0 to 1, 06-27: 2 to 1 | -30.8% |
| B01_DOWNTOWN | service_bay | 06-16: 23 to 12, 06-17: 23 to 11, 06-18: 22 to 11, 06-19: 21 to 9, 06-20: 19 to 20, 06-22: 24 to 25, 06-23: 24 to 23, 06-26: 21 to 20, 06-29: 24 to 25 | -15.7% |
| B02_TRAILHEAD | commuter_ebike | 06-18: 3 to 4, 06-20: 6 to 5, 06-21: 5 to 4, 06-25: 3 to 4, 06-27: 6 to 5 | -1.9% |
| B02_TRAILHEAD | gravel_road | 06-16: 1 to 0, 06-17: 1 to 0, 06-18: 2 to 0, 06-19: 3 to 0, 06-20: 5 to 0, 06-21: 4 to 0, 06-22: 1 to 2, 06-26: 4 to 3, 06-27: 5 to 4, 06-28: 5 to 4 | -48.6% |
| B02_TRAILHEAD | service_bay | 06-16: 10 to 11, 06-18: 12 to 13, 06-23: 10 to 11, 06-24: 9 to 10, 06-25: 12 to 13 | 2.7% |

Ops brief (numbers not found in the data bundle: [31.0]):

> Monday 2026-06-15: 5 reorder flags across 3 shops; 2 shops over mechanic capacity on the peak day; 3 event notes steering the forecast. The Downtown Flagship street fair (June 16–19) is depressing commuter e-bike and gravel forecasts by roughly 28–31%, while the Trailhead Outpost Shimano brake delay through June 21 threatens gravel builds just as a factory demo event is expected to lift gravel sales 50–60%.

1. Add mechanic coverage at Downtown Flagship, where peak-day work orders are 28 against a mechanic capacity of 26, and at Trailhead Outpost, where peak-day work orders are 19 against a mechanic capacity of 18. (cites: staffing.B01_DOWNTOWN, staffing.B02_TRAILHEAD)
2. Add mechanic coverage at Trailhead Outpost, where peak-day work orders are 19 against a mechanic capacity of 18, especially given the Shimano brake delay keeping builds at 0 until Monday June 16. (cites: staffing.B02_TRAILHEAD, events)
3. Place reorders for commuter e-bike at Trailhead Outpost (70 on hand vs expected demand of 60), Eastside Family (85 on hand vs expected demand of 109), and Harbor & Path (150 on hand vs expected demand of 146); also reorder gravel road at Harbor & Path (12 on hand vs expected demand of 10) and Trailhead Outpost (38 on hand vs expected demand of 45). (cites: reorder.B02_TRAILHEAD.commuter_ebike, reorder.B03_SUBURBIA.commuter_ebike, reorder.B04_COASTAL.commuter_ebike, reorder.B04_COASTAL.gravel_road, reorder.B02_TRAILHEAD.gravel_road)
4. Call Reyes at Trailhead Outpost to confirm the Shimano brake shipment ETA, which is delayed 5 days and blocks all gravel builds through June 21 — the same window as the factory demo fleet arriving June 20 for the spring ride event expected to boost gravel sales 50–60%. (cites: events)

## Day 2026-06-16 (day_after)

| Branch | Status | Numbers from | What Qwen4 extracted |
|---|---|---|---|
| B01_DOWNTOWN | ACCEPTED | pos_export | units {'commuter_ebike': 12, 'gravel_road': 0, 'service_bay': 15}; event False None to None none; explains today: Manager reports steady walk-in traffic with nothing unusual to flag. |
| B02_TRAILHEAD | ACCEPTED | pos_export | units {'commuter_ebike': 1, 'gravel_road': 0, 'service_bay': 6}; event False None to None none; explains today: Group ride went out on time, shop was busy after. |
| B03_SUBURBIA | ACCEPTED | message_text | units {'commuter_ebike': 7, 'gravel_road': 0, 'service_bay': 9}; event False None to None none; explains today: None |
| B04_COASTAL | ACCEPTED | pos_export | units {'commuter_ebike': 6, 'gravel_road': 0, 'service_bay': 10}; event False None to None none; explains today: Nothing to report |

Out-of-band today: B01_DOWNTOWN commuter_ebike actual 12 vs 5% floor 0 (median 1)

Note for B01_DOWNTOWN (manager_note): 1 attempt(s), 0.0 s, thinking tokens 2000, cached True

> Sun close at Downtown, numbers are in the POS export. Heads up for planning: Street fair closes our main parking lot next Tuesday through Thursday; past street fairs cut foot traffic roughly 40 to 50% until Friday.

- `level_shift` on `commuter_ebike`, steps [[-1, 2]]: a temporary negative level shift, occurring at 1 step before the forecast window, returning to the previous baseline 3 steps into the forecast window, with a height about 0.45 of the context range.
- `level_shift` on `gravel_road`, steps [[-1, 2]]: a temporary negative level shift, occurring at 1 step before the forecast window, returning to the previous baseline 3 steps into the forecast window, with a height about 0.45 of the context range.
- `level_shift` on `service_bay`, steps [[-1, 2]]: a temporary negative level shift, occurring at 1 step before the forecast window, returning to the previous baseline 3 steps into the forecast window, with a height about 0.45 of the context range.

Note for B02_TRAILHEAD (manager_note): 1 attempt(s), 0.0 s, thinking tokens 557, cached True

> Trailhead Sun wrap, numbers in the export. Planning note: Factory gravel demo fleet arrives Saturday morning for our 2-day spring ride event. Last two demo weekends lifted our gravel sales roughly 50-60%.

- `level_shift` on `gravel_road`, steps [[3, 4]]: a temporary positive level shift, occurring at 3 steps into the forecast window, returning to the previous baseline 5 steps into the forecast window, with a height about 0.13 of the context range.

Note for B02_TRAILHEAD (whiteboard_photo): 1 attempt(s), 0.0 s, thinking tokens 239, cached True

> Shop whiteboard: TRAILHEAD - SUPPLIER BOARD / Shimano brake shipment / delayed 5 days / 0 gravel builds available / until Monday / - call Reyes re: ETA

- `level_shift` on `gravel_road`, steps [[-1, 4]]: a temporary negative level shift, occurring at 1 step before the forecast window, returning to the previous baseline 5 steps into the forecast window, with values at exactly 0 while it lasts.

| Branch | Category | Days moved (unsteered to steered median) | 14-day change |
|---|---|---|---|
| B01_DOWNTOWN | commuter_ebike | 06-17: 13 to 7, 06-18: 13 to 6, 06-19: 11 to 5, 06-21: 5 to 7, 06-24: 13 to 14, 06-25: 13 to 14, 06-27: 15 to 16, 06-28: 9 to 8, 06-29: 10 to 12, 06-30: 10 to 12 | -6.7% |
| B01_DOWNTOWN | gravel_road | 06-17: 1 to 0, 06-18: 1 to 0, 06-19: 1 to 0, 06-22: 0 to 1, 06-29: 0 to 1 | -8.3% |
| B01_DOWNTOWN | service_bay | 06-17: 22 to 14, 06-18: 21 to 13, 06-19: 20 to 12, 06-21: 11 to 12, 06-22: 23 to 25, 06-23: 22 to 24, 06-24: 22 to 24, 06-25: 21 to 23, 06-26: 20 to 22, 06-27: 19 to 20, 06-28: 11 to 12, 06-29: 23 to 26, 06-30: 22 to 23 | -2.5% |
| B02_TRAILHEAD | commuter_ebike | 06-22: 2 to 3, 06-24: 2 to 3, 06-25: 3 to 4, 06-28: 5 to 4, 06-29: 2 to 3 | 6.5% |
| B02_TRAILHEAD | gravel_road | 06-17: 1 to 0, 06-18: 2 to 0, 06-19: 3 to 0, 06-20: 5 to 1, 06-21: 4 to 1, 06-24: 1 to 2, 06-26: 4 to 3, 06-29: 1 to 2 | -34.3% |
| B02_TRAILHEAD | service_bay | 06-19: 16 to 15, 06-23: 9 to 10, 06-26: 16 to 15, 06-29: 9 to 10, 06-30: 9 to 10 | 0.6% |

Ops brief (numbers not found in the data bundle: none):

> Tuesday 2026-06-16: 5 reorder flags across 3 shops; 1 shop over mechanic capacity on the peak day; 1 out-of-band alert; 3 event notes steering the forecast. Downtown Flagship faces a street fair cutting foot traffic through Thursday while also exceeding its mechanic capacity on the peak day, and Trailhead Outpost is blocked from gravel builds until Monday by a delayed Shimano brake shipment.

1. Add a float mechanic at Downtown Flagship: peak-day work orders of 27 exceed the current mechanic capacity of 26. (cites: staffing.B01_DOWNTOWN)
2. Place reorders for commuter e-bikes at Trailhead Outpost (70 on hand, expected demand of 56), Eastside Family (85 on hand, expected demand of 101), and Harbor & Path (150 on hand, expected demand of 137). (cites: reorder.B02_TRAILHEAD.commuter_ebike, reorder.B03_SUBURBIA.commuter_ebike, reorder.B04_COASTAL.commuter_ebike)
3. Reorder gravel road stock at Trailhead Outpost (38 on hand, expected demand of 41) and Harbor & Path (12 on hand, expected demand of 10), noting that Trailhead's Shimano brake shipment is delayed 5 days with 0 gravel builds available until Monday. (cites: reorder.B02_TRAILHEAD.gravel_road, reorder.B04_COASTAL.gravel_road)
4. Investigate the out-of-band high anomaly at Downtown Flagship for commuter e-bikes: actual of 12 against a steered forecast p95 of 10, with the manager reporting steady walk-in traffic and nothing unusual to flag. (cites: anomalies.B01_DOWNTOWN.commuter_ebike)
