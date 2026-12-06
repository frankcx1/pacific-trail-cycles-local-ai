# End-to-end verification: three simulated days through the real pipeline

Run 2026-12-05T11:35:14. 23 of 23 checks passed. Wall time 216.6 s. Cloud calls: 0 (endpoints called: http://127.0.0.1:8082, http://127.0.0.1:8081/v1).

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
| 6 brief written, numbers verified | PASS | headline: Pacific Trail Cycles — Saturday 13 June 2026 Brief / unverified numbers: [] |
| 3 street-fair note bends Downtown Tue-Thu down | PASS | days lowered: [('2026-06-16', 13.0, 6.0), ('2026-06-17', 14.0, 6.0), ('2026-06-18', 13.0, 6.0)]; 14-day delta -14.3% |
| 3b demo-fleet note was detected, dated and translated | PASS | statements for Trailhead: [('level_shift', 'gravel_road', [[5, 6]])] |
| 3d translation needed no retries and stayed under 60 s per note | PASS | 2 notes, 2 LLM calls, seconds per note [21.6, 9.0] |
| 3c routine Eastside note produced no event | PASS | notes sent to the translator: ['B01_DOWNTOWN', 'B02_TRAILHEAD'] |
| 4 sum and max aggregates valid | PASS | 24 rows; Trailhead gravel 14-day total p10/p50/p90 = 28/41/59; Downtown service 7-day peak = 23/27/31 |
| 5 whiteboard photo read | PASS | transcription: 'TRAILHEAD - SUPPLIER BOARD\n\nShimano brake shipment\ndelayed 5 days\n0 gravel builds available\nuntil Monday\n\n- call Reyes re: ETA'; categories ['gravel_road']; direction none; days 5 |
| 5b the photo's constraint reached the forecast (gravel builds cut to at most half until Monday) | PASS | Trailhead gravel, 16 to 21 June: unsteered median total 16, steered 0; per day [('06-16', 1.0, 0.0), ('06-17', 1.0, 0.0), ('06-18', 2.0, 0.0), ('06-19', 3.0, 0.0), ('06-20', 5.0, 0.0), ('06-21', 4.0, 0.0)] |
| 5c every note translated in one call, each under 60 s | PASS | 3 notes, 1 LLM calls, seconds per note [0.0, 0.0, 23.9] |
| 9 the announced street fair plays out in the simulated sales and is not raised as an anomaly | PASS | Downtown actuals on 2026-06-16: {'commuter_ebike': 12.0, 'gravel_road': 0.0, 'service_bay': 15.0}; expected by the steered forecast, would have been flagged by numbers-only: [('service_bay', 15.0, 'steered p50 15', 'numbers-only 5% floor 17')]; Downtown anomaly flags: 0 |
| 9b the whiteboard limit plays out (no gravel builds sold at Trailhead) without an anomaly flag | PASS | Trailhead gravel sold 0; flags for it: [] |
| 9c day 4 needs no LLM translation at all (every active note is carried forward) | PASS | 3 active notes, 0 LLM calls, 3 carried; translate stage 69 ms; whole day 44.1 s |
| 7 unchanged notes are carried forward by arithmetic, with no LLM call | PASS | day 3: 3 notes, 1 LLM call(s); carried: [('B01_DOWNTOWN', {'shift_days': 1, 'statements_past_and_dropped': 0, 'translated_on': '2026-06-14'}), ('B02_TRAILHEAD', {'shift_days': 1, 'statements_past_and_dropped': 0, 'translated_on': '2026-06-14'})] |
| 7b a carried note keeps exactly the size it was first given | PASS | day 2: ['with a height about 0.2 of the context range./gravel_road', 'with a height about 0.25 of the context range./commuter_ebike', 'with a height about 0.38 of the context range./service_bay']; day 3: ['with a height about 0.2 of the context range./gravel_road', 'with a height about 0.25 of the context range./commuter_ebike', 'with a height about 0.38 of the context range./service_bay'] |
| 7c the carried street fair sits on steps 0 to 2 on day 3 (Tue to Thu) | PASS | episodes [[[0, 2]], [[0, 2]], [[0, 2]]] |
| 8 ops-brief counts match the computed counts and no number is spelled out | PASS | count problems per day: {'chaos': [], 'steering': [], 'whiteboard': [], 'day_after': []}; attempts per day: {'chaos': 2, 'steering': 1, 'whiteboard': 1, 'day_after': 2}; counts: {'chaos': {'shops_total': 4, 'missing_report_count': 1, 'quarantined_entry_count': 1, 'out_of_band_alert_count': 2, 'reorder_flag_count': 5, 'shops_with_a_reorder_flag_count': 3, 'over_capacity_shop_count': 1, 'under_capacity_shop_count': 3, 'active_event_note_count': 0}, 'steering': {'shops_total': 4, 'missing_report_count': 0, 'quarantined_entry_count': 0, 'out_of_band_alert_count': 0, 'reorder_flag_count': 5, 'shops_with_a_reorder_flag_count': 3, 'over_capacity_shop_count': 2, 'under_capacity_shop_count': 2, 'active_event_note_count': 2}, 'whiteboard': {'shops_total': 4, 'missing_report_count': 0, 'quarantined_entry_count': 0, 'out_of_band_alert_count': 0, 'reorder_flag_count': 5, 'shops_with_a_reorder_flag_count': 3, 'over_capacity_shop_count': 2, 'under_capacity_shop_count': 2, 'active_event_note_count': 3}, 'day_after': {'shops_total': 4, 'missing_report_count': 0, 'quarantined_entry_count': 0, 'out_of_band_alert_count': 0, 'reorder_flag_count': 5, 'shops_with_a_reorder_flag_count': 3, 'over_capacity_shop_count': 1, 'under_capacity_shop_count': 3, 'active_event_note_count': 3}} |

## Observations (reported, not part of the pass count)

| Observation | Held this run | Evidence |
|---|---|---|
| demo-fleet note lifts Trailhead gravel by at least one unit that weekend | no | days raised: [] (a stated 50-60% lift on a series that sells 1 to 5 a day; Chronos-3 damps it, see docs/translator_bench_qwen4_low_stability.md) |

Second reads this run (the two-read rule for parsing): {"chaos": [{"branch_id": "B02_TRAILHEAD", "reads": 2, "first_read_problems": ["gives a direction for an event it says does not exist"], "used": "first"}], "steering": [{"branch_id": "B02_TRAILHEAD", "reads": 2, "first_read_problems": ["gives a direction for an event it says does not exist"], "used": "second"}], "whiteboard": [], "day_after": [{"branch_id": "B02_TRAILHEAD", "reads": 2, "first_read_problems": ["gives a direction for an event it says does not exist"], "used": "second"}]}

## Time per stage (seconds)

| Day | Preset | Feed | Qwen4 parse | Python guard | Qwen4 translate | Chronos-3 | Qwen4 brief | Total |
|---|---|---|---|---|---|---|---|---|
| 2026-06-13 | chaos | 0.2 | 26.8 | 0.2 | 0.0 | 2.8 | 13.5 | 44.8 |
| 2026-06-14 | steering | 0.2 | 21.4 | 0.2 | 31.1 | 4.0 | 7.5 | 65.5 |
| 2026-06-15 | whiteboard | 0.2 | 22.5 | 0.2 | 24.1 | 3.8 | 9.0 | 61.0 |
| 2026-06-16 | day_after | 0.2 | 22.9 | 0.2 | 0.1 | 3.2 | 16.5 | 44.1 |

Chronos-3 calls inside the forecast stage (ms): chaos: {'baseline': 718, 'sum14': 282, 'max7': 273, 'backtest': 527}; steering: {'baseline': 689, 'steered': 360, 'baseline_no_cross_learning': 505, 'sum14': 262, 'max7': 269, 'backtest': 503}; whiteboard: {'baseline': 693, 'steered': 364, 'baseline_no_cross_learning': 499, 'sum14': 277, 'max7': 258, 'backtest': 488}; day_after: {'baseline': 738, 'steered': 333, 'baseline_no_cross_learning': 522, 'sum14': 254, 'max7': 269, 'backtest': 484}

GPU memory at the end: GPU 0 11075 of 24576 MiB, GPU 1 23861 of 24576 MiB

## Day 2026-06-13 (chaos)

| Branch | Status | Numbers from | What Qwen4 extracted |
|---|---|---|---|
| B01_DOWNTOWN | ACCEPTED | pos_export | units {'commuter_ebike': 17, 'gravel_road': 0, 'service_bay': 14}; event False None to None none; explains today: Steady walk-in traffic, nothing unusual to flag. |
| B02_TRAILHEAD | ACCEPTED | pos_export | units {'commuter_ebike': 1, 'gravel_road': 1, 'service_bay': 5}; event False None to None down; explains today: County closed the canyon access road at 9am after an overnight washout, so almost nobody could get to the shop. |
| B03_SUBURBIA | QUARANTINED_TYPO | message_text | units {'commuter_ebike': 42, 'gravel_road': 3, 'service_bay': 15}; event False None to None none; explains today: None |
| B04_COASTAL | MISSING_REPORT | none | units {'commuter_ebike': None, 'gravel_road': None, 'service_bay': None}; event False None to None none; explains today: None |

Out-of-band today: B02_TRAILHEAD commuter_ebike actual 1 vs 5% floor 3 (median 7); B02_TRAILHEAD service_bay actual 5 vs 5% floor 12 (median 17)

Ops brief (numbers not found in the data bundle: none):

> Pacific Trail Cycles — Saturday 13 June 2026 Brief

1. Reorder commuter e-bikes at Trailhead Outpost (stock on hand 70 vs 14-day p50 demand of 62) and at Eastside Family (stock on hand 85 vs 14-day p50 demand of 102). (cites: reorder.B02_TRAILHEAD.commuter_ebike, reorder.B03_SUBURBIA.commuter_ebike)
2. Reorder gravel/road bikes at Trailhead Outpost (stock on hand 38 vs 14-day p50 demand of 39) and at Harbor & Path (stock on hand 12 vs 14-day p50 demand of 10). (cites: reorder.B02_TRAILHEAD.gravel_road, reorder.B04_COASTAL.gravel_road)
3. Reorder commuter e-bikes at Harbor & Path (stock on hand 150 vs 14-day p50 demand of 143). (cites: reorder.B04_COASTAL.commuter_ebike)
4. Chase the missing report from Harbor & Path. The manager promised numbers tonight; if they don't arrive, escalate. (cites: alerts)

## Day 2026-06-14 (steering)

| Branch | Status | Numbers from | What Qwen4 extracted |
|---|---|---|---|
| B01_DOWNTOWN | EVENT_DETECTED | pos_export | units {'commuter_ebike': 8, 'gravel_road': 2, 'service_bay': 10}; event True 2026-06-16 to 2026-06-18 down; explains today: None |
| B02_TRAILHEAD | EVENT_DETECTED | pos_export | units {'commuter_ebike': 3, 'gravel_road': 7, 'service_bay': 16}; event True 2026-06-20 to 2026-06-21 up; explains today: None stated in the message; numbers came from the POS export only. |
| B03_SUBURBIA | ACCEPTED | message_text | units {'commuter_ebike': 7, 'gravel_road': 2, 'service_bay': 7}; event False None to None none; explains today: No explanation given for today's results. |
| B04_COASTAL | ACCEPTED | pos_export | units {'commuter_ebike': 18, 'gravel_road': 2, 'service_bay': 13}; event False None to None none; explains today: Nothing specific. Manager says breezy on the path, rentals steady, nothing to report. |

Note for B01_DOWNTOWN (manager_note): 1 attempt(s), 21.6 s, thinking tokens 1086, cached False

> Sun close at Downtown, numbers are in the POS export. Heads up for planning: Street fair closes our main parking lot next Tuesday through Thursday; expect foot traffic to drop sharply until Friday.

- `level_shift` on `commuter_ebike`, steps [[1, 3]]: a temporary negative level shift, occurring at 1 step into the forecast window, returning to the previous baseline 4 steps into the forecast window, with a height about 0.25 of the context range.
- `level_shift` on `gravel_road`, steps [[1, 3]]: a temporary negative level shift, occurring at 1 step into the forecast window, returning to the previous baseline 4 steps into the forecast window, with a height about 0.2 of the context range.
- `level_shift` on `service_bay`, steps [[1, 3]]: a temporary negative level shift, occurring at 1 step into the forecast window, returning to the previous baseline 4 steps into the forecast window, with a height about 0.38 of the context range.

Note for B02_TRAILHEAD (manager_note): 1 attempt(s), 9.0 s, thinking tokens 578, cached False

> Trailhead Sun wrap, numbers in the export. Planning note: Factory gravel demo fleet arrives Saturday morning for our 2-day spring ride event. Last two demo weekends lifted our gravel sales roughly 50-60%.

- `level_shift` on `gravel_road`, steps [[5, 6]]: a temporary positive level shift, occurring at 5 steps into the forecast window, returning to the previous baseline 7 steps into the forecast window, with a height about 0.13 of the context range.

| Branch | Category | Days moved (unsteered to steered median) | 14-day change |
|---|---|---|---|
| B01_DOWNTOWN | commuter_ebike | 06-15: 11 to 10, 06-16: 13 to 6, 06-17: 14 to 6, 06-18: 13 to 6, 06-20: 16 to 15, 06-21: 6 to 7, 06-24: 14 to 13, 06-25: 14 to 13 | -14.3% |
| B01_DOWNTOWN | gravel_road | 06-16: 1 to 0, 06-17: 1 to 0, 06-18: 1 to 0, 06-23: 1 to 0, 06-27: 2 to 1 | -38.5% |
| B01_DOWNTOWN | service_bay | 06-15: 24 to 23, 06-16: 23 to 13, 06-17: 23 to 12, 06-18: 22 to 13, 06-19: 21 to 19, 06-22: 24 to 23, 06-23: 23 to 22, 06-24: 23 to 22, 06-25: 22 to 21, 06-26: 21 to 20 | -13.3% |
| B02_TRAILHEAD | commuter_ebike | 06-18: 3 to 4, 06-20: 5 to 6, 06-21: 4 to 5, 06-22: 2 to 3, 06-23: 2 to 3, 06-25: 3 to 4 | 12.0% |
| B02_TRAILHEAD | gravel_road | 06-19: 3 to 4, 06-26: 3 to 4 | 5.9% |
| B02_TRAILHEAD | service_bay | 06-16: 9 to 10, 06-19: 15 to 16, 06-23: 9 to 10 | 1.7% |

Ops brief (numbers not found in the data bundle: none):

> Quiet Sunday; 5 reorder flags across 3 shops, 2 shops over mechanic capacity, and 2 upcoming events worth preparing for.

1. Place reorders for commuter e-bikes at Trailhead Outpost (70 on hand vs. 14-day p90 demand of 80) and Eastside Family (85 on hand vs. p90 of 132). (cites: reorder.B02_TRAILHEAD.commuter_ebike, reorder.B03_SUBURBIA.commuter_ebike)
2. Place reorders for gravel/road bikes at Trailhead Outpost (38 on hand vs. p90 of 59) and Harbor & Path (12 on hand vs. p90 of 18). Trailhead's stock is especially tight ahead of the spring ride event on June 20–21, when past demo weekends have lifted gravel sales roughly 50–60%. (cites: reorder.B02_TRAILHEAD.gravel_road, reorder.B04_COASTAL.gravel_road, events)
3. Add mechanic coverage at Downtown Flagship and Trailhead Outpost. Downtown's peak-day median is 27 work orders against a capacity of 26; Trailhead's peak-day median is 19 against a capacity of 18. Both are flagged over capacity. (cites: staffing.B01_DOWNTOWN, staffing.B02_TRAILHEAD)
4. Review Downtown Flagship's commuter e-bike and gravel/road forecasts. The model has steered both down sharply (e-bike −14.3%, gravel/road −38.5% over the next 14 days) because of the street fair closing the parking lot June 16–18. Confirm the markdowns look right and consider a short promo to pull in foot traffic while the lot is blocked. (cites: steering, events)

## Day 2026-06-15 (whiteboard)

| Branch | Status | Numbers from | What Qwen4 extracted |
|---|---|---|---|
| B01_DOWNTOWN | ACCEPTED | pos_export | units {'commuter_ebike': 11, 'gravel_road': 3, 'service_bay': 26}; event False None to None none; explains today: Steady walk-in traffic, nothing unusual to flag. |
| B02_TRAILHEAD | EVENT_DETECTED | pos_export | units {'commuter_ebike': 1, 'gravel_road': 2, 'service_bay': 14}; event False None to None none; explains today: None |
| B02_TRAILHEAD | (photo) | whiteboard | {"transcription": "TRAILHEAD - SUPPLIER BOARD /  / Shimano brake shipment / delayed 5 days / 0 gravel builds available / until Monday /  / - call Reyes re: ETA", "constraint_detected": true, "constraint_summary": "Supply constraint. A delayed Shimano brake shipment leaves 0 gravel builds available until Monday.", "affected_categories": ["gravel_road"], "expected_direction": "none", "duration_days": 5, "ends_on_weekday": "Monday"} |
| B03_SUBURBIA | ACCEPTED | message_text | units {'commuter_ebike': 9, 'gravel_road': 0, 'service_bay': 16}; event False None to None none; explains today: none |
| B04_COASTAL | ACCEPTED | pos_export | units {'commuter_ebike': 2, 'gravel_road': 0, 'service_bay': 10}; event False None to None none; explains today: None |

Note for B01_DOWNTOWN (manager_note): 1 attempt(s), 0.0 s, thinking tokens 1086, cached True

> Sun close at Downtown, numbers are in the POS export. Heads up for planning: Street fair closes our main parking lot next Tuesday through Thursday; expect foot traffic to drop sharply until Friday.

- `level_shift` on `commuter_ebike`, steps [[0, 2]]: a temporary negative level shift, occurring at 0 steps into the forecast window, returning to the previous baseline 3 steps into the forecast window, with a height about 0.25 of the context range.
- `level_shift` on `gravel_road`, steps [[0, 2]]: a temporary negative level shift, occurring at 0 steps into the forecast window, returning to the previous baseline 3 steps into the forecast window, with a height about 0.2 of the context range.
- `level_shift` on `service_bay`, steps [[0, 2]]: a temporary negative level shift, occurring at 0 steps into the forecast window, returning to the previous baseline 3 steps into the forecast window, with a height about 0.38 of the context range.

Note for B02_TRAILHEAD (manager_note): 1 attempt(s), 0.0 s, thinking tokens 578, cached True

> Trailhead Sun wrap, numbers in the export. Planning note: Factory gravel demo fleet arrives Saturday morning for our 2-day spring ride event. Last two demo weekends lifted our gravel sales roughly 50-60%.

- `level_shift` on `gravel_road`, steps [[4, 5]]: a temporary positive level shift, occurring at 4 steps into the forecast window, returning to the previous baseline 6 steps into the forecast window, with a height about 0.13 of the context range.

Note for B02_TRAILHEAD (whiteboard_photo): 1 attempt(s), 23.9 s, thinking tokens 2000, cached False

> Shop whiteboard: TRAILHEAD - SUPPLIER BOARD /  / Shimano brake shipment / delayed 5 days / 0 gravel builds available / until Monday /  / - call Reyes re: ETA

- `level_shift` on `gravel_road`, steps [[0, 5]]: a temporary negative level shift, occurring at 0 steps into the forecast window, returning to the previous baseline 6 steps into the forecast window, with values at exactly 0 while it lasts.

| Branch | Category | Days moved (unsteered to steered median) | 14-day change |
|---|---|---|---|
| B01_DOWNTOWN | commuter_ebike | 06-16: 13 to 8, 06-17: 13 to 8, 06-18: 13 to 8, 06-22: 11 to 10, 06-25: 14 to 13, 06-26: 14 to 13, 06-27: 15 to 16 | -9.9% |
| B01_DOWNTOWN | gravel_road | 06-16: 1 to 0, 06-17: 1 to 0, 06-18: 1 to 0, 06-27: 2 to 1 | -30.8% |
| B01_DOWNTOWN | service_bay | 06-16: 23 to 15, 06-17: 23 to 15, 06-18: 22 to 15, 06-19: 21 to 20, 06-20: 19 to 20, 06-22: 24 to 25, 06-23: 24 to 23, 06-26: 21 to 20, 06-29: 24 to 25 | -8.0% |
| B02_TRAILHEAD | commuter_ebike | 06-18: 3 to 4, 06-20: 6 to 5, 06-21: 5 to 4, 06-25: 3 to 4, 06-27: 6 to 5 | -1.9% |
| B02_TRAILHEAD | gravel_road | 06-16: 1 to 0, 06-17: 1 to 0, 06-18: 2 to 0, 06-19: 3 to 0, 06-20: 5 to 0, 06-21: 4 to 0, 06-22: 1 to 2, 06-26: 4 to 3, 06-27: 5 to 4, 06-28: 5 to 4 | -48.6% |
| B02_TRAILHEAD | service_bay | 06-16: 10 to 11, 06-18: 12 to 13, 06-23: 10 to 11, 06-24: 9 to 10, 06-25: 12 to 13 | 2.7% |

Ops brief (numbers not found in the data bundle: none):

> 3 shops need reorders; 2 shops are over mechanic capacity; gravel demand is being cut sharply at Downtown and Trailhead this week

1. Place reorders for commuter e-bikes at 3 shops: Trailhead Outpost (70 on hand vs. 83 at p90), Eastside Family (85 on hand vs. 145 at p90), and Harbor & Path (150 on hand vs. 185 at p90). Also reorder gravel/road at Trailhead Outpost (38 on hand vs. 66 at p90) and Harbor & Path (12 on hand vs. 18 at p90). (cites: reorder.B02_TRAILHEAD.commuter_ebike, reorder.B02_TRAILHEAD.gravel_road, reorder.B03_SUBURBIA.commuter_ebike, reorder.B04_COASTAL.commuter_ebike, reorder.B04_COASTAL.gravel_road)
2. Add a second mechanic at Downtown Flagship and Trailhead Outpost. Downtown's peak-day median is 28 work orders against a capacity of 26; Trailhead's is 19 against 18. The steering model has already trimmed Downtown's service-bay forecast by 8.0% and Trailhead's gravel forecast by 48.6% for the coming 14 days, partly reflecting a street fair closing Downtown's lot Tue-Thu and a Shimano brake shipment delay at Trailhead, but both shops still sit above capacity. (cites: staffing.B01_DOWNTOWN, staffing.B02_TRAILHEAD, steering.B01_DOWNTOWN.service_bay, steering.B02_TRAILHEAD.gravel_road, events.B01_DOWNTOWN, events.B02_TRAILHEAD)
3. Expedite the commuter e-bike reorder for Eastside Family. Demand dropped 36.8% week-over-week (43 units in the last 7 days), yet stock on hand is only 85 against a 14-day p90 of 145. The gap is wide enough that a demand bounce would leave the shop short mid-week. (cites: reorder.B03_SUBURBIA.commuter_ebike, today.B03_SUBURBIA.commuter_ebike)
4. Confirm the Shimano brake shipment ETA with Reyes before the Trailhead spring ride event on Saturday. The whiteboard note says the shipment is delayed 5 days with 0 gravel builds available through Monday; the event runs June 20-21 and past demo weekends lifted gravel sales 50-60%. If the shipment slips past Friday, source brake sets from Downtown Flagship, which holds 30 gravel/road units and is on HOLD. (cites: events.B02_TRAILHEAD, reorder.B01_DOWNTOWN.gravel_road, reorder.B02_TRAILHEAD.gravel_road)

## Day 2026-06-16 (day_after)

| Branch | Status | Numbers from | What Qwen4 extracted |
|---|---|---|---|
| B01_DOWNTOWN | ACCEPTED | pos_export | units {'commuter_ebike': 12, 'gravel_road': 0, 'service_bay': 15}; event False None to None none; explains today: Steady walk-in traffic, nothing unusual to flag. |
| B02_TRAILHEAD | ACCEPTED | pos_export | units {'commuter_ebike': 1, 'gravel_road': 0, 'service_bay': 6}; event False None to None none; explains today: None stated. Manager message says only that the group ride went out on time and the shop was busy after — no figures given. |
| B03_SUBURBIA | ACCEPTED | message_text | units {'commuter_ebike': 7, 'gravel_road': 0, 'service_bay': 9}; event False None to None none; explains today: No explanation given for today's results. |
| B04_COASTAL | ACCEPTED | pos_export | units {'commuter_ebike': 6, 'gravel_road': 0, 'service_bay': 10}; event False None to None none; explains today: None provided. Manager message only notes breezy conditions and steady rentals. |

Note for B01_DOWNTOWN (manager_note): 1 attempt(s), 0.0 s, thinking tokens 1086, cached True

> Sun close at Downtown, numbers are in the POS export. Heads up for planning: Street fair closes our main parking lot next Tuesday through Thursday; expect foot traffic to drop sharply until Friday.

- `level_shift` on `commuter_ebike`, steps [[-1, 1]]: a temporary negative level shift, occurring at 1 step before the forecast window, returning to the previous baseline 2 steps into the forecast window, with a height about 0.25 of the context range.
- `level_shift` on `gravel_road`, steps [[-1, 1]]: a temporary negative level shift, occurring at 1 step before the forecast window, returning to the previous baseline 2 steps into the forecast window, with a height about 0.2 of the context range.
- `level_shift` on `service_bay`, steps [[-1, 1]]: a temporary negative level shift, occurring at 1 step before the forecast window, returning to the previous baseline 2 steps into the forecast window, with a height about 0.38 of the context range.

Note for B02_TRAILHEAD (manager_note): 1 attempt(s), 0.0 s, thinking tokens 578, cached True

> Trailhead Sun wrap, numbers in the export. Planning note: Factory gravel demo fleet arrives Saturday morning for our 2-day spring ride event. Last two demo weekends lifted our gravel sales roughly 50-60%.

- `level_shift` on `gravel_road`, steps [[3, 4]]: a temporary positive level shift, occurring at 3 steps into the forecast window, returning to the previous baseline 5 steps into the forecast window, with a height about 0.13 of the context range.

Note for B02_TRAILHEAD (whiteboard_photo): 1 attempt(s), 0.0 s, thinking tokens 2000, cached True

> Shop whiteboard: TRAILHEAD - SUPPLIER BOARD /  / Shimano brake shipment / delayed 5 days / 0 gravel builds available / until Monday /  / - call Reyes re: ETA

- `level_shift` on `gravel_road`, steps [[-1, 4]]: a temporary negative level shift, occurring at 1 step before the forecast window, returning to the previous baseline 5 steps into the forecast window, with values at exactly 0 while it lasts.

| Branch | Category | Days moved (unsteered to steered median) | 14-day change |
|---|---|---|---|
| B01_DOWNTOWN | commuter_ebike | 06-17: 13 to 10, 06-18: 13 to 10, 06-19: 11 to 13, 06-21: 5 to 7, 06-24: 13 to 14, 06-25: 13 to 14, 06-28: 9 to 8, 06-29: 10 to 11, 06-30: 10 to 12 | 1.2% |
| B01_DOWNTOWN | gravel_road | 06-17: 1 to 0, 06-18: 1 to 0 | -16.7% |
| B01_DOWNTOWN | service_bay | 06-17: 22 to 15, 06-18: 21 to 15, 06-20: 19 to 20, 06-21: 11 to 12, 06-22: 23 to 25, 06-23: 22 to 24, 06-24: 22 to 24, 06-25: 21 to 23, 06-26: 20 to 22, 06-27: 19 to 20, 06-28: 11 to 12, 06-29: 23 to 26, 06-30: 22 to 23 | 1.8% |
| B02_TRAILHEAD | commuter_ebike | 06-22: 2 to 3, 06-24: 2 to 3, 06-25: 3 to 4, 06-28: 5 to 4, 06-29: 2 to 3 | 6.5% |
| B02_TRAILHEAD | gravel_road | 06-17: 1 to 0, 06-18: 2 to 0, 06-19: 3 to 0, 06-20: 5 to 1, 06-21: 4 to 1, 06-24: 1 to 2, 06-26: 4 to 3, 06-29: 1 to 2 | -34.3% |
| B02_TRAILHEAD | service_bay | 06-19: 16 to 15, 06-23: 9 to 10, 06-26: 16 to 15, 06-29: 9 to 10, 06-30: 9 to 10 | 0.6% |

Ops brief (numbers not found in the data bundle: none):

> Tuesday, June 16 — 5 reorder flags across 3 shops, 1 shop over mechanic capacity, no missing reports or quarantined entries.

1. Reorder commuter_ebike at Trailhead Outpost — stock on hand is 70 against a 14-day p50 demand of 56.0 and p90 of 78.0. (cites: reorder.B02_TRAILHEAD.commuter_ebike)
2. Reorder commuter_ebike at Eastside Family — stock on hand is 85 against a 14-day p50 demand of 101.0 and p90 of 136.0. (cites: reorder.B03_SUBURBIA.commuter_ebike)
3. Reorder gravel_road at Harbor & Path — stock on hand is 12 against a 14-day p50 demand of 10.0 and p90 of 17.0. Also reorder commuter_ebike at Harbor & Path — stock on hand is 150 against a 14-day p50 demand of 137.0 and p90 of 174.0. (cites: reorder.B04_COASTAL.gravel_road, reorder.B04_COASTAL.commuter_ebike)
4. Downtown Flagship is the 1 shop over mechanic capacity: peak-day work orders p50 is 27.0 against a mechanic capacity of 26. Consider adding a mechanic or scheduling overtime for the next high-demand day. (cites: staffing.B01_DOWNTOWN)
