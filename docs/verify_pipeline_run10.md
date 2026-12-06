# End-to-end verification: three simulated days through the real pipeline

Run 2026-12-05T11:05:48. 23 of 23 checks passed. Wall time 175.6 s. Cloud calls: 0 (endpoints called: http://127.0.0.1:8082, http://127.0.0.1:8081/v1).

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
| 6 brief written, numbers verified | PASS | headline: Trailhead canyon road closure depressed sales and service; 5 reorder flags across 3 shops; Harbor & Path repor / unverified numbers: [] |
| 3 street-fair note bends Downtown Tue-Thu down | PASS | days lowered: [('2026-06-16', 13.0, 8.0), ('2026-06-17', 14.0, 8.0), ('2026-06-18', 13.0, 9.0)]; 14-day delta -11.4% |
| 3b demo-fleet note was detected, dated and translated | PASS | statements for Trailhead: [('level_shift', 'gravel_road', [[5, 6]])] |
| 3d translation needed no retries and stayed under 60 s per note | PASS | 2 notes, 2 LLM calls, seconds per note [22.6, 9.9] |
| 3c routine Eastside note produced no event | PASS | notes sent to the translator: ['B01_DOWNTOWN', 'B02_TRAILHEAD'] |
| 4 sum and max aggregates valid | PASS | 24 rows; Trailhead gravel 14-day total p10/p50/p90 = 28/41/59; Downtown service 7-day peak = 23/27/31 |
| 5 whiteboard photo read | PASS | transcription: 'TRAILHEAD - SUPPLIER BOARD\nShimano brake shipment\ndelayed 5 days\n0 gravel builds available\nuntil Monday\n- call Reyes re: ETA'; categories ['gravel_road']; direction none; days 5 |
| 5b the photo's constraint reached the forecast (gravel builds cut to at most half until Monday) | PASS | Trailhead gravel, 16 to 21 June: unsteered median total 16, steered 0; per day [('06-16', 1.0, 0.0), ('06-17', 1.0, 0.0), ('06-18', 2.0, 0.0), ('06-19', 3.0, 0.0), ('06-20', 5.0, 0.0), ('06-21', 4.0, 0.0)] |
| 5c every note translated in one call, each under 60 s | PASS | 3 notes, 1 LLM calls, seconds per note [0.0, 0.0, 7.7] |
| 9 the announced street fair plays out in the simulated sales and is not raised as an anomaly | PASS | Downtown actuals on 2026-06-16: {'commuter_ebike': 12.0, 'gravel_road': 0.0, 'service_bay': 15.0}; expected by the steered forecast, would have been flagged by numbers-only: [('service_bay', 15.0, 'steered p50 16', 'numbers-only 5% floor 17')]; Downtown anomaly flags: 0 |
| 9b the whiteboard limit plays out (no gravel builds sold at Trailhead) without an anomaly flag | PASS | Trailhead gravel sold 0; flags for it: [] |
| 9c day 4 needs no LLM translation at all (every active note is carried forward) | PASS | 3 active notes, 0 LLM calls, 3 carried; translate stage 55 ms; whole day 32.7 s |
| 7 unchanged notes are carried forward by arithmetic, with no LLM call | PASS | day 3: 3 notes, 1 LLM call(s); carried: [('B01_DOWNTOWN', {'shift_days': 1, 'statements_past_and_dropped': 0, 'translated_on': '2026-06-14'}), ('B02_TRAILHEAD', {'shift_days': 1, 'statements_past_and_dropped': 0, 'translated_on': '2026-06-14'})] |
| 7b a carried note keeps exactly the size it was first given | PASS | day 2: ['with a height about 0.07 of the context range./gravel_road', 'with a height about 0.17 of the context range./commuter_ebike', 'with a height about 0.36 of the context range./service_bay']; day 3: ['with a height about 0.07 of the context range./gravel_road', 'with a height about 0.17 of the context range./commuter_ebike', 'with a height about 0.36 of the context range./service_bay'] |
| 7c the carried street fair sits on steps 0 to 2 on day 3 (Tue to Thu) | PASS | episodes [[[0, 2]], [[0, 2]], [[0, 2]]] |
| 8 ops-brief counts match the computed counts and no number is spelled out | PASS | count problems per day: {'chaos': [], 'steering': [], 'whiteboard': [], 'day_after': []}; attempts per day: {'chaos': 1, 'steering': 1, 'whiteboard': 1, 'day_after': 1}; counts: {'chaos': {'shops_total': 4, 'missing_report_count': 1, 'quarantined_entry_count': 1, 'out_of_band_alert_count': 2, 'reorder_flag_count': 5, 'shops_with_a_reorder_flag_count': 3, 'over_capacity_shop_count': 1, 'under_capacity_shop_count': 3, 'active_event_note_count': 0}, 'steering': {'shops_total': 4, 'missing_report_count': 0, 'quarantined_entry_count': 0, 'out_of_band_alert_count': 0, 'reorder_flag_count': 5, 'shops_with_a_reorder_flag_count': 3, 'over_capacity_shop_count': 2, 'under_capacity_shop_count': 2, 'active_event_note_count': 2}, 'whiteboard': {'shops_total': 4, 'missing_report_count': 0, 'quarantined_entry_count': 0, 'out_of_band_alert_count': 0, 'reorder_flag_count': 5, 'shops_with_a_reorder_flag_count': 3, 'over_capacity_shop_count': 2, 'under_capacity_shop_count': 2, 'active_event_note_count': 3}, 'day_after': {'shops_total': 4, 'missing_report_count': 0, 'quarantined_entry_count': 0, 'out_of_band_alert_count': 0, 'reorder_flag_count': 5, 'shops_with_a_reorder_flag_count': 3, 'over_capacity_shop_count': 1, 'under_capacity_shop_count': 3, 'active_event_note_count': 3}} |

## Observations (reported, not part of the pass count)

| Observation | Held this run | Evidence |
|---|---|---|
| demo-fleet note lifts Trailhead gravel by at least one unit that weekend | no | days raised: [] (a stated 50-60% lift on a series that sells 1 to 5 a day; Chronos-3 damps it, see docs/translator_bench_qwen4_low_stability.md) |

Second reads this run (the two-read rule for parsing): {"chaos": [{"branch_id": "B02_TRAILHEAD", "reads": 2, "first_read_problems": ["gives a direction for an event it says does not exist"], "used": "first"}], "steering": [], "whiteboard": [], "day_after": []}

## Time per stage (seconds)

| Day | Preset | Feed | Qwen4 parse | Python guard | Qwen4 translate | Chronos-3 | Qwen4 brief | Total |
|---|---|---|---|---|---|---|---|---|
| 2026-06-13 | chaos | 0.3 | 22.8 | 0.2 | 0.0 | 2.6 | 9.4 | 36.3 |
| 2026-06-14 | steering | 0.2 | 16.4 | 0.2 | 32.9 | 2.9 | 8.8 | 62.5 |
| 2026-06-15 | whiteboard | 0.2 | 20.1 | 0.2 | 8.0 | 3.4 | 8.7 | 41.7 |
| 2026-06-16 | day_after | 0.1 | 16.3 | 0.2 | 0.1 | 3.0 | 11.8 | 32.7 |

Chronos-3 calls inside the forecast stage (ms): chaos: {'baseline': 701, 'sum14': 294, 'max7': 300, 'backtest': 495}; steering: {'baseline': 671, 'steered': 341, 'baseline_no_cross_learning': 521, 'sum14': 256, 'max7': 257, 'backtest': 504}; whiteboard: {'baseline': 635, 'steered': 362, 'baseline_no_cross_learning': 506, 'sum14': 258, 'max7': 272, 'backtest': 519}; day_after: {'baseline': 746, 'steered': 374, 'baseline_no_cross_learning': 554, 'sum14': 262, 'max7': 282, 'backtest': 486}

GPU memory at the end: GPU 0 11149 of 24576 MiB, GPU 1 23086 of 24576 MiB

## Day 2026-06-13 (chaos)

| Branch | Status | Numbers from | What Qwen4 extracted |
|---|---|---|---|
| B01_DOWNTOWN | ACCEPTED | pos_export | units {'commuter_ebike': 17, 'gravel_road': 0, 'service_bay': 14}; event False None to None none; explains today: Steady walk-in traffic, nothing unusual to flag. |
| B02_TRAILHEAD | ACCEPTED | pos_export | units {'commuter_ebike': 1, 'gravel_road': 1, 'service_bay': 5}; event False None to None down; explains today: County closed the canyon access road at 9am after an overnight washout, so almost nobody could reach the shop. |
| B03_SUBURBIA | QUARANTINED_TYPO | message_text | units {'commuter_ebike': 42, 'gravel_road': 3, 'service_bay': 15}; event False None to None none; explains today: No explanation given for today's numbers; manager states 'Normal week ahead.' |
| B04_COASTAL | MISSING_REPORT | none | units {'commuter_ebike': None, 'gravel_road': None, 'service_bay': None}; event False None to None none; explains today: No numbers provided yet; register is still closing due to late rental returns and an unsettled card reader batch. Manager says numbers will be sent tonight. |

Out-of-band today: B02_TRAILHEAD commuter_ebike actual 1 vs 5% floor 3 (median 7); B02_TRAILHEAD service_bay actual 5 vs 5% floor 12 (median 17)

Ops brief (numbers not found in the data bundle: none):

> Trailhead canyon road closure depressed sales and service; 5 reorder flags across 3 shops; Harbor & Path report still missing

1. Place reorders at Trailhead Outpost for commuter_ebike (stock on hand 70 vs. 14-day p90 demand 84) and gravel_road (stock on hand 38 vs. p90 demand 58). Both flagged REORDER NOW. (cites: reorder.B02_TRAILHEAD.commuter_ebike, reorder.B02_TRAILHEAD.gravel_road)
2. Place reorders at Harbor & Path for commuter_ebike (stock on hand 150 vs. p90 demand 184) and gravel_road (stock on hand 12 vs. p90 demand 19). Both flagged REORDER NOW. (cites: reorder.B04_COASTAL.commuter_ebike, reorder.B04_COASTAL.gravel_road)
3. Place reorder at Eastside Family for commuter_ebike (stock on hand 85 vs. p90 demand 135). Flagged REORDER NOW. Note: today's reported figure for this category is quarantined, but the stock-on-hand and demand figures are independent of today's sales entry. (cites: reorder.B03_SUBURBIA.commuter_ebike)
4. Follow up with Harbor & Path tonight to confirm the missing sales report has arrived, and correct the quarantined commuter_ebike entry at Eastside Family (reported 42 vs. same-weekday median 10). (cites: alerts.B04_COASTAL.MISSING_REPORT, alerts.B03_SUBURBIA.QUARANTINED_TYPO)

## Day 2026-06-14 (steering)

| Branch | Status | Numbers from | What Qwen4 extracted |
|---|---|---|---|
| B01_DOWNTOWN | EVENT_DETECTED | pos_export | units {'commuter_ebike': 8, 'gravel_road': 2, 'service_bay': 10}; event True 2026-06-16 to 2026-06-18 down; explains today: None provided. Manager confirmed numbers are in the POS export but gave no explanation for today's result. |
| B02_TRAILHEAD | EVENT_DETECTED | pos_export | units {'commuter_ebike': 3, 'gravel_road': 7, 'service_bay': 16}; event True 2026-06-20 to 2026-06-21 up; explains today: None |
| B03_SUBURBIA | ACCEPTED | message_text | units {'commuter_ebike': 7, 'gravel_road': 2, 'service_bay': 7}; event False None to None none; explains today: None |
| B04_COASTAL | ACCEPTED | pos_export | units {'commuter_ebike': 18, 'gravel_road': 2, 'service_bay': 13}; event False None to None none; explains today: None |

Note for B01_DOWNTOWN (manager_note): 1 attempt(s), 22.6 s, thinking tokens 1557, cached False

> Sun close at Downtown, numbers are in the POS export. Heads up for planning: Street fair closes our main parking lot next Tuesday through Thursday; expect foot traffic to drop sharply until Friday.

- `level_shift` on `commuter_ebike`, steps [[1, 3]]: a temporary negative level shift, occurring at 1 step into the forecast window, returning to the previous baseline 4 steps into the forecast window, with a height about 0.17 of the context range.
- `level_shift` on `gravel_road`, steps [[1, 3]]: a temporary negative level shift, occurring at 1 step into the forecast window, returning to the previous baseline 4 steps into the forecast window, with a height about 0.07 of the context range.
- `level_shift` on `service_bay`, steps [[1, 3]]: a temporary negative level shift, occurring at 1 step into the forecast window, returning to the previous baseline 4 steps into the forecast window, with a height about 0.36 of the context range.

Note for B02_TRAILHEAD (manager_note): 1 attempt(s), 9.9 s, thinking tokens 653, cached False

> Trailhead Sun wrap, numbers in the export. Planning note: Factory gravel demo fleet arrives Saturday morning for our 2-day spring ride event. Last two demo weekends lifted our gravel sales roughly 50-60%.

- `level_shift` on `gravel_road`, steps [[5, 6]]: a temporary positive level shift, occurring at 5 steps into the forecast window, returning to the previous baseline 7 steps into the forecast window, with a height about 0.13 of the context range.

| Branch | Category | Days moved (unsteered to steered median) | 14-day change |
|---|---|---|---|
| B01_DOWNTOWN | commuter_ebike | 06-15: 11 to 10, 06-16: 13 to 8, 06-17: 14 to 8, 06-18: 13 to 9, 06-20: 16 to 15, 06-21: 6 to 7, 06-23: 13 to 12, 06-24: 14 to 13, 06-25: 14 to 13, 06-26: 14 to 13 | -11.4% |
| B01_DOWNTOWN | gravel_road | 06-16: 1 to 0, 06-17: 1 to 0, 06-18: 1 to 0, 06-19: 1 to 0, 06-23: 1 to 0, 06-27: 2 to 1 | -46.2% |
| B01_DOWNTOWN | service_bay | 06-15: 24 to 23, 06-16: 23 to 14, 06-17: 23 to 13, 06-18: 22 to 14, 06-19: 21 to 19, 06-22: 24 to 23, 06-23: 23 to 22, 06-24: 23 to 22, 06-25: 22 to 21, 06-26: 21 to 20 | -12.2% |
| B02_TRAILHEAD | commuter_ebike | 06-18: 3 to 4, 06-20: 5 to 6, 06-21: 4 to 5, 06-22: 2 to 3, 06-23: 2 to 3, 06-25: 3 to 4 | 12.0% |
| B02_TRAILHEAD | gravel_road | 06-19: 3 to 4, 06-26: 3 to 4 | 5.9% |
| B02_TRAILHEAD | service_bay | 06-16: 9 to 10, 06-19: 15 to 16, 06-23: 9 to 10 | 1.7% |

Ops brief (numbers not found in the data bundle: none):

> 5 reorder flags across 3 shops; 2 shops over mechanic capacity; 2 active events on the horizon

1. Place reorders for commuter e-bikes at Trailhead Outpost (70 on hand vs 14-day p90 demand of 80), Eastside Family (85 on hand vs p90 of 132), and Harbor & Path (150 on hand vs p90 of 187). (cites: reorder.B02_TRAILHEAD.commuter_ebike, reorder.B03_SUBURBIA.commuter_ebike, reorder.B04_COASTAL.commuter_ebike)
2. Place reorders for gravel road at Trailhead Outpost (38 on hand vs p90 of 59) and Harbor & Path (12 on hand vs p90 of 18). Trailhead's gravel demand is expected to climb further ahead of the spring ride event June 20–21, which the manager says historically lifts gravel sales 50–60%. (cites: reorder.B02_TRAILHEAD.gravel_road, reorder.B04_COASTAL.gravel_road, events[1])
3. Add mechanic coverage at Downtown Flagship (capacity 26 vs peak-day p50 of 27) and Trailhead Outpost (capacity 18 vs peak-day p50 of 19). Both shops are flagged over capacity. (cites: staffing.B01_DOWNTOWN, staffing.B02_TRAILHEAD)
4. Heads-up: a street fair closes the Downtown Flagship parking lot June 16–18. The model has already steered Downtown commuter e-bike demand down 11.4% and gravel road demand down 46.2% for that window. No extra action needed today, but avoid any Downtown stock transfers into those dates. (cites: events[0], steering[0], steering[1])

## Day 2026-06-15 (whiteboard)

| Branch | Status | Numbers from | What Qwen4 extracted |
|---|---|---|---|
| B01_DOWNTOWN | ACCEPTED | pos_export | units {'commuter_ebike': 11, 'gravel_road': 3, 'service_bay': 26}; event False None to None none; explains today: Steady walk-in traffic, nothing unusual to flag. |
| B02_TRAILHEAD | EVENT_DETECTED | pos_export | units {'commuter_ebike': 1, 'gravel_road': 2, 'service_bay': 14}; event False None to None none; explains today: None |
| B02_TRAILHEAD | (photo) | whiteboard | {"transcription": "TRAILHEAD - SUPPLIER BOARD / Shimano brake shipment / delayed 5 days / 0 gravel builds available / until Monday / - call Reyes re: ETA", "constraint_detected": true, "constraint_summary": "Supply constraint: an inbound Shimano brake shipment is delayed 5 days, leaving 0 gravel builds available until Monday, so product cannot be supplied to meet demand.", "affected_categories": ["gravel_road"], "expected_direction": "none", "duration_days": 5, "ends_on_weekday": "Monday"} |
| B03_SUBURBIA | ACCEPTED | message_text | units {'commuter_ebike': 9, 'gravel_road': 0, 'service_bay': 16}; event False None to None none; explains today: None |
| B04_COASTAL | ACCEPTED | pos_export | units {'commuter_ebike': 2, 'gravel_road': 0, 'service_bay': 10}; event False None to None none; explains today: Manager said breezy on the path, rentals steady, nothing to report. |

Note for B01_DOWNTOWN (manager_note): 1 attempt(s), 0.0 s, thinking tokens 1557, cached True

> Sun close at Downtown, numbers are in the POS export. Heads up for planning: Street fair closes our main parking lot next Tuesday through Thursday; expect foot traffic to drop sharply until Friday.

- `level_shift` on `commuter_ebike`, steps [[0, 2]]: a temporary negative level shift, occurring at 0 steps into the forecast window, returning to the previous baseline 3 steps into the forecast window, with a height about 0.17 of the context range.
- `level_shift` on `gravel_road`, steps [[0, 2]]: a temporary negative level shift, occurring at 0 steps into the forecast window, returning to the previous baseline 3 steps into the forecast window, with a height about 0.07 of the context range.
- `level_shift` on `service_bay`, steps [[0, 2]]: a temporary negative level shift, occurring at 0 steps into the forecast window, returning to the previous baseline 3 steps into the forecast window, with a height about 0.36 of the context range.

Note for B02_TRAILHEAD (manager_note): 1 attempt(s), 0.0 s, thinking tokens 653, cached True

> Trailhead Sun wrap, numbers in the export. Planning note: Factory gravel demo fleet arrives Saturday morning for our 2-day spring ride event. Last two demo weekends lifted our gravel sales roughly 50-60%.

- `level_shift` on `gravel_road`, steps [[4, 5]]: a temporary positive level shift, occurring at 4 steps into the forecast window, returning to the previous baseline 6 steps into the forecast window, with a height about 0.13 of the context range.

Note for B02_TRAILHEAD (whiteboard_photo): 1 attempt(s), 7.7 s, thinking tokens 350, cached False

> Shop whiteboard: TRAILHEAD - SUPPLIER BOARD / Shimano brake shipment / delayed 5 days / 0 gravel builds available / until Monday / - call Reyes re: ETA

- `level_shift` on `gravel_road`, steps [[0, 5]]: a temporary negative level shift, occurring at 0 steps into the forecast window, returning to the previous baseline 6 steps into the forecast window, with values at exactly 0 while it lasts.

| Branch | Category | Days moved (unsteered to steered median) | 14-day change |
|---|---|---|---|
| B01_DOWNTOWN | commuter_ebike | 06-16: 13 to 10, 06-17: 13 to 10, 06-18: 13 to 10, 06-19: 12 to 13, 06-22: 11 to 10, 06-25: 14 to 13, 06-26: 14 to 13, 06-27: 15 to 16 | -5.8% |
| B01_DOWNTOWN | gravel_road | 06-16: 1 to 0, 06-17: 1 to 0, 06-18: 1 to 0, 06-27: 2 to 1 | -30.8% |
| B01_DOWNTOWN | service_bay | 06-16: 23 to 16, 06-17: 23 to 16, 06-18: 22 to 16, 06-19: 21 to 20, 06-20: 19 to 20, 06-22: 24 to 25, 06-23: 24 to 23, 06-26: 21 to 20, 06-29: 24 to 25 | -7.0% |
| B02_TRAILHEAD | commuter_ebike | 06-18: 3 to 4, 06-20: 6 to 5, 06-21: 5 to 4, 06-25: 3 to 4, 06-27: 6 to 5 | -1.9% |
| B02_TRAILHEAD | gravel_road | 06-16: 1 to 0, 06-17: 1 to 0, 06-18: 2 to 0, 06-19: 3 to 0, 06-20: 5 to 0, 06-21: 4 to 0, 06-22: 1 to 2, 06-26: 4 to 3, 06-27: 5 to 4, 06-28: 5 to 4 | -48.6% |
| B02_TRAILHEAD | service_bay | 06-16: 10 to 11, 06-18: 12 to 13, 06-23: 10 to 11, 06-24: 9 to 10, 06-25: 12 to 13 | 2.7% |

Ops brief (numbers not found in the data bundle: none):

> Quiet Monday with 5 reorder flags across 3 shops; 2 shops over mechanic capacity

1. Place reorders for commuter e-bikes at Trailhead Outpost (stock on hand 70 vs. 14-day p90 demand of 83), Eastside Family (85 vs. 145), and Harbor & Path (150 vs. 185). (cites: reorder.B02_TRAILHEAD.commuter_ebike, reorder.B03_SUBURBIA.commuter_ebike, reorder.B04_COASTAL.commuter_ebike)
2. Place reorders for gravel/road bikes at Trailhead Outpost (stock on hand 38 vs. 14-day p90 demand of 66) and Harbor & Path (12 vs. 18). The Trailhead reorder is urgent: the Shimano brake shipment is delayed 5 days with 0 gravel builds available, and the factory gravel demo fleet arrives Saturday for the spring ride event that has historically lifted gravel sales 50-60%. (cites: reorder.B02_TRAILHEAD.gravel_road, reorder.B04_COASTAL.gravel_road)
3. Add mechanic coverage at Downtown Flagship, where peak-day p50 work orders are 28 against a capacity of 26, and at Trailhead Outpost, where peak-day p50 work orders are 19 against a capacity of 18. Both shops are flagged over capacity. (cites: staffing.B01_DOWNTOWN, staffing.B02_TRAILHEAD)
4. Call Reyes to confirm the ETA on the delayed Shimano brake shipment at Trailhead Outpost. The whiteboard note says the shipment is 5 days late with no gravel builds available through at least Monday June 22, which overlaps the demo fleet arrival on Saturday June 20. (cites: events.1)

## Day 2026-06-16 (day_after)

| Branch | Status | Numbers from | What Qwen4 extracted |
|---|---|---|---|
| B01_DOWNTOWN | ACCEPTED | pos_export | units {'commuter_ebike': 12, 'gravel_road': 0, 'service_bay': 15}; event False None to None none; explains today: Steady walk-in traffic, nothing unusual to flag. |
| B02_TRAILHEAD | ACCEPTED | pos_export | units {'commuter_ebike': 1, 'gravel_road': 0, 'service_bay': 6}; event False None to None none; explains today: Group ride went out on time; shop was busy after the ride. |
| B03_SUBURBIA | ACCEPTED | message_text | units {'commuter_ebike': 7, 'gravel_road': 0, 'service_bay': 9}; event False None to None none; explains today: None |
| B04_COASTAL | ACCEPTED | pos_export | units {'commuter_ebike': 6, 'gravel_road': 0, 'service_bay': 10}; event False None to None none; explains today: None |

Note for B01_DOWNTOWN (manager_note): 1 attempt(s), 0.0 s, thinking tokens 1557, cached True

> Sun close at Downtown, numbers are in the POS export. Heads up for planning: Street fair closes our main parking lot next Tuesday through Thursday; expect foot traffic to drop sharply until Friday.

- `level_shift` on `commuter_ebike`, steps [[-1, 1]]: a temporary negative level shift, occurring at 1 step before the forecast window, returning to the previous baseline 2 steps into the forecast window, with a height about 0.17 of the context range.
- `level_shift` on `gravel_road`, steps [[-1, 1]]: a temporary negative level shift, occurring at 1 step before the forecast window, returning to the previous baseline 2 steps into the forecast window, with a height about 0.07 of the context range.
- `level_shift` on `service_bay`, steps [[-1, 1]]: a temporary negative level shift, occurring at 1 step before the forecast window, returning to the previous baseline 2 steps into the forecast window, with a height about 0.36 of the context range.

Note for B02_TRAILHEAD (manager_note): 1 attempt(s), 0.0 s, thinking tokens 653, cached True

> Trailhead Sun wrap, numbers in the export. Planning note: Factory gravel demo fleet arrives Saturday morning for our 2-day spring ride event. Last two demo weekends lifted our gravel sales roughly 50-60%.

- `level_shift` on `gravel_road`, steps [[3, 4]]: a temporary positive level shift, occurring at 3 steps into the forecast window, returning to the previous baseline 5 steps into the forecast window, with a height about 0.13 of the context range.

Note for B02_TRAILHEAD (whiteboard_photo): 1 attempt(s), 0.0 s, thinking tokens 350, cached True

> Shop whiteboard: TRAILHEAD - SUPPLIER BOARD / Shimano brake shipment / delayed 5 days / 0 gravel builds available / until Monday / - call Reyes re: ETA

- `level_shift` on `gravel_road`, steps [[-1, 4]]: a temporary negative level shift, occurring at 1 step before the forecast window, returning to the previous baseline 5 steps into the forecast window, with values at exactly 0 while it lasts.

| Branch | Category | Days moved (unsteered to steered median) | 14-day change |
|---|---|---|---|
| B01_DOWNTOWN | commuter_ebike | 06-17: 13 to 11, 06-18: 13 to 11, 06-19: 11 to 13, 06-21: 5 to 7, 06-24: 13 to 14, 06-25: 13 to 14, 06-28: 9 to 8, 06-29: 10 to 11, 06-30: 10 to 12 | 2.4% |
| B01_DOWNTOWN | gravel_road | 06-17: 1 to 0, 06-18: 1 to 0, 06-30: 1 to 0 | -25.0% |
| B01_DOWNTOWN | service_bay | 06-17: 22 to 16, 06-18: 21 to 16, 06-20: 19 to 20, 06-21: 11 to 12, 06-22: 23 to 25, 06-23: 22 to 24, 06-24: 22 to 23, 06-25: 21 to 23, 06-26: 20 to 22, 06-27: 19 to 20, 06-28: 11 to 12, 06-29: 23 to 26, 06-30: 22 to 23 | 2.2% |
| B02_TRAILHEAD | commuter_ebike | 06-22: 2 to 3, 06-24: 2 to 3, 06-25: 3 to 4, 06-28: 5 to 4, 06-29: 2 to 3 | 6.5% |
| B02_TRAILHEAD | gravel_road | 06-17: 1 to 0, 06-18: 2 to 0, 06-19: 3 to 0, 06-20: 5 to 1, 06-21: 4 to 1, 06-24: 1 to 2, 06-26: 4 to 3, 06-29: 1 to 2 | -34.3% |
| B02_TRAILHEAD | service_bay | 06-19: 16 to 15, 06-23: 9 to 10, 06-26: 16 to 15, 06-29: 9 to 10, 06-30: 9 to 10 | 0.6% |

Ops brief (numbers not found in the data bundle: none):

> Quiet Tuesday — 5 reorder flags across 3 shops, 1 shop over mechanic capacity, and a Shimano brake delay at Trailhead threatens gravel builds just before their demo weekend.

1. Call Reyes at Shimano to confirm the brake shipment ETA. Trailhead has 0 gravel builds available until Monday, but the factory demo fleet arrives Saturday 20 June for a spring ride event. A 1–2 day slip puts demo builds in jeopardy. (cites: events, reorder.B02_TRAILHEAD.gravel_road)
2. Place reorders for commuter_ebike at Trailhead (70 on hand vs 78 p90 demand), Eastside Family (85 on hand vs 136 p90), and Harbor & Path (150 on hand vs 174 p90). Also reorder gravel_road at Harbor & Path (12 on hand vs 17 p90). That covers 4 of the 5 reorder flags. (cites: reorder.B02_TRAILHEAD.commuter_ebike, reorder.B03_SUBURBIA.commuter_ebike, reorder.B04_COASTAL.commuter_ebike, reorder.B04_COASTAL.gravel_road)
3. Add a mechanic at Downtown Flagship. Capacity is 26 against a peak-day p50 of 27.0 and p90 of 32.0 — the only shop flagged over capacity. The street fair will suppress walk-in traffic through Thursday, but the service bay still ran 15.0 today with the event already underway. (cites: staffing.B01_DOWNTOWN, today.B01_DOWNTOWN.service_bay, events)
4. Check whether the Trailhead Shimano delay can be worked around. The whiteboard says 0 gravel builds until Monday, but the reorder flag for Trailhead gravel_road (38 on hand, p90 demand 60) and the upcoming demo event both suggest you may need to source brakes elsewhere or borrow from Downtown (30 gravel on hand, HOLD decision). (cites: events, reorder.B02_TRAILHEAD.gravel_road, reorder.B01_DOWNTOWN.gravel_road)
