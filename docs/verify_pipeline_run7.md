# End-to-end verification: three simulated days through the real pipeline

Run 2026-12-05T10:08:02. 16 of 16 checks passed. Wall time 181.4 s. Cloud calls: 0 (endpoints called: http://127.0.0.1:8082, http://127.0.0.1:8081/v1).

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
| 6 brief written, numbers verified | PASS | headline: Quiet Saturday with one road closure, one missing report, and three reorder flags across the fleet / unverified numbers: [] |
| 3 street-fair note bends Downtown Tue-Thu down | PASS | days lowered: [('2026-06-16', 13.0, 1.0), ('2026-06-17', 14.0, 1.0), ('2026-06-18', 13.0, 2.0)]; 14-day delta -21.1% |
| 3b demo-fleet note was detected, dated and translated | PASS | statements for Trailhead: [('level_shift', 'gravel_road', [[5, 6]])] |
| 3d translation needed no retries and stayed under 60 s per note | PASS | 2 notes, 2 LLM calls, seconds per note [11.8, 10.5] |
| 3c routine Eastside note produced no event | PASS | notes sent to the translator: ['B01_DOWNTOWN', 'B02_TRAILHEAD'] |
| 4 sum and max aggregates valid | PASS | 24 rows; Trailhead gravel 14-day total p10/p50/p90 = 28/41/59; Downtown service 7-day peak = 23/27/31 |
| 5 whiteboard photo read | PASS | transcription: 'TRAILHEAD - SUPPLIER BOARD\n\nShimano brake shipment\n\ndelayed 5 days\n\n0 gravel builds available\n\nuntil Monday\n\n- call Reyes re: ETA'; categories ['gravel_road']; direction none; days None |
| 5b the photo's constraint reached the forecast (gravel builds cut to at most half until Monday) | PASS | Trailhead gravel, 16 to 21 June: unsteered median total 16, steered 7; per day [('06-16', 1.0, 0.0), ('06-17', 1.0, 0.0), ('06-18', 2.0, 0.0), ('06-19', 3.0, 0.0), ('06-20', 5.0, 4.0), ('06-21', 4.0, 3.0)] |
| 5c every note translated in one call, each under 60 s | PASS | 3 notes, 3 LLM calls, seconds per note [31.6, 18.1, 5.7] |

## Observations (reported, not part of the pass count)

| Observation | Held this run | Evidence |
|---|---|---|
| demo-fleet note lifts Trailhead gravel by at least one unit that weekend | no | days raised: [] (a stated 50-60% lift on a series that sells 1 to 5 a day; Chronos-3 damps it, see docs/translator_bench_qwen4_low_stability.md) |

Second reads this run (the two-read rule for parsing): {"chaos": [], "steering": [{"branch_id": "B02_TRAILHEAD", "reads": 2, "first_read_problems": ["gives a direction for an event it says does not exist"], "used": "second"}], "whiteboard": []}

## Time per stage (seconds)

| Day | Preset | Feed | Qwen4 parse | Python guard | Qwen4 translate | Chronos-3 | Qwen4 brief | Total |
|---|---|---|---|---|---|---|---|---|
| 2026-06-13 | chaos | 0.2 | 15.5 | 0.2 | 0.0 | 2.1 | 10.9 | 29.9 |
| 2026-06-14 | steering | 0.2 | 21.7 | 0.2 | 23.2 | 2.8 | 8.6 | 57.7 |
| 2026-06-15 | whiteboard | 0.2 | 19.9 | 0.2 | 55.9 | 3.2 | 11.9 | 92.2 |

Chronos-3 calls inside the forecast stage (ms): chaos: {'baseline': 716, 'sum14': 307, 'max7': 298, 'backtest': 515}; steering: {'baseline': 595, 'steered': 334, 'baseline_no_cross_learning': 494, 'sum14': 254, 'max7': 278, 'backtest': 490}; whiteboard: {'baseline': 713, 'steered': 329, 'baseline_no_cross_learning': 491, 'sum14': 278, 'max7': 294, 'backtest': 497}

GPU memory at the end: GPU 0 10744 of 24576 MiB, GPU 1 23107 of 24576 MiB

## Day 2026-06-13 (chaos)

| Branch | Status | Numbers from | What Qwen4 extracted |
|---|---|---|---|
| B01_DOWNTOWN | ACCEPTED | pos_export | units {'commuter_ebike': 17, 'gravel_road': 0, 'service_bay': 14}; event False None to None none; explains today: None |
| B02_TRAILHEAD | ACCEPTED | pos_export | units {'commuter_ebike': 1, 'gravel_road': 1, 'service_bay': 5}; event False None to None none; explains today: County closed the canyon access road at 9am after an overnight washout, so almost nobody could get to the shop. |
| B03_SUBURBIA | QUARANTINED_TYPO | message_text | units {'commuter_ebike': 42, 'gravel_road': 3, 'service_bay': 15}; event False None to None none; explains today: None |
| B04_COASTAL | MISSING_REPORT | none | units {'commuter_ebike': None, 'gravel_road': None, 'service_bay': None}; event False None to None none; explains today: None given. Manager reports the register is still being closed: rental returns ran late and the card reader batch has not settled. Numbers to follow tonight. |

Out-of-band today: B02_TRAILHEAD commuter_ebike actual 1 vs 5% floor 3 (median 7); B02_TRAILHEAD service_bay actual 5 vs 5% floor 12 (median 17)

Ops brief (numbers not found in the data bundle: none):

> Quiet Saturday with one road closure, one missing report, and three reorder flags across the fleet

1. Place reorders for Trailhead Outpost: commuter e-bike stock on hand is 70 against a 14-day p50 demand of 62 (p90 is 84), and gravel road stock on hand is 38 against a p50 of 39 (p90 is 58). Both are flagged REORDER NOW. (cites: reorder.B02_TRAILHEAD.commuter_ebike, reorder.B02_TRAILHEAD.gravel_road)
2. Place reorders for Eastside Family commuter e-bike (stock on hand 85, 14-day p50 demand 102, p90 135) and for Harbor & Path commuter e-bike (stock on hand 150, p50 143, p90 184) plus gravel road (stock on hand 12, p50 10, p90 19). All three are flagged REORDER NOW. (cites: reorder.B03_SUBURBIA.commuter_ebike, reorder.B04_COASTAL.commuter_ebike, reorder.B04_COASTAL.gravel_road)
3. Add a mechanic at Downtown Flagship. The peak-day work-order p50 is 27 and p90 is 31, but current mechanic capacity is only 26, so even a median Saturday exceeds available capacity. Today's service bay already logged 14 units. (cites: staffing.B01_DOWNTOWN, today.B01_DOWNTOWN.service_bay)
4. Follow up with Eastside Family to confirm the quarantined commuter e-bike figure (reported 42 vs. same-weekday median 10) and with Harbor & Path to receive tonight's missing sales report before tomorrow's brief. (cites: alerts.B03_SUBURBIA, alerts.B04_COASTAL)

## Day 2026-06-14 (steering)

| Branch | Status | Numbers from | What Qwen4 extracted |
|---|---|---|---|
| B01_DOWNTOWN | EVENT_DETECTED | pos_export | units {'commuter_ebike': 8, 'gravel_road': 2, 'service_bay': 10}; event True 2026-06-16 to 2026-06-18 down; explains today: None |
| B02_TRAILHEAD | EVENT_DETECTED | pos_export | units {'commuter_ebike': 3, 'gravel_road': 7, 'service_bay': 16}; event True 2026-06-20 to 2026-06-21 up; explains today: No cause given for today's result in the message or export; manager only says 'numbers in the export.' |
| B03_SUBURBIA | ACCEPTED | message_text | units {'commuter_ebike': 7, 'gravel_road': 2, 'service_bay': 7}; event False None to None none; explains today: None stated. |
| B04_COASTAL | ACCEPTED | pos_export | units {'commuter_ebike': 18, 'gravel_road': 2, 'service_bay': 13}; event False None to None none; explains today: Nothing specific given. |

Note for B01_DOWNTOWN (manager_note): 1 attempt(s), 11.8 s, thinking tokens 494, cached False

> Sun close at Downtown, numbers are in the POS export. Heads up for planning: Street fair closes our main parking lot next Tuesday through Thursday; expect foot traffic to drop sharply until Friday.

- `level_shift` on `commuter_ebike`, steps [[1, 3]]: a temporary negative level shift, occurring at 1 step into the forecast window, returning to the previous baseline 4 steps into the forecast window, with a height about 0.4 of the context range.
- `level_shift` on `gravel_road`, steps [[1, 3]]: a temporary negative level shift, occurring at 1 step into the forecast window, returning to the previous baseline 4 steps into the forecast window, with a height about 0.4 of the context range.
- `level_shift` on `service_bay`, steps [[1, 3]]: a temporary negative level shift, occurring at 1 step into the forecast window, returning to the previous baseline 4 steps into the forecast window, with a height about 0.4 of the context range.

Note for B02_TRAILHEAD (manager_note): 1 attempt(s), 10.5 s, thinking tokens 539, cached False

> Trailhead Sun wrap, numbers in the export. Planning note: Factory gravel demo fleet arrives Saturday morning for our 2-day spring ride event. Last two demo weekends lifted our gravel sales roughly 50-60%.

- `level_shift` on `gravel_road`, steps [[5, 6]]: a temporary positive level shift, occurring at 5 steps into the forecast window, returning to the previous baseline 7 steps into the forecast window, with a height about 0.13 of the context range.

| Branch | Category | Days moved (unsteered to steered median) | 14-day change |
|---|---|---|---|
| B01_DOWNTOWN | commuter_ebike | 06-15: 11 to 10, 06-16: 13 to 1, 06-17: 14 to 1, 06-18: 13 to 2, 06-19: 12 to 13, 06-20: 16 to 15, 06-21: 6 to 8, 06-24: 14 to 13, 06-25: 14 to 13, 06-27: 16 to 15, 06-28: 8 to 9 | -21.1% |
| B01_DOWNTOWN | gravel_road | 06-16: 1 to 0, 06-17: 1 to 0, 06-18: 1 to 0, 06-27: 2 to 1 | -30.8% |
| B01_DOWNTOWN | service_bay | 06-15: 24 to 23, 06-16: 23 to 12, 06-17: 23 to 11, 06-18: 22 to 12, 06-19: 21 to 19, 06-22: 24 to 23, 06-23: 23 to 22, 06-24: 23 to 22, 06-25: 22 to 21, 06-26: 21 to 20, 06-28: 11 to 10 | -14.7% |
| B02_TRAILHEAD | commuter_ebike | 06-18: 3 to 4, 06-20: 5 to 6, 06-21: 4 to 5, 06-22: 2 to 3, 06-23: 2 to 3, 06-25: 3 to 4 | 12.0% |
| B02_TRAILHEAD | gravel_road | 06-19: 3 to 4, 06-26: 3 to 4 | 5.9% |
| B02_TRAILHEAD | service_bay | 06-16: 9 to 10, 06-19: 15 to 16, 06-23: 9 to 10 | 1.7% |

Ops brief (numbers not found in the data bundle: none):

> Five reorder flags across the chain; two shops running mechanics over capacity. No alerts or anomalies today.

1. Reorder commuter e-bikes at Trailhead Outpost (70 on hand vs. 80 p90 demand), Eastside Family (85 on hand vs. 132 p90), and Harbor & Path (150 on hand vs. 187 p90). Place all three purchase orders today so they arrive before the midweek rush. (cites: reorder.B02_TRAILHEAD.commuter_ebike, reorder.B03_SUBURBIA.commuter_ebike, reorder.B04_COASTAL.commuter_ebike)
2. Reorder gravel road at Trailhead Outpost (38 on hand vs. 59 p90) and Harbor & Path (12 on hand vs. 18 p90). Trailhead's factory gravel demo fleet arrives June 20–21 and past demo weekends have lifted gravel sales roughly 50–60%, so stock needs to be on the floor before that event. (cites: reorder.B02_TRAILHEAD.gravel_road, reorder.B04_COASTAL.gravel_road, events[1])
3. Add a mechanic shift at Downtown Flagship. Peak-day p50 work orders are 27 against a capacity of 26. The street fair closes the parking lot June 16–18, which should reduce walk-in traffic those days, but the shop is still short on normal peak days. (cites: staffing.B01_DOWNTOWN, events[0])
4. Add a mechanic shift at Trailhead Outpost. Peak-day p50 work orders are 19 against a capacity of 18. With the gravel demo event on June 20–21, service demand is likely to increase further. (cites: staffing.B02_TRAILHEAD, events[1])

## Day 2026-06-15 (whiteboard)

| Branch | Status | Numbers from | What Qwen4 extracted |
|---|---|---|---|
| B01_DOWNTOWN | ACCEPTED | pos_export | units {'commuter_ebike': 11, 'gravel_road': 3, 'service_bay': 26}; event False None to None none; explains today: Steady walk-in traffic, nothing unusual to flag. |
| B02_TRAILHEAD | EVENT_DETECTED | pos_export | units {'commuter_ebike': 1, 'gravel_road': 2, 'service_bay': 14}; event False None to None none; explains today: None given in the message. The manager refers to numbers in the export and mentions a supplier update on the whiteboard (photo attached), but no textual explanation of results is provided. |
| B02_TRAILHEAD | (photo) | whiteboard | {"transcription": "TRAILHEAD - SUPPLIER BOARD /  / Shimano brake shipment /  / delayed 5 days /  / 0 gravel builds available /  / until Monday /  / - call Reyes re: ETA", "constraint_detected": true, "constraint_summary": "The note states a supply constraint: an incoming Shimano brake shipment is delayed 5 days, leaving 0 gravel builds available until Monday.", "affected_categories": ["gravel_road"], "expected_direction": "none", "duration_days": null, "ends_on_weekday": null} |
| B03_SUBURBIA | ACCEPTED | message_text | units {'commuter_ebike': 9, 'gravel_road': 0, 'service_bay': 16}; event False None to None none; explains today: None |
| B04_COASTAL | ACCEPTED | pos_export | units {'commuter_ebike': 2, 'gravel_road': 0, 'service_bay': 10}; event False None to None none; explains today: None |

Note for B01_DOWNTOWN (manager_note): 1 attempt(s), 31.6 s, thinking tokens 2000, cached False

> Sun close at Downtown, numbers are in the POS export. Heads up for planning: Street fair closes our main parking lot next Tuesday through Thursday; expect foot traffic to drop sharply until Friday.

- `seasonality` on `commuter_ebike`, steps [[4, 4], [11, 11]]: a regular cycle, repeating every 7 steps, lowest between 4 and 11 steps into the forecast window.
- `level_shift` on `commuter_ebike`, steps [[0, 2]]: a temporary negative level shift, occurring at 0 steps into the forecast window, returning to the previous baseline 3 steps into the forecast window, with a height about 0.25 of the context range.
- `seasonality` on `gravel_road`, steps [[4, 4], [11, 11]]: a regular cycle, repeating every 7 steps, lowest between 4 and 11 steps into the forecast window.
- `level_shift` on `gravel_road`, steps [[0, 2]]: a temporary negative level shift, occurring at 0 steps into the forecast window, returning to the previous baseline 3 steps into the forecast window, with a height about 0.10 of the context range.
- `level_shift` on `service_bay`, steps [[0, 2]]: a temporary negative level shift, occurring at 0 steps into the forecast window, returning to the previous baseline 3 steps into the forecast window, with a height about 0.38 of the context range.

Note for B02_TRAILHEAD (manager_note): 1 attempt(s), 18.1 s, thinking tokens 1324, cached False

> Trailhead Sun wrap, numbers in the export. Planning note: Factory gravel demo fleet arrives Saturday morning for our 2-day spring ride event. Last two demo weekends lifted our gravel sales roughly 50-60%.

- `level_shift` on `gravel_road`, steps [[4, 5]]: a temporary positive level shift, occurring at 4 steps into the forecast window, returning to the previous baseline 6 steps into the forecast window, with a height about 0.13 of the context range.

Note for B02_TRAILHEAD (whiteboard_photo): 1 attempt(s), 5.7 s, thinking tokens 268, cached False

> Shop whiteboard: TRAILHEAD - SUPPLIER BOARD /  / Shimano brake shipment /  / delayed 5 days /  / 0 gravel builds available /  / until Monday /  / - call Reyes re: ETA

- `level_shift` on `gravel_road`, steps [[0, 3]]: a temporary negative level shift, occurring at 0 steps into the forecast window, returning to the previous baseline 4 steps into the forecast window, with values at exactly 0 while it lasts.

| Branch | Category | Days moved (unsteered to steered median) | 14-day change |
|---|---|---|---|
| B01_DOWNTOWN | commuter_ebike | 06-16: 13 to 6, 06-17: 13 to 6, 06-18: 13 to 6, 06-21: 6 to 7, 06-22: 11 to 10, 06-26: 14 to 13, 06-27: 15 to 14, 06-28: 8 to 9 | -12.8% |
| B01_DOWNTOWN | gravel_road | 06-16: 1 to 0, 06-17: 1 to 0, 06-18: 1 to 0, 06-27: 2 to 1 | -30.8% |
| B01_DOWNTOWN | service_bay | 06-16: 23 to 16, 06-17: 23 to 15, 06-18: 22 to 15, 06-19: 21 to 19, 06-20: 19 to 18, 06-22: 24 to 25, 06-23: 24 to 23, 06-26: 21 to 20, 06-27: 19 to 18, 06-29: 24 to 25 | -9.1% |
| B02_TRAILHEAD | commuter_ebike | 06-18: 3 to 4, 06-20: 6 to 5, 06-21: 5 to 4, 06-25: 3 to 4, 06-27: 6 to 5 | -1.9% |
| B02_TRAILHEAD | gravel_road | 06-16: 1 to 0, 06-17: 1 to 0, 06-18: 2 to 0, 06-19: 3 to 0, 06-20: 5 to 4, 06-21: 4 to 3, 06-22: 1 to 2, 06-26: 4 to 3, 06-27: 5 to 4, 06-28: 5 to 4 | -29.7% |
| B02_TRAILHEAD | service_bay | 06-16: 10 to 11, 06-18: 12 to 13, 06-23: 10 to 11, 06-24: 9 to 10, 06-25: 12 to 13 | 2.7% |

Ops brief (numbers not found in the data bundle: none):

> Three shops are running below mechanic capacity on peak days, and Trailhead has a Shimano brake shortage that could block gravel builds right before a demo event weekend.

1. Place reorders for commuter e-bikes at Trailhead Outpost (70 on hand vs. 14-day p90 demand of 83), Eastside Family (85 on hand vs. 145), and Harbor & Path (150 on hand vs. 185). Also reorder gravel road at Trailhead Outpost (38 on hand vs. 66) and Harbor & Path (12 on hand vs. 18). (cites: reorder.B02_TRAILHEAD.commuter_ebike, reorder.B03_SUBURBIA.commuter_ebike, reorder.B04_COASTAL.commuter_ebike, reorder.B02_TRAILHEAD.gravel_road, reorder.B04_COASTAL.gravel_road)
2. Add a mechanic or extend hours at Downtown Flagship (capacity 26 vs. peak-day p90 of 32 work orders) and Trailhead Outpost (capacity 18 vs. peak-day p90 of 22). Both are flagged over capacity. (cites: staffing.B01_DOWNTOWN, staffing.B02_TRAILHEAD)
3. Call Reyes to confirm the Shimano brake ETA. With the shipment delayed 5 days and zero gravel builds possible, Trailhead may not be ready for the demo fleet event on June 20–21. Prioritize any brake-dependent builds before the shipment arrives. (cites: events.B02_TRAILHEAD.whiteboard_photo, events.B02_TRAILHEAD.spring_ride)
4. Review the steering model's downward adjustments for Downtown Flagship commuter e-bikes (−12.8%) and gravel road (−30.8%) over the next 14 days. The street fair on June 16–18 may justify reduced forecasts, but the model also trims demand after the fair ends. Confirm the post-fair recovery assumptions are realistic before locking in the steered numbers. (cites: steering.B01_DOWNTOWN.commuter_ebike, steering.B01_DOWNTOWN.gravel_road, events.B01_DOWNTOWN.street_fair)
