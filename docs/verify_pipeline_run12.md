# End-to-end verification: three simulated days through the real pipeline

Run 2026-12-05T12:39:59. 23 of 23 checks passed. Wall time 153.8 s. Cloud calls: 0 (endpoints called: http://127.0.0.1:8082, http://127.0.0.1:8081/v1).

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
| 3d translation needed no retries and stayed under 60 s per note | PASS | 2 notes, 2 LLM calls, seconds per note [12.4, 11.4] |
| 3c routine Eastside note produced no event | PASS | notes sent to the translator: ['B01_DOWNTOWN', 'B02_TRAILHEAD'] |
| 4 sum and max aggregates valid | PASS | 24 rows; Trailhead gravel 14-day total p10/p50/p90 = 28/41/59; Downtown service 7-day peak = 23/27/31 |
| 5 whiteboard photo read | PASS | transcription: 'TRAILHEAD - SUPPLIER BOARD\nShimano brake shipment\ndelayed 5 days\n0 gravel builds available\nuntil Monday\n- call Reyes re: ETA'; categories ['gravel_road']; direction down; days 5 |
| 5b the photo's constraint reached the forecast (gravel builds cut to at most half until Monday) | PASS | Trailhead gravel, 16 to 21 June: unsteered median total 16, steered 0; per day [('06-16', 1.0, 0.0), ('06-17', 1.0, 0.0), ('06-18', 2.0, 0.0), ('06-19', 3.0, 0.0), ('06-20', 5.0, 0.0), ('06-21', 4.0, 0.0)] |
| 5c every note translated in one call, each under 60 s | PASS | 3 notes, 1 LLM calls, seconds per note [0.0, 0.0, 7.6] |
| 9 the announced street fair plays out in the simulated sales and is not raised as an anomaly | PASS | Downtown actuals on 2026-06-16: {'commuter_ebike': 12.0, 'gravel_road': 0.0, 'service_bay': 15.0}; expected by the steered forecast, would have been flagged by numbers-only: [('service_bay', 15.0, 'steered p50 16', 'numbers-only 5% floor 17')]; Downtown anomaly flags: 0 |
| 9b the whiteboard limit plays out (no gravel builds sold at Trailhead) without an anomaly flag | PASS | Trailhead gravel sold 0; flags for it: [] |
| 9c day 4 needs no LLM translation at all (every active note is carried forward) | PASS | 3 active notes, 0 LLM calls, 3 carried; translate stage 51 ms; whole day 26.9 s |
| 7 unchanged notes are carried forward by arithmetic, with no LLM call | PASS | day 3: 3 notes, 1 LLM call(s); carried: [('B01_DOWNTOWN', {'shift_days': 1, 'statements_past_and_dropped': 0, 'translated_on': '2026-06-14'}), ('B02_TRAILHEAD', {'shift_days': 1, 'statements_past_and_dropped': 0, 'translated_on': '2026-06-14'})] |
| 7b a carried note keeps exactly the size it was first given | PASS | day 2: ['with a height about 0.10 of the context range./gravel_road', 'with a height about 0.21 of the context range./commuter_ebike', 'with a height about 0.33 of the context range./service_bay']; day 3: ['with a height about 0.10 of the context range./gravel_road', 'with a height about 0.21 of the context range./commuter_ebike', 'with a height about 0.33 of the context range./service_bay'] |
| 7c the carried street fair sits on steps 0 to 2 on day 3 (Tue to Thu) | PASS | episodes [[[0, 2]], [[0, 2]], [[0, 2]]] |
| 8 ops-brief counts match the computed counts and no number is spelled out | PASS | count problems per day: {'chaos': [], 'steering': [], 'whiteboard': [], 'day_after': []}; attempts per day: {'chaos': 1, 'steering': 1, 'whiteboard': 1, 'day_after': 1}; counts: {'chaos': {'shops_total': 4, 'missing_report_count': 1, 'quarantined_entry_count': 1, 'out_of_band_alert_count': 2, 'reorder_flag_count': 5, 'shops_with_a_reorder_flag_count': 3, 'over_capacity_shop_count': 1, 'under_capacity_shop_count': 3, 'active_event_note_count': 0}, 'steering': {'shops_total': 4, 'missing_report_count': 0, 'quarantined_entry_count': 0, 'out_of_band_alert_count': 0, 'reorder_flag_count': 5, 'shops_with_a_reorder_flag_count': 3, 'over_capacity_shop_count': 2, 'under_capacity_shop_count': 2, 'active_event_note_count': 2}, 'whiteboard': {'shops_total': 4, 'missing_report_count': 0, 'quarantined_entry_count': 0, 'out_of_band_alert_count': 0, 'reorder_flag_count': 5, 'shops_with_a_reorder_flag_count': 3, 'over_capacity_shop_count': 2, 'under_capacity_shop_count': 2, 'active_event_note_count': 3}, 'day_after': {'shops_total': 4, 'missing_report_count': 0, 'quarantined_entry_count': 0, 'out_of_band_alert_count': 0, 'reorder_flag_count': 5, 'shops_with_a_reorder_flag_count': 3, 'over_capacity_shop_count': 1, 'under_capacity_shop_count': 3, 'active_event_note_count': 3}} |

## Observations (reported, not part of the pass count)

| Observation | Held this run | Evidence |
|---|---|---|
| demo-fleet note lifts Trailhead gravel by at least one unit that weekend | no | days raised: [] (a stated 50-60% lift on a series that sells 1 to 5 a day; Chronos-3 damps it, see docs/translator_bench_qwen4_low_stability.md) |

Second reads this run (the two-read rule for parsing): {"chaos": [{"branch_id": "B02_TRAILHEAD", "reads": 2, "first_read_problems": ["gives a direction for an event it says does not exist"], "used": "second"}], "steering": [], "whiteboard": [], "day_after": []}

## Time per stage (seconds)

| Day | Preset | Feed | Qwen4 parse | Python guard | Qwen4 translate | Chronos-3 | Qwen4 brief | Total |
|---|---|---|---|---|---|---|---|---|
| 2026-06-13 | chaos | 0.3 | 22.1 | 0.2 | 0.0 | 3.0 | 5.5 | 32.2 |
| 2026-06-14 | steering | 0.2 | 15.6 | 0.2 | 24.2 | 3.9 | 6.7 | 52.0 |
| 2026-06-15 | whiteboard | 0.2 | 20.9 | 0.2 | 7.8 | 3.1 | 7.3 | 40.7 |
| 2026-06-16 | day_after | 0.2 | 16.3 | 0.2 | 0.1 | 2.9 | 6.0 | 26.9 |

Chronos-3 calls inside the forecast stage (ms): chaos: {'baseline': 717, 'sum14': 259, 'max7': 266, 'backtest': 510}; steering: {'baseline': 814, 'steered': 397, 'baseline_no_cross_learning': 517, 'sum14': 272, 'max7': 254, 'backtest': 513}; whiteboard: {'baseline': 709, 'steered': 367, 'baseline_no_cross_learning': 486, 'sum14': 248, 'max7': 242, 'backtest': 532}; day_after: {'baseline': 716, 'steered': 317, 'baseline_no_cross_learning': 492, 'sum14': 257, 'max7': 287, 'backtest': 499}

GPU memory at the end: GPU 0 10573 of 24576 MiB, GPU 1 23228 of 24576 MiB

## Day 2026-06-13 (chaos)

| Branch | Status | Numbers from | What Qwen4 extracted |
|---|---|---|---|
| B01_DOWNTOWN | ACCEPTED | pos_export | units {'commuter_ebike': 17, 'gravel_road': 0, 'service_bay': 14}; event False None to None none; explains today: Steady walk-in traffic, nothing unusual to flag. |
| B02_TRAILHEAD | ACCEPTED | pos_export | units {'commuter_ebike': 1, 'gravel_road': 1, 'service_bay': 5}; event False None to None none; explains today: County closed the canyon access road at 9am after an overnight washout, so almost no one could get up the hill. Manager confirms the exported numbers are real, not a mistake. |
| B03_SUBURBIA | QUARANTINED_TYPO | message_text | units {'commuter_ebike': 42, 'gravel_road': 3, 'service_bay': 15}; event False None to None none; explains today: None stated |
| B04_COASTAL | MISSING_REPORT | none | units {'commuter_ebike': None, 'gravel_road': None, 'service_bay': None}; event False None to None none; explains today: None |

Out-of-band today: B02_TRAILHEAD commuter_ebike actual 1 vs 5% floor 3 (median 7); B02_TRAILHEAD service_bay actual 5 vs 5% floor 12 (median 17)

Ops brief (numbers not found in the data bundle: none):

> Saturday 2026-06-13: 5 reorder flags across 3 shops; 1 shop over mechanic capacity on the peak day; 1 report missing; 1 entry quarantined; 2 out-of-band alerts. The canyon washout has crushed Trailhead Outpost footfall but its commuter e-bike and gravel stock levels still sit below forecast demand, so placing those orders now protects the pipeline before the road reopens.

1. Place a reorder for commuter e-bikes at Trailhead Outpost — 70 on hand against a 14-day expected demand of 62 at the median and 84 at the 90th percentile. (cites: reorder.B02_TRAILHEAD.commuter_ebike)
2. Place a reorder for gravel road bikes at Trailhead Outpost — 38 on hand against a 14-day expected demand of 39 at the median and 58 at the 90th percentile. (cites: reorder.B02_TRAILHEAD.gravel_road)
3. Add a mechanic at Downtown Flagship — capacity of 26 is below the peak-day expected work orders of 27 at the median and 31 at the 90th percentile. (cites: staffing.B01_DOWNTOWN)
4. Follow up with Eastside Family to verify the quarantined commuter e-bike entry of 42, which is more than 3x the same-weekday median of 10, and correct or confirm before it skews reorder decisions. (cites: alerts.B03_SUBURBIA.QUARANTINED_TYPO)

## Day 2026-06-14 (steering)

| Branch | Status | Numbers from | What Qwen4 extracted |
|---|---|---|---|
| B01_DOWNTOWN | EVENT_DETECTED | pos_export | units {'commuter_ebike': 8, 'gravel_road': 2, 'service_bay': 10}; event True 2026-06-16 to 2026-06-18 down; explains today: No explanation given for today's results. |
| B02_TRAILHEAD | EVENT_DETECTED | pos_export | units {'commuter_ebike': 3, 'gravel_road': 7, 'service_bay': 16}; event True 2026-06-20 to 2026-06-21 up; explains today: Manager references the POS export for today's figures; no additional explanation of today's results is given beyond that. |
| B03_SUBURBIA | ACCEPTED | message_text | units {'commuter_ebike': 7, 'gravel_road': 2, 'service_bay': 7}; event False None to None none; explains today: None |
| B04_COASTAL | ACCEPTED | pos_export | units {'commuter_ebike': 18, 'gravel_road': 2, 'service_bay': 13}; event False None to None none; explains today: None |

Note for B01_DOWNTOWN (manager_note): 1 attempt(s), 12.4 s, thinking tokens 582, cached False

> Sun close at Downtown, numbers are in the POS export. Heads up for planning: Street fair closes our main parking lot next Tuesday through Thursday; expect foot traffic to drop sharply until Friday.

- `level_shift` on `commuter_ebike`, steps [[1, 3]]: a temporary negative level shift, occurring at 1 step into the forecast window, returning to the previous baseline 4 steps into the forecast window, with a height about 0.21 of the context range.
- `level_shift` on `gravel_road`, steps [[1, 3]]: a temporary negative level shift, occurring at 1 step into the forecast window, returning to the previous baseline 4 steps into the forecast window, with a height about 0.10 of the context range.
- `level_shift` on `service_bay`, steps [[1, 3]]: a temporary negative level shift, occurring at 1 step into the forecast window, returning to the previous baseline 4 steps into the forecast window, with a height about 0.33 of the context range.

Note for B02_TRAILHEAD (manager_note): 1 attempt(s), 11.4 s, thinking tokens 814, cached False

> Trailhead Sun wrap, numbers in the export. Planning note: Factory gravel demo fleet arrives Saturday morning for our 2-day spring ride event. Last two demo weekends lifted our gravel sales roughly 50-60%.

- `level_shift` on `gravel_road`, steps [[5, 6]]: a temporary positive level shift, occurring at 5 steps into the forecast window, returning to the previous baseline 7 steps into the forecast window, with a height about 0.13 of the context range.

| Branch | Category | Days moved (unsteered to steered median) | 14-day change |
|---|---|---|---|
| B01_DOWNTOWN | commuter_ebike | 06-15: 11 to 10, 06-16: 13 to 7, 06-17: 14 to 7, 06-18: 13 to 8, 06-20: 16 to 15, 06-21: 6 to 7, 06-24: 14 to 13, 06-25: 14 to 13 | -12.0% |
| B01_DOWNTOWN | gravel_road | 06-16: 1 to 0, 06-17: 1 to 0, 06-18: 1 to 0, 06-19: 1 to 0, 06-23: 1 to 0, 06-27: 2 to 1 | -46.2% |
| B01_DOWNTOWN | service_bay | 06-15: 24 to 23, 06-16: 23 to 14, 06-17: 23 to 14, 06-18: 22 to 15, 06-19: 21 to 19, 06-22: 24 to 23, 06-23: 23 to 22, 06-24: 23 to 22, 06-25: 22 to 21, 06-26: 21 to 20 | -11.5% |
| B02_TRAILHEAD | commuter_ebike | 06-18: 3 to 4, 06-20: 5 to 6, 06-21: 4 to 5, 06-22: 2 to 3, 06-23: 2 to 3, 06-25: 3 to 4 | 12.0% |
| B02_TRAILHEAD | gravel_road | 06-19: 3 to 4, 06-26: 3 to 4 | 5.9% |
| B02_TRAILHEAD | service_bay | 06-16: 9 to 10, 06-19: 15 to 16, 06-23: 9 to 10 | 1.7% |

Ops brief (numbers not found in the data bundle: none):

> Sunday 2026-06-14: 5 reorder flags across 3 shops; 2 shops over mechanic capacity on the peak day; 2 event notes steering the forecast. Trailhead Outpost faces a spring ride event with a gravel demo fleet arriving Saturday, yet both its commuter e-bike and gravel road stock are already flagged for reorder — the orders need to be placed today to land before the demand spike.

1. Reorder commuter e-bikes for Trailhead Outpost: 70 on hand against a 14-day median demand of 59 and a high estimate of 80, with the forecast steered up 12% heading into the spring ride event. (cites: reorder.B02_TRAILHEAD.commuter_ebike, steering.B02_TRAILHEAD.commuter_ebike, events.B02_TRAILHEAD)
2. Reorder gravel road bikes for Trailhead Outpost: 38 on hand against a 14-day median demand of 41 and a high estimate of 59; the spring ride event historically lifts gravel sales 50-60%. (cites: reorder.B02_TRAILHEAD.gravel_road, events.B02_TRAILHEAD)
3. Add a mechanic shift at Downtown Flagship for the peak day: current capacity of 26 is below the median forecast of 27 work orders and the high estimate of 31. (cites: staffing.B01_DOWNTOWN)
4. Add a mechanic shift at Trailhead Outpost for the peak day: current capacity of 18 is below the median forecast of 19 work orders and the high estimate of 23. (cites: staffing.B02_TRAILHEAD)

## Day 2026-06-15 (whiteboard)

| Branch | Status | Numbers from | What Qwen4 extracted |
|---|---|---|---|
| B01_DOWNTOWN | ACCEPTED | pos_export | units {'commuter_ebike': 11, 'gravel_road': 3, 'service_bay': 26}; event False None to None none; explains today: Manager reports steady walk-in traffic with nothing unusual to flag. |
| B02_TRAILHEAD | EVENT_DETECTED | pos_export | units {'commuter_ebike': 1, 'gravel_road': 2, 'service_bay': 14}; event False None to None none; explains today: None |
| B02_TRAILHEAD | (photo) | whiteboard | {"transcription": "TRAILHEAD - SUPPLIER BOARD / Shimano brake shipment / delayed 5 days / 0 gravel builds available / until Monday / - call Reyes re: ETA", "constraint_detected": true, "constraint_summary": "Delayed Shimano brake shipment means 0 gravel builds available until Monday (gravel_road category affected).", "affected_categories": ["gravel_road"], "expected_direction": "down", "duration_days": 5, "ends_on_weekday": "Monday"} |
| B03_SUBURBIA | ACCEPTED | message_text | units {'commuter_ebike': 9, 'gravel_road': 0, 'service_bay': 16}; event False None to None none; explains today: None |
| B04_COASTAL | ACCEPTED | pos_export | units {'commuter_ebike': 2, 'gravel_road': 0, 'service_bay': 10}; event False None to None none; explains today: None |

Note for B01_DOWNTOWN (manager_note): 1 attempt(s), 0.0 s, thinking tokens 582, cached True

> Sun close at Downtown, numbers are in the POS export. Heads up for planning: Street fair closes our main parking lot next Tuesday through Thursday; expect foot traffic to drop sharply until Friday.

- `level_shift` on `commuter_ebike`, steps [[0, 2]]: a temporary negative level shift, occurring at 0 steps into the forecast window, returning to the previous baseline 3 steps into the forecast window, with a height about 0.21 of the context range.
- `level_shift` on `gravel_road`, steps [[0, 2]]: a temporary negative level shift, occurring at 0 steps into the forecast window, returning to the previous baseline 3 steps into the forecast window, with a height about 0.10 of the context range.
- `level_shift` on `service_bay`, steps [[0, 2]]: a temporary negative level shift, occurring at 0 steps into the forecast window, returning to the previous baseline 3 steps into the forecast window, with a height about 0.33 of the context range.

Note for B02_TRAILHEAD (manager_note): 1 attempt(s), 0.0 s, thinking tokens 814, cached True

> Trailhead Sun wrap, numbers in the export. Planning note: Factory gravel demo fleet arrives Saturday morning for our 2-day spring ride event. Last two demo weekends lifted our gravel sales roughly 50-60%.

- `level_shift` on `gravel_road`, steps [[4, 5]]: a temporary positive level shift, occurring at 4 steps into the forecast window, returning to the previous baseline 6 steps into the forecast window, with a height about 0.13 of the context range.

Note for B02_TRAILHEAD (whiteboard_photo): 1 attempt(s), 7.6 s, thinking tokens 344, cached False

> Shop whiteboard: TRAILHEAD - SUPPLIER BOARD / Shimano brake shipment / delayed 5 days / 0 gravel builds available / until Monday / - call Reyes re: ETA

- `level_shift` on `gravel_road`, steps [[0, 5]]: a temporary negative level shift, occurring at 0 steps into the forecast window, returning to the previous baseline 6 steps into the forecast window, with values at exactly 0 while it lasts.

| Branch | Category | Days moved (unsteered to steered median) | 14-day change |
|---|---|---|---|
| B01_DOWNTOWN | commuter_ebike | 06-16: 13 to 9, 06-17: 13 to 9, 06-18: 13 to 9, 06-19: 12 to 13, 06-22: 11 to 10, 06-25: 14 to 13, 06-26: 14 to 13, 06-27: 15 to 16 | -7.6% |
| B01_DOWNTOWN | gravel_road | 06-16: 1 to 0, 06-17: 1 to 0, 06-18: 1 to 0, 06-27: 2 to 1 | -30.8% |
| B01_DOWNTOWN | service_bay | 06-16: 23 to 16, 06-17: 23 to 16, 06-18: 22 to 16, 06-19: 21 to 20, 06-20: 19 to 20, 06-22: 24 to 25, 06-23: 24 to 23, 06-26: 21 to 20, 06-29: 24 to 25 | -7.0% |
| B02_TRAILHEAD | commuter_ebike | 06-18: 3 to 4, 06-20: 6 to 5, 06-21: 5 to 4, 06-25: 3 to 4, 06-27: 6 to 5 | -1.9% |
| B02_TRAILHEAD | gravel_road | 06-16: 1 to 0, 06-17: 1 to 0, 06-18: 2 to 0, 06-19: 3 to 0, 06-20: 5 to 0, 06-21: 4 to 0, 06-22: 1 to 2, 06-26: 4 to 3, 06-27: 5 to 4, 06-28: 5 to 4 | -48.6% |
| B02_TRAILHEAD | service_bay | 06-16: 10 to 11, 06-18: 12 to 13, 06-23: 10 to 11, 06-24: 9 to 10, 06-25: 12 to 13 | 2.7% |

Ops brief (numbers not found in the data bundle: none):

> Monday 2026-06-15: 5 reorder flags across 3 shops; 2 shops over mechanic capacity on the peak day; 3 event notes steering the forecast. The Shimano brake shipment delay at Trailhead Outpost compounds the existing gravel road reorder urgency there, and the street fair at Downtown Flagship will suppress walk-in traffic starting tomorrow.

1. Place a reorder for commuter e-bikes at Eastside Family — 85 on hand against a 14-day expected demand of 109 — and a separate reorder for gravel road at Harbor & Path — 12 on hand against a 14-day expected demand of 10. (cites: reorder.B03_SUBURBIA.commuter_ebike, reorder.B04_COASTAL.gravel_road)
2. Place a reorder for commuter e-bikes at Trailhead Outpost — 70 on hand against a 14-day expected demand of 60 — and at Harbor & Path — 150 on hand against a 14-day expected demand of 146. (cites: reorder.B02_TRAILHEAD.commuter_ebike, reorder.B04_COASTAL.commuter_ebike)
3. Add a mechanic at Downtown Flagship for the peak day — capacity of 26 against expected work orders of 28 — and at Trailhead Outpost — capacity of 18 against expected work orders of 19. (cites: staffing.B01_DOWNTOWN, staffing.B02_TRAILHEAD)
4. Call Reyes at Trailhead Outpost to confirm the Shimano brake ETA — the delayed shipment blocks gravel builds through the spring ride event weekend (2026-06-20 to 2026-06-21) when gravel demand is expected to spike. (cites: events)

## Day 2026-06-16 (day_after)

| Branch | Status | Numbers from | What Qwen4 extracted |
|---|---|---|---|
| B01_DOWNTOWN | ACCEPTED | pos_export | units {'commuter_ebike': 12, 'gravel_road': 0, 'service_bay': 15}; event False None to None none; explains today: Steady walk-in traffic, nothing unusual to flag. |
| B02_TRAILHEAD | ACCEPTED | pos_export | units {'commuter_ebike': 1, 'gravel_road': 0, 'service_bay': 6}; event False None to None none; explains today: None |
| B03_SUBURBIA | ACCEPTED | message_text | units {'commuter_ebike': 7, 'gravel_road': 0, 'service_bay': 9}; event False None to None none; explains today: None |
| B04_COASTAL | ACCEPTED | pos_export | units {'commuter_ebike': 6, 'gravel_road': 0, 'service_bay': 10}; event False None to None none; explains today: None |

Note for B01_DOWNTOWN (manager_note): 1 attempt(s), 0.0 s, thinking tokens 582, cached True

> Sun close at Downtown, numbers are in the POS export. Heads up for planning: Street fair closes our main parking lot next Tuesday through Thursday; expect foot traffic to drop sharply until Friday.

- `level_shift` on `commuter_ebike`, steps [[-1, 1]]: a temporary negative level shift, occurring at 1 step before the forecast window, returning to the previous baseline 2 steps into the forecast window, with a height about 0.21 of the context range.
- `level_shift` on `gravel_road`, steps [[-1, 1]]: a temporary negative level shift, occurring at 1 step before the forecast window, returning to the previous baseline 2 steps into the forecast window, with a height about 0.10 of the context range.
- `level_shift` on `service_bay`, steps [[-1, 1]]: a temporary negative level shift, occurring at 1 step before the forecast window, returning to the previous baseline 2 steps into the forecast window, with a height about 0.33 of the context range.

Note for B02_TRAILHEAD (manager_note): 1 attempt(s), 0.0 s, thinking tokens 814, cached True

> Trailhead Sun wrap, numbers in the export. Planning note: Factory gravel demo fleet arrives Saturday morning for our 2-day spring ride event. Last two demo weekends lifted our gravel sales roughly 50-60%.

- `level_shift` on `gravel_road`, steps [[3, 4]]: a temporary positive level shift, occurring at 3 steps into the forecast window, returning to the previous baseline 5 steps into the forecast window, with a height about 0.13 of the context range.

Note for B02_TRAILHEAD (whiteboard_photo): 1 attempt(s), 0.0 s, thinking tokens 344, cached True

> Shop whiteboard: TRAILHEAD - SUPPLIER BOARD / Shimano brake shipment / delayed 5 days / 0 gravel builds available / until Monday / - call Reyes re: ETA

- `level_shift` on `gravel_road`, steps [[-1, 4]]: a temporary negative level shift, occurring at 1 step before the forecast window, returning to the previous baseline 5 steps into the forecast window, with values at exactly 0 while it lasts.

| Branch | Category | Days moved (unsteered to steered median) | 14-day change |
|---|---|---|---|
| B01_DOWNTOWN | commuter_ebike | 06-17: 13 to 10, 06-18: 13 to 10, 06-19: 11 to 13, 06-21: 5 to 7, 06-24: 13 to 14, 06-25: 13 to 14, 06-28: 9 to 8, 06-29: 10 to 11, 06-30: 10 to 12 | 1.2% |
| B01_DOWNTOWN | gravel_road | 06-17: 1 to 0, 06-18: 1 to 0 | -16.7% |
| B01_DOWNTOWN | service_bay | 06-17: 22 to 16, 06-18: 21 to 16, 06-20: 19 to 20, 06-21: 11 to 12, 06-22: 23 to 25, 06-23: 22 to 24, 06-24: 22 to 23, 06-25: 21 to 23, 06-26: 20 to 22, 06-27: 19 to 20, 06-28: 11 to 12, 06-29: 23 to 25, 06-30: 22 to 23 | 1.8% |
| B02_TRAILHEAD | commuter_ebike | 06-22: 2 to 3, 06-24: 2 to 3, 06-25: 3 to 4, 06-28: 5 to 4, 06-29: 2 to 3 | 6.5% |
| B02_TRAILHEAD | gravel_road | 06-17: 1 to 0, 06-18: 2 to 0, 06-19: 3 to 0, 06-20: 5 to 1, 06-21: 4 to 1, 06-24: 1 to 2, 06-26: 4 to 3, 06-29: 1 to 2 | -34.3% |
| B02_TRAILHEAD | service_bay | 06-19: 16 to 15, 06-23: 9 to 10, 06-26: 16 to 15, 06-29: 9 to 10, 06-30: 9 to 10 | 0.6% |

Ops brief (numbers not found in the data bundle: none):

> Tuesday 2026-06-16: 5 reorder flags across 3 shops; 1 shop over mechanic capacity on the peak day; 3 event notes steering the forecast. Downtown Flagship's peak-day forecast of 27 work orders exceeds its mechanic capacity of 26, while a Shimano brake shipment delay at Trailhead Outpost threatens gravel builds through Monday just as a demo-fleet event arrives Saturday.

1. Add a float mechanic at Downtown Flagship for the upcoming peak day: forecast is 27 work orders (p50) against a mechanic capacity of 26. (cites: staffing.B01_DOWNTOWN)
2. Place a reorder for commuter e-bikes at Trailhead Outpost: 70 on hand against an expected demand of 56 (p50) and 78 (p90) over the next 14 days. (cites: reorder.B02_TRAILHEAD.commuter_ebike)
3. Reorder commuter e-bikes at Harbor & Path: 150 on hand against an expected demand of 137 (p50) and 174 (p90) over 14 days. (cites: reorder.B04_COASTAL.commuter_ebike)
4. Call Reyes at Trailhead Outpost to confirm the Shimano brake shipment ETA, which is delayed 5 days with 0 gravel builds available until Monday. (cites: events)
