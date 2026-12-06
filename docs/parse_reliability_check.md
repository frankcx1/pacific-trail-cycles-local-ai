# Parse reliability check: how often does Qwen4 read a branch message correctly?

Run 2026-12-05 09:26 to 09:36. Raw data: `docs/parse_reliability_check.json`. Five messages, four settings, five
repeats each (100 calls). Output is constrained to the JSON schema in `backend/qwen_client.py`.

## Result

| Setting | Correct | Typical time per message |
|---|---|---|
| Thinking off, Alibaba's sampling (temperature 0.7) | 24 of 25 | 4 s |
| Thinking off, temperature 0 | 20 of 25 | 4 s |
| Thinking low, Alibaba's sampling (temperature 1.0) | 23 of 25 | 5 to 9 s |
| Thinking low, temperature 0 | 20 of 25 | 4 to 13 s |

No setting was perfect, and forcing temperature 0 made things worse, not better: a miss stops being occasional and
becomes the same miss every time.

| Message | What a correct read is | off, vendor | off, temp 0 | low, vendor | low, temp 0 |
|---|---|---|---|---|---|
| Hand-typed closeout with the 42 typo | reads 42, 3 and 15; no event | 5/5 | 5/5 | 4/5 | 5/5 |
| Demo-fleet planning note | event on 20 June, direction up | 4/5 | 0/5 | 5/5 | 5/5 |
| Street-fair planning note | event 16 to 18 June | 5/5 | 5/5 | 5/5 | 5/5 |
| Washout ("road reopens tomorrow") | explains today; NOT a future event | 5/5 | 5/5 | 5/5 | 5/5 |
| Routine hand-typed closeout | has figures; no event | 5/5 | 5/5 | 4/5 | 0/5 |

## The two kinds of miss

- **Thinking off:** it sometimes says "no event" for the demo-fleet note while still filling in `expected_direction: up`.
  The reply contradicts itself.
- **Thinking on:** it sometimes says a hand-typed closeout has no sales figure at all, although the numbers are in
  the message.

Both are visible to plain code: a direction without an event, or "no figures" for a message that contains numbers.

## What the pipeline does about it

A two-read rule (`parse_feed_checked`): read once with thinking off (fastest and most accurate here). Python then
checks that read for contradictions. Only if it finds one does the message get a second read with thinking on, and
the cleaner read stands. A missing report is therefore never declared on the strength of one self-contradicting
reply, and the usual cost stays at about 4 seconds per message.

This is also why the earlier verification runs disagreed with each other: run 2 (thinking off) missed the demo-fleet
event, run 3 (thinking low) missed the typed figures. Each was the roughly 1-in-25 miss measured above.
