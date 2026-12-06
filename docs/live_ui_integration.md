# Live UI integration pass: the control room against live Qwen4 and Chronos-3

Run 2026-12-05, 11:42 to 12:05 PST. Raw results of the brief check: `docs/brief_reliability_check.json`.
Screenshots: `frontend/screenshots/live_01` to `live_11`.

## Verdict

The control room works end to end against the live models. The UI agent drove the real buttons in a 1920x1080
browser through the full sequence twice: 12 real runs, none errored. One front-end layout bug was found and fixed.
The pass also exposed weaknesses in the ops brief Qwen4 writes; those were fixed afterwards by a design change,
described below, and re-verified (run 12: 23 of 23).

## What was exercised

Reset, Inject Chaos, Street Fair + Demo Day, Upload Whiteboard Photo (the real file input, with the sample photo),
+40% Promo, then Step +1 Day twice.

| Check | Result |
|---|---|
| Stage timers tick and stop | Pass |
| Date pill shows "Day N · running..." during a run | Pass |
| Per-note feed reveals statements while the stage is still running | Pass |
| Unchanged notes show "step-shifted from cache · 0 ms", no timer | Pass (2 badges on the whiteboard day) |
| GPU meters move | Pass (GPU 1 up to 90% busy; memory steady at 22.5 and 11.0 GB) |
| "0 cloud calls" badge and local call counter | 0 cloud; local calls 10, 22, 34, 45, 55, 65 over the six runs; 0 after Reset |
| Ops-brief headline uses digits | Pass |
| "Every number checked" footer | Shown on all 12 runs |
| Both aggregation cards badged "Numbers-Only Baseline (Chronos-3 aggregation)" | Pass |
| Chaos day: red alert dot at Trailhead, quarantined day drawn as a gap at Eastside | Pass |
| Promo: the steered curve rises on the promo weekend | Pass (Saturday 15 to 17, Sunday 5 to 11) |
| Uploaded photo appears as the inbox thumbnail | Pass |
| Nothing taller than 1080 px | FAILED on the first drive (the brief was clipped on 2 of 6 runs); fixed; clean on the second drive |

Run times, second drive: chaos 37 s, steering 86 s, whiteboard 74 s, promo 63 s, then 33 s and 48 s for the two
ordinary days. First drive: 40, 63, 55, 52, 53 and 32 s.

## What the pass found in the ops brief, and what changed

Seen on screen during the live runs:

- field names and ids leaking into sentences ("stock_on_hand 70, demand_14d_p50 60", "(B04_COASTAL)")
- two headlines that were only a title ("Morning Brief - Tuesday, 2026-06-16")
- one alert Qwen4 invented: a "quarantined typo" at Trailhead on a day with no quarantine. Both of my existing
  checks let it through, because they only looked at figures and counts.

I then measured first drafts on the six recorded days, three briefs each (18 per setting):

| Version of the brief | Clean first drafts | Typical time |
|---|---|---|
| Stricter prompt, Qwen4 writes headline, alerts and actions, thinking off | 2 of 18 | 8.9 s |
| Same, thinking at low effort | 0 of 18 | 18.7 s |
| **Redesign: Python writes the counts line and the alert list; Qwen4 writes one sentence of commentary and the actions** | **16 of 18** | **5.8 s** |

Piling more rules into the prompt made it worse, and more thinking made it worse again. What worked was taking the
jobs that have a right answer away from the model. In the redesign:

- the headline starts with a counts line assembled by Python from the database (so it cannot be miscounted);
- the alert list is built from the data and nothing else (so an alert that is not in the data cannot appear);
- Qwen4 writes one sentence of commentary and up to four actions;
- Python still checks the model-written parts (figures, counts, leaked names) and asks for one redraft if needed.

The two drafts that were not clean in the last row each spelled out or misquoted a count in the commentary; that is
what the redraft step is for.

## Closed after this pass

- The front end now shows the counts line ("counts from the database") and the commentary ("Qwen4's words") separately, and fills the inbox at stage 1 from the new feed event. Two more live runs passed.
- One more flaw surfaced in a recording: Qwen4 read the whiteboard correctly but judged it "not a constraint", so nothing reached the forecast. That judgment is no longer used; any board with writing becomes a note. Verified in run 12.

## Still open

- Not exercised: the error state (no run failed in any of the live drives).
- The whiteboard upload and the promo were driven live in the main pass but not re-run after the brief redesign;
  they are covered by verification run 12 and by the re-recorded fixtures instead.
