# End-to-end verification: three simulated days through the real pipeline

Run 2026-12-05T11:02:00. 20 of 20 checks passed. Wall time 168.3 s. Cloud calls: 0 (endpoints called: http://127.0.0.1:8082, http://127.0.0.1:8081/v1).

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
| 6 brief written, numbers verified | PASS | headline: Quiet Saturday across 4 shops — one shop dark, one data error to fix, and 5 reorder flags across 3 shops to ac / unverified numbers: [] |
| 3 street-fair note bends Downtown Tue-Thu down | PASS | days lowered: [('2026-06-16', 13.0, 0.0), ('2026-06-17', 14.0, 0.0), ('2026-06-18', 13.0, 0.0)]; 14-day delta -22.9% |
| 3b demo-fleet note was detected, dated and translated | PASS | statements for Trailhead: [('level_shift', 'gravel_road', [[5, 6]])] |
| 3d translation needed no retries and stayed under 60 s per note | PASS | 2 notes, 2 LLM calls, seconds per note [18.6, 23.8] |
| 3c routine Eastside note produced no event | PASS | notes sent to the translator: ['B01_DOWNTOWN', 'B02_TRAILHEAD'] |
| 4 sum and max aggregates valid | PASS | 24 rows; Trailhead gravel 14-day total p10/p50/p90 = 28/41/59; Downtown service 7-day peak = 23/27/31 |
| 5 whiteboard photo read | PASS | transcription: 'TRAILHEAD - SUPPLIER BOARD\nShimano brake shipment\ndelayed 5 days\n0 gravel builds available\nuntil Monday\n- call Reyes re: ETA'; categories ['gravel_road', 'service_bay']; direction up; days 5 |
| 5b the photo's constraint reached the forecast (gravel builds cut to at most half until Monday) | PASS | Trailhead gravel, 16 to 21 June: unsteered median total 16, steered 0; per day [('06-16', 1.0, 0.0), ('06-17', 1.0, 0.0), ('06-18', 2.0, 0.0), ('06-19', 3.0, 0.0), ('06-20', 5.0, 0.0), ('06-21', 4.0, 0.0)] |
| 5c every note translated in one call, each under 60 s | PASS | 3 notes, 1 LLM calls, seconds per note [0.0, 0.0, 9.1] |
| 7 unchanged notes are carried forward by arithmetic, with no LLM call | PASS | day 3: 3 notes, 1 LLM call(s); carried: [('B01_DOWNTOWN', {'shift_days': 1, 'statements_past_and_dropped': 0, 'translated_on': '2026-06-14'}), ('B02_TRAILHEAD', {'shift_days': 1, 'statements_past_and_dropped': 0, 'translated_on': '2026-06-14'})] |
| 7b a carried note keeps exactly the size it was first given | PASS | day 2: ['with a height about 0.40 of the context range./gravel_road', 'with a height about 0.50 of the context range./commuter_ebike', 'with a height about 0.50 of the context range./service_bay']; day 3: ['with a height about 0.40 of the context range./gravel_road', 'with a height about 0.50 of the context range./commuter_ebike', 'with a height about 0.50 of the context range./service_bay'] |
| 7c the carried street fair sits on steps 0 to 2 on day 3 (Tue to Thu) | PASS | episodes [[[0, 2]], [[0, 2]], [[0, 2]]] |
| 8 ops-brief counts match the computed counts and no number is spelled out | PASS | count problems per day: {'chaos': [], 'steering': [], 'whiteboard': []}; attempts per day: {'chaos': 1, 'steering': 1, 'whiteboard': 1}; counts: {'chaos': {'shops_total': 4, 'missing_report_count': 1, 'quarantined_entry_count': 1, 'out_of_band_alert_count': 2, 'reorder_flag_count': 5, 'shops_with_a_reorder_flag_count': 3, 'over_capacity_shop_count': 1, 'under_capacity_shop_count': 3, 'active_event_note_count': 0}, 'steering': {'shops_total': 4, 'missing_report_count': 0, 'quarantined_entry_count': 0, 'out_of_band_alert_count': 0, 'reorder_flag_count': 5, 'shops_with_a_reorder_flag_count': 3, 'over_capacity_shop_count': 2, 'under_capacity_shop_count': 2, 'active_event_note_count': 2}, 'whiteboard': {'shops_total': 4, 'missing_report_count': 0, 'quarantined_entry_count': 0, 'out_of_band_alert_count': 0, 'reorder_flag_count': 5, 'shops_with_a_reorder_flag_count': 3, 'over_capacity_shop_count': 2, 'under_capacity_shop_count': 2, 'active_event_note_count': 3}} |

## Observations (reported, not part of the pass count)

| Observation | Held this run | Evidence |
|---|---|---|
| demo-fleet note lifts Trailhead gravel by at least one unit that weekend | no | days raised: [] (a stated 50-60% lift on a series that sells 1 to 5 a day; Chronos-3 damps it, see docs/translator_bench_qwen4_low_stability.md) |

Second reads this run (the two-read rule for parsing): {"chaos": [{"branch_id": "B02_TRAILHEAD", "reads": 2, "first_read_problems": ["gives a direction for an event it says does not exist"], "used": "second"}], "steering": [], "whiteboard": []}

## Time per stage (seconds)

| Day | Preset | Feed | Qwen4 parse | Python guard | Qwen4 translate | Chronos-3 | Qwen4 brief | Total |
|---|---|---|---|---|---|---|---|---|
| 2026-06-13 | chaos | 0.2 | 22.5 | 0.2 | 0.0 | 3.9 | 9.6 | 37.6 |
| 2026-06-14 | steering | 8.1 | 15.2 | 0.2 | 43.3 | 6.2 | 8.5 | 82.6 |
| 2026-06-15 | whiteboard | 0.2 | 22.4 | 0.2 | 9.3 | 3.8 | 8.6 | 45.6 |

Chronos-3 calls inside the forecast stage (ms): chaos: {'baseline': 1553, 'sum14': 330, 'max7': 266, 'backtest': 487}; steering: {'baseline': 713, 'steered': 3662, 'baseline_no_cross_learning': 511, 'sum14': 241, 'max7': 251, 'backtest': 515}; whiteboard: {'baseline': 673, 'steered': 376, 'baseline_no_cross_learning': 507, 'sum14': 287, 'max7': 259, 'backtest': 519}

GPU memory at the end: GPU 0 10936 of 24576 MiB, GPU 1 23086 of 24576 MiB

## Day 2026-06-13 (chaos)

| Branch | Status | Numbers from | What Qwen4 extracted |
|---|---|---|---|
| B01_DOWNTOWN | ACCEPTED | pos_export | units {'commuter_ebike': 17, 'gravel_road': 0, 'service_bay': 14}; event False None to None none; explains today: Steady walk-in traffic, nothing unusual to flag. |
| B02_TRAILHEAD | ACCEPTED | pos_export | units {'commuter_ebike': 1, 'gravel_road': 1, 'service_bay': 5}; event False None to None none; explains today: County closed the canyon access road at 9am after an overnight washout, so almost nobody could reach the shop. Manager states the export numbers are real, not a mistake. |
| B03_SUBURBIA | QUARANTINED_TYPO | message_text | units {'commuter_ebike': 42, 'gravel_road': 3, 'service_bay': 15}; event False None to None none; explains today: None |
| B04_COASTAL | MISSING_REPORT | none | units {'commuter_ebike': None, 'gravel_road': None, 'service_bay': None}; event False None to None none; explains today: None |

Out-of-band today: B02_TRAILHEAD commuter_ebike actual 1 vs 5% floor 3 (median 7); B02_TRAILHEAD service_bay actual 5 vs 5% floor 12 (median 17)

Ops brief (numbers not found in the data bundle: none):

> Quiet Saturday across 4 shops — one shop dark, one data error to fix, and 5 reorder flags across 3 shops to action before the weekend rush.

1. Reorder commuter_e-bikes at Trailhead Outpost (70 on hand vs. 14-day p50 demand of 62 and p90 of 84) and at Eastside Family (85 on hand vs. p50 of 102 and p90 of 135). (cites: reorder.B02_TRAILHEAD.commuter_ebike, reorder.B03_SUBURBIA.commuter_ebike)
2. Reorder gravel/road bikes at Trailhead Outpost (38 on hand vs. p50 of 39 and p90 of 58) and at Harbor & Path (12 on hand vs. p50 of 10 and p90 of 19). (cites: reorder.B02_TRAILHEAD.gravel_road, reorder.B04_COASTAL.gravel_road)
3. Reorder commuter_e-bikes at Harbor & Path (150 on hand vs. p50 of 143 and p90 of 184). The margin is tight and the shop's week-over-week commuter_e-bike trend is already -37.0%, so getting ahead of it now is worth it. (cites: reorder.B04_COASTAL.commuter_ebike)
4. Follow up with Eastside Family to correct the quarantined commuter_e-bike entry (reported 42 vs. same-weekday median 10). Until that's resolved, the shop's commuter_e-bike demand picture is incomplete and the reorder case rests on trailing data alone. (cites: alerts.B03_SUBURBIA.QUARANTINED_TYPO)

## Day 2026-06-14 (steering)

| Branch | Status | Numbers from | What Qwen4 extracted |
|---|---|---|---|
| B01_DOWNTOWN | EVENT_DETECTED | pos_export | units {'commuter_ebike': 8, 'gravel_road': 2, 'service_bay': 10}; event True 2026-06-16 to 2026-06-18 down; explains today: None provided. |
| B02_TRAILHEAD | EVENT_DETECTED | pos_export | units {'commuter_ebike': 3, 'gravel_road': 7, 'service_bay': 16}; event True 2026-06-20 to 2026-06-21 up; explains today: None |
| B03_SUBURBIA | ACCEPTED | message_text | units {'commuter_ebike': 7, 'gravel_road': 2, 'service_bay': 7}; event False None to None none; explains today: None |
| B04_COASTAL | ACCEPTED | pos_export | units {'commuter_ebike': 18, 'gravel_road': 2, 'service_bay': 13}; event False None to None none; explains today: None |

Note for B01_DOWNTOWN (manager_note): 1 attempt(s), 18.6 s, thinking tokens 634, cached False

> Sun close at Downtown, numbers are in the POS export. Heads up for planning: Street fair closes our main parking lot next Tuesday through Thursday; expect foot traffic to drop sharply until Friday.

- `level_shift` on `commuter_ebike`, steps [[1, 3]]: a temporary negative level shift, occurring at 1 step into the forecast window, returning to the previous baseline 4 steps into the forecast window, with a height about 0.50 of the context range.
- `level_shift` on `gravel_road`, steps [[1, 3]]: a temporary negative level shift, occurring at 1 step into the forecast window, returning to the previous baseline 4 steps into the forecast window, with a height about 0.40 of the context range.
- `level_shift` on `service_bay`, steps [[1, 3]]: a temporary negative level shift, occurring at 1 step into the forecast window, returning to the previous baseline 4 steps into the forecast window, with a height about 0.50 of the context range.

Note for B02_TRAILHEAD (manager_note): 1 attempt(s), 23.8 s, thinking tokens 2000, cached False

> Trailhead Sun wrap, numbers in the export. Planning note: Factory gravel demo fleet arrives Saturday morning for our 2-day spring ride event. Last two demo weekends lifted our gravel sales roughly 50-60%.

- `level_shift` on `gravel_road`, steps [[5, 6]]: a temporary positive level shift, occurring at 5 steps into the forecast window, returning to the previous baseline 7 steps into the forecast window, with a height about 0.13 of the context range.

| Branch | Category | Days moved (unsteered to steered median) | 14-day change |
|---|---|---|---|
| B01_DOWNTOWN | commuter_ebike | 06-16: 13 to 0, 06-17: 14 to 0, 06-18: 13 to 0, 06-19: 12 to 13, 06-20: 16 to 15, 06-21: 6 to 8, 06-24: 14 to 13, 06-25: 14 to 13, 06-27: 16 to 15, 06-28: 8 to 9 | -22.9% |
| B01_DOWNTOWN | gravel_road | 06-16: 1 to 0, 06-17: 1 to 0, 06-18: 1 to 0, 06-27: 2 to 1 | -30.8% |
| B01_DOWNTOWN | service_bay | 06-15: 24 to 23, 06-16: 23 to 10, 06-17: 23 to 8, 06-18: 22 to 9, 06-19: 21 to 19, 06-22: 24 to 23, 06-23: 23 to 22, 06-24: 23 to 22, 06-25: 22 to 21, 06-26: 21 to 20, 06-28: 11 to 10 | -17.5% |
| B02_TRAILHEAD | commuter_ebike | 06-18: 3 to 4, 06-20: 5 to 6, 06-21: 4 to 5, 06-22: 2 to 3, 06-23: 2 to 3, 06-25: 3 to 4 | 12.0% |
| B02_TRAILHEAD | gravel_road | 06-19: 3 to 4, 06-26: 3 to 4 | 5.9% |
| B02_TRAILHEAD | service_bay | 06-16: 9 to 10, 06-19: 15 to 16, 06-23: 9 to 10 | 1.7% |

Ops brief (numbers not found in the data bundle: none):

> 5 reorder flags across 3 shops; 2 shops over mechanic capacity

1. Reorder commuter e-bikes at Trailhead Outpost (70 on hand, 14-day demand p50 of 59) and gravel road at Trailhead Outpost (38 on hand, 14-day demand p50 of 41); the forecast has steered Trailhead's gravel demand up 5.9% and commuter e-bike demand up 12.0% for the coming fortnight. (cites: reorder.B02_TRAILHEAD.commuter_ebike, reorder.B02_TRAILHEAD.gravel_road, steering.B02_TRAILHEAD.gravel_road, steering.B02_TRAILHEAD.commuter_ebike)
2. Reorder commuter e-bikes at Eastside Family (85 on hand, 14-day demand p50 of 100) and at Harbor & Path (150 on hand, 14-day demand p50 of 149); also reorder gravel road at Harbor & Path (12 on hand, 14-day demand p50 of 10). (cites: reorder.B03_SUBURBIA.commuter_ebike, reorder.B04_COASTAL.commuter_ebike, reorder.B04_COASTAL.gravel_road)
3. Add mechanic coverage at Downtown Flagship and Trailhead Outpost. Downtown's peak-day median is 27 work orders against a capacity of 26; Trailhead's peak-day median is 19 against a capacity of 18. Both are flagged over capacity, and 2 shops chainwide carry that flag. (cites: staffing.B01_DOWNTOWN, staffing.B02_TRAILHEAD, summary_counts.over_capacity_shop_count)
4. Downtown Flagship manager notes a street fair closing the main parking lot from 16–18 June. The forecast has already steered service-bay demand down 17.5% and commuter e-bike demand down 22.9% for that window. Consider shifting a mechanic from Downtown to Trailhead, where service-bay demand is steered up 1.7% and the shop is also over capacity. (cites: events.B01_DOWNTOWN, steering.B01_DOWNTOWN.service_bay, steering.B01_DOWNTOWN.commuter_ebike, staffing.B02_TRAILHEAD)

## Day 2026-06-15 (whiteboard)

| Branch | Status | Numbers from | What Qwen4 extracted |
|---|---|---|---|
| B01_DOWNTOWN | ACCEPTED | pos_export | units {'commuter_ebike': 11, 'gravel_road': 3, 'service_bay': 26}; event False None to None none; explains today: Steady walk-in traffic, nothing unusual to flag. |
| B02_TRAILHEAD | EVENT_DETECTED | pos_export | units {'commuter_ebike': 1, 'gravel_road': 2, 'service_bay': 14}; event False None to None none; explains today: None provided. Manager deferred to the POS export and referenced a supplier update on the whiteboard (photo attached, not transcribed). |
| B02_TRAILHEAD | (photo) | whiteboard | {"transcription": "TRAILHEAD - SUPPLIER BOARD / Shimano brake shipment / delayed 5 days / 0 gravel builds available / until Monday / - call Reyes re: ETA", "constraint_detected": true, "constraint_summary": "Supply constraint \u2014 a delayed Shimano brake shipment limits incoming stock, leaving zero gravel builds available until Monday.", "affected_categories": ["gravel_road", "service_bay"], "expected_direction": "up", "duration_days": 5, "ends_on_weekday": "Monday"} |
| B03_SUBURBIA | ACCEPTED | message_text | units {'commuter_ebike': 9, 'gravel_road': 0, 'service_bay': 16}; event False None to None none; explains today: No explanation given for today's numbers. |
| B04_COASTAL | ACCEPTED | pos_export | units {'commuter_ebike': 2, 'gravel_road': 0, 'service_bay': 10}; event False None to None none; explains today: None |

Note for B01_DOWNTOWN (manager_note): 1 attempt(s), 0.0 s, thinking tokens 634, cached True

> Sun close at Downtown, numbers are in the POS export. Heads up for planning: Street fair closes our main parking lot next Tuesday through Thursday; expect foot traffic to drop sharply until Friday.

- `level_shift` on `commuter_ebike`, steps [[0, 2]]: a temporary negative level shift, occurring at 0 steps into the forecast window, returning to the previous baseline 3 steps into the forecast window, with a height about 0.50 of the context range.
- `level_shift` on `gravel_road`, steps [[0, 2]]: a temporary negative level shift, occurring at 0 steps into the forecast window, returning to the previous baseline 3 steps into the forecast window, with a height about 0.40 of the context range.
- `level_shift` on `service_bay`, steps [[0, 2]]: a temporary negative level shift, occurring at 0 steps into the forecast window, returning to the previous baseline 3 steps into the forecast window, with a height about 0.50 of the context range.

Note for B02_TRAILHEAD (manager_note): 1 attempt(s), 0.0 s, thinking tokens 2000, cached True

> Trailhead Sun wrap, numbers in the export. Planning note: Factory gravel demo fleet arrives Saturday morning for our 2-day spring ride event. Last two demo weekends lifted our gravel sales roughly 50-60%.

- `level_shift` on `gravel_road`, steps [[4, 5]]: a temporary positive level shift, occurring at 4 steps into the forecast window, returning to the previous baseline 6 steps into the forecast window, with a height about 0.13 of the context range.

Note for B02_TRAILHEAD (whiteboard_photo): 1 attempt(s), 9.1 s, thinking tokens 539, cached False

> Shop whiteboard: TRAILHEAD - SUPPLIER BOARD / Shimano brake shipment / delayed 5 days / 0 gravel builds available / until Monday / - call Reyes re: ETA

- `level_shift` on `gravel_road`, steps [[0, 5]]: a temporary negative level shift, occurring at 0 steps into the forecast window, returning to the previous baseline 6 steps into the forecast window, with values at exactly 0 while it lasts.

| Branch | Category | Days moved (unsteered to steered median) | 14-day change |
|---|---|---|---|
| B01_DOWNTOWN | commuter_ebike | 06-16: 13 to 0, 06-17: 13 to 0, 06-18: 13 to 0, 06-19: 12 to 13, 06-21: 6 to 7, 06-26: 14 to 13 | -22.1% |
| B01_DOWNTOWN | gravel_road | 06-16: 1 to 0, 06-17: 1 to 0, 06-18: 1 to 0, 06-22: 0 to 1, 06-27: 2 to 1 | -23.1% |
| B01_DOWNTOWN | service_bay | 06-16: 23 to 11, 06-17: 23 to 10, 06-18: 22 to 11, 06-19: 21 to 19, 06-22: 24 to 25, 06-23: 24 to 23, 06-26: 21 to 20, 06-29: 24 to 25 | -13.2% |
| B02_TRAILHEAD | commuter_ebike | 06-18: 3 to 4, 06-20: 6 to 5, 06-21: 5 to 4, 06-25: 3 to 4, 06-27: 6 to 5 | -1.9% |
| B02_TRAILHEAD | gravel_road | 06-16: 1 to 0, 06-17: 1 to 0, 06-18: 2 to 0, 06-19: 3 to 0, 06-20: 5 to 0, 06-21: 4 to 0, 06-22: 1 to 2, 06-26: 4 to 3, 06-27: 5 to 4, 06-28: 5 to 4 | -48.6% |
| B02_TRAILHEAD | service_bay | 06-16: 10 to 11, 06-18: 12 to 13, 06-23: 10 to 11, 06-24: 9 to 10, 06-25: 12 to 13 | 2.7% |

Ops brief (numbers not found in the data bundle: none):

> 5 reorder flags across 3 shops; 2 shops over mechanic capacity. Street fair will depress Downtown traffic Tuesday through Thursday.

1. Place reorders for commuter e-bikes at Trailhead Outpost (70 on hand, 14-day demand p90 of 83), Eastside Family (85 on hand, p90 of 145), and Harbor & Path (150 on hand, p90 of 185). (cites: reorder.B02_TRAILHEAD.commuter_ebike, reorder.B03_SUBURBIA.commuter_ebike, reorder.B04_COASTAL.commuter_ebike)
2. Place reorders for gravel/road bikes at Trailhead Outpost (38 on hand, p90 of 66) and Harbor & Path (12 on hand, p90 of 18). Note the Shimano brake shipment is delayed 5 days with 0 gravel builds available until Monday — call Reyes for an updated ETA before committing. (cites: reorder.B02_TRAILHEAD.gravel_road, reorder.B04_COASTAL.gravel_road, events[2])
3. Add a mechanic at Downtown Flagship today. Capacity is 26 but peak-day work orders hit a p50 of 28 and p90 of 32. The street fair closing the parking lot June 16–18 should ease demand those days, but the rest of the week will be normal. (cites: staffing.B01_DOWNTOWN, events[0])
4. Add a mechanic at Trailhead Outpost. Capacity is 18 but peak-day work orders reach a p50 of 19 and p90 of 22. The spring ride event June 20–21 with the factory gravel demo fleet will likely push service demand higher. (cites: staffing.B02_TRAILHEAD, events[1])
