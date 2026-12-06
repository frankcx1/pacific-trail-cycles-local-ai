# Storytelling polish pass (2026-12-05 evening)

What changed after the verified baseline, what was re-verified, and one finding you should know about before recording.
Raw data: `docs/verify_pipeline_run13.json`, `docs/verify_pipeline_run14.json` (+ `.md`), `logs/` for run logs.

## 1. About this repository

The public repository is a single clean commit of the final state. The working history (a baseline commit of the
midday state, then the polish pass described here) is not included.

Some folders mentioned below are not in the repository: `logs/` (run logs), `fixtures_prev2/` and `fixtures_takes/`
(earlier and rejected recordings) and `media_pack/` (video working files). Model weights, the Python environment and
`node_modules` are not included either. `data/pristine.db`, `docs/`, `fixtures/`, `backend/`, `tests/` and `frontend/` are.

## 2. Backend changes (forecast maths, guardrails and translator untouched)

| Change | Where | Note |
|---|---|---|
| Staffing rule in the ops brief | `backend/qwen_client.py` (prompt rule 5, `staffing_gap`, `python_staffing_action`), `backend/orchestrator.py` | If any shop is over mechanic capacity, one action must be mechanic staffing for such a shop. Qwen4 is asked for it; a draft without one is redrafted once; if both drafts leave it out, Python writes the action from the staffing facts and marks it. |
| `false_alarms_prevented` in each run | `backend/orchestrator.py` | Same days as the existing "announced event played out" list, with yesterday's full steered band added. Goes to the UI only; the brief's facts bundle is unchanged. |
| `POST /api/custom-note` | `backend/app.py`, `orchestrator.run_day(custom_note=...)` | Runs a normal day with a typed note for one shop. The note goes through the same parse, guard and translate path as any other. The simulator does not make a typed-in event come true on later days. |
| `GET /api/ledger` | `backend/app.py` | Counts from the database since the last reset; network lines from configuration plus a live check of open sockets. It does not meter bytes. |
| GPU telemetry every second (was two) | `backend/app.py` | For the header sparklines. |
| Fixture capture records GPU load once a second and the ledger | `tests/capture_fixtures.py` | So replays can draw the sparklines and the ledger from a real run. |

## 3. Re-verification: run 13 failed one check, run 14 passed all

You asked for one re-run to confirm the brief change still clears 23 of 23. It did not on the first try, for a reason
unrelated to the brief. I ran it a second time to see whether the failure repeats. Both results stand.

| Run | Gate checks | Staffing action on over-capacity days | Day-4 street-fair check |
|---|---|---|---|
| 13 (finished 18:36) | **22 of 23** | written by Qwen4 on 4 of 4 days, first draft | **FAIL**: Downtown e-bikes raised an alert |
| 14 (finished 18:40) | **23 of 23** | written by Qwen4 on 4 of 4 days, first draft | pass |

**The brief change works.** In both runs every day had a shop over capacity, and Qwen4 wrote the staffing action in
its first draft every time (8 of 8). No redraft and no Python fallback was needed, and the brief's count and number
checks stayed clean.

**The failed check is a real weakness in the street-fair story, and it predates this pass.** The street-fair note is
vague ("expect foot traffic to drop sharply"), so Qwen4 has to pick the depth of the drop itself, and it does not pick
the same depth every time:

| Run | Depth Qwen4 gave Downtown e-bikes (share of the series' historical range) | Day-4 check |
|---|---|---|
| 6, 7, 8 | 0.39, 0.40, 0.36 | check did not exist yet |
| 9 | 0.50 | check did not exist yet |
| 10, 11, 12 | 0.17, 0.18, 0.21 | pass |
| 13 | 0.50 | **fail** |
| 14 | 0.18 | pass |

At 0.5, Chronos-3 forecast 0 e-bikes for the three fair days (band 0 to 9). The simulated fair halves sales, so 12
sold. 12 is above the steered band, and the pipeline raised "out of band, high" against its own steered forecast. At
about 0.2 the steered forecast is close to what happens and the day reads as "false alarm prevented".

So the pipeline behaved correctly in both runs: when the translation overshoots, the anomaly check says so. But it
means the day-4 payoff is not guaranteed on a live take. Of the nine verification runs with a recorded depth, four
were near 0.2 (all four passed the check), three were 0.36 to 0.40 (run before the check existed, so untested against
it) and two were 0.50 (one tested, and it failed).

Options, for you to choose (I have not changed anything):

1. **Record day 4 from a replay** of a real run where the fair played out as forecast (the amber "REPLAY" strip shows
   it is a recording). Lowest risk.
2. **Record live and accept retakes.** Honest, but a deep take turns the day-4 beat into an alert.
3. **Put a number in the scripted note** ("expect about half our usual foot traffic"). Quantified notes were steadier
   in the translator bench (the 40% promo landed at +25 to +40%). This changes the scenario text, not the translator,
   and would need a verification run.
4. Leave the note vague and show the alert as the honest case: "the model over-read a vague note and the check caught
   it". That is a different story from "false alarm prevented".

## 3b. Option 3 tried: the first anchored wording made it worse (run 15: 21 of 23)

You chose option 3 at 18:45. I changed the scripted note to your example wording ("past street fairs cut foot traffic
roughly 40 to 50% until Friday") and ran the verification once.

| Run | Wording | Gate checks | What failed |
|---|---|---|---|
| 15 (finished 18:48) | "... cut foot traffic roughly 40 to 50% until Friday" | **21 of 23** | day-4 street-fair check (e-bikes alerted again) and the "carried fair sits on Tue to Thu" check |

Two separate causes, both visible in the translation Qwen4 wrote:

- **The percentage was copied into the wrong unit.** Amazon's statement format measures a shift as a share of the
  series' historical range ("with a height about X of the context range"). Qwen4 wrote "about 0.45 of the context
  range" for all three series, taking "40 to 50%" as X. On Downtown e-bikes the range is about twice the typical day,
  so 0.45 of it is nearly the whole day: Chronos-3 forecast 0 e-bikes (band 0 to 10), 12 sold, alert. A number in the
  note therefore made the depth steadier in the wrong place.
- **"until Friday" was read as including Friday.** The translation covered four days (steps 1 to 4), not three.

The staffing rule again held (4 of 4 days, first draft). Fixtures were not refreshed on this wording.

## 3c. Wording measured, one chosen, run 16: 23 of 23

`tests/street_fair_wording_check.py` ran the real pipeline on five natural wordings of the note, four times each
(20 real runs of day 182, 23 minutes), and compared each steered forecast with what the simulator sells at Downtown
on the three fair days (12, 8, 7 e-bikes; 15, 6, 10 work orders). A run is clean when the translation covers exactly
Tuesday to Thursday and none of the nine day-by-series figures would alert. Full table: `docs/street_fair_wording_check.md`.

| Wording of the second sentence | Clean runs | What went wrong when it was not clean |
|---|---|---|
| "expect foot traffic to drop sharply until Friday" (original) | 1 of 4 | depth too deep on e-bikes in three runs (forecast 0 to 3, sold 12) |
| "past street fairs cut foot traffic roughly 40 to 50% until Friday" (your example, run 15) | 2 of 4 | one run added Friday; in one the service bay got no statement |
| "Past street fairs cut our sales by roughly 40 to 50% on those three days. Back to normal on Friday." | 0 of 4 | the service bay got no statement in any run ("sales" was read as bikes only), so its slow days alerted |
| "On past street-fair days we sold about half our usual: roughly 6 or 7 commuter e-bikes and about 12 service work orders a day. Back to normal on Friday." | 3 of 4 | one run understated the drop (27% and 20%) |
| **"On past street-fair days we did about half our usual business. Back to normal on Friday."** | **4 of 4** | nothing |

Why the last one works: Amazon's statement format has two ways to state a size, "about X of the context range" and
"about N% of its recent level". "About half our usual business" leads Qwen4 to the second form ("about 37% of its
recent level" in three runs, 50% in one) for all three series, which Chronos-3 turns into a forecast of about half
with a band wide enough to hold the fair's uneven days. A percentage on "foot traffic" or "sales" sent it to the wrong
unit or the wrong series.

Honest limits of this choice:
- It is four runs. "4 of 4" does not mean it cannot miss; the measured translations ranged from 37% to 52%.
- The note was chosen by measurement to suit the pipeline. That is the lesson for a real deployment as well as a
  demo convenience: **a manager's note steers reliably when it says how big, in plain proportion to normal, and for
  which days.** "Drop sharply" and bare percentages on one metric do not.
- The check used day 182's forecast for all three fair days; the live pipeline judges each day against the previous
  day's forecast. Run 16 below is the real sequence.

| Run | Wording | Gate checks | Notes |
|---|---|---|---|
| 16 (finished 19:16) | "... did about half our usual business. Back to normal on Friday." | **23 of 23** | Downtown e-bikes forecast 7, 7, 8 for Tue to Thu (numbers-only 13, 14, 13); day 4: 15 work orders against a steered forecast of 16 and a numbers-only floor of 17, no alert; staffing action by Qwen4 on 4 of 4 days (day 4's brief used its one redraft; the first draft's fault is not stored, so I cannot say whether it was the staffing rule or a count) |

The simulator now uses this wording (`backend/simulator.py`, with the history of the three wordings in a comment). The
simulated fair itself is unchanged. Runs 13, 14 and 15 stay on file beside run 16.

## 3d. The chosen wording still misses sometimes: Qwen4 occasionally flips the direction (found on the live pass)

The live UI pass at 19:30 (new wording, real buttons) produced a street-fair translation that steered Downtown **up**:
e-bikes 16 a day against a numbers-only 13 to 14. On day 184 the service bay's 15 work orders then alerted low against
that forecast, and there was no "false alarm prevented". I reran the day ten more times with the full statements
recorded (`docs/street_fair_wording_check_final_wording_10x.md` and `.json`):

| Outcome with the chosen wording, ten runs | Runs |
|---|---|
| Clean: all three series down by about half, Tuesday to Thursday, nothing would alert | 7 |
| **Direction flipped**: "a temporary **positive** level shift ... about 37% of its recent level" on all three series | 1 |
| Service bay got no statement (e-bikes and gravel correct) | 1 |
| Service bay understated ("about 13%"), so its slow days would alert | 1 |

Counting every real run of this wording today (4 in the first check, 10 here, run 16, the fixture take, the live
take): **the direction flipped in 2 of 17.** Both flips have the same signature (37%, 41%, 37%, "positive").

What this means:
- The recorded fixtures and run 16 are genuine good takes, not the only possible outcome.
- A live recording of day 182 will show the bend going the wrong way roughly one time in eight or nine.
- This is exactly the kind of mistake the harness is there to catch, and today it does not: the parse step already
  extracts the event's direction ("down") from the same note in a separate call, and nothing compares the two.

Proposed fix, NOT made (it adds a guardrail, and you asked for none to change in this pass): a Python direction
check. If the parser says an event is "down" and the translation's statements say "positive" (or the reverse), reject
that translation, ask once more, and if the second answer still contradicts, leave the shop unsteered and say so on
screen. It needs one verification run and a short repeat test.

## 3e. Direction check added (your decision, about 19:48), tested, run 17: 24 of 24

`backend/direction_guard.py`, called from the translate stage in `backend/orchestrator.py`. Python only, no model.

- **Rule.** For a manager note whose parsed direction is up or down: if every directional statement in the
  translation points the other way, the translation is rejected and Qwen4 is asked once more. If the second answer
  contradicts too, that note steers nothing that day, and the reason is recorded with the note. A translation that
  mixes directions is accepted.
- **Whiteboard notes are not checked.** The photo step's own direction is not reliable enough to gate on: in run 17
  it labelled the brake-shipment shortage "up" while the translation correctly said "down".
- **Tested with deliberately flipped answers** (`tests/direction_guard_check.py`, real Qwen4 and Chronos-3,
  `docs/direction_guard_check.md`): first answer flipped: one retry, second answer accepted, Downtown bends down;
  every answer flipped: note rejected, Downtown left unsteered, reason recorded; control: nothing triggered. The
  sentence reader was checked against all 21 sentence forms recorded so far, none misread.
- **Run 17 (finished 19:59): 24 of 24.** The 24th check is new: no translation sent to Chronos-3 contradicts the direction the
  parser read. The check did not need to fire in this run (no flip occurred).
- **What it does not catch:** depth and coverage. A translation that points the right way but is too shallow, too
  deep, or leaves a series out still gets through (2 of the 10 runs above).
- **Fixtures were not re-recorded after this change.** They were recorded 40 minutes earlier on the same wording;
  the check would not have fired in that take (every direction was right), so the recordings show what the current
  code would have done. The recorded notes simply lack the two new fields (`note_direction`, `direction_check`).

## 4. Fixture refresh (19:16 to 19:22, one take, final wording)

**Correction (20:05): this take was rejected and replaced; see section 4b.** The table below says day 183 shows
"gravel builds to zero". That was my summary, written without checking the forecast, and it was wrong: in this take
Qwen4 translated the whiteboard as "about 0.11 of the context range", and Trailhead gravel stayed at 1 to 5 a day. The
video check caught it (the voiceover says "snap straight to zero"). The rest of the table was checked and stands.
The take is kept in `fixtures_takes/take_1919_rejected/`.

Eight recorded days, every one a real run. Each recording now carries per-second GPU readings (for the sparklines)
and a ledger snapshot. The midday set is kept in `fixtures_prev2/`.

| Recording | Run time | What it shows | Alerts raised | Brief |
|---|---|---|---|---|
| `day181_chaos` | 31 s | typo quarantined, missing report, washout | Trailhead e-bikes and service bay, low (the washout) | clean; staffing action for Downtown |
| `day182_steering` | 74 s | street fair (new wording) and demo fleet translated | none | clean; staffing actions for Downtown and Trailhead |
| `day183_whiteboard` | 61 s | whiteboard photo read, gravel builds to zero | none | clean; staffing actions for both |
| `day184_promo` | 45 s | **false alarm prevented**: Downtown service bay 15 against a steered forecast of 13, numbers-only floor 17 | none | clean; staffing action for Downtown |
| `day185_normal` | 34 s | second fair day | **Downtown service bay 6, low** | clean |
| `day186_normal` | 29 s | third fair day | none | clean; staffing action for Trailhead |
| `day187_custom` | 34 s | routine note typed for Harbor: no event found, nothing sent to the translator, 0 statements | Downtown service bay 26, high | clean |
| `day188_custom` | 39 s | disruption note typed for Harbor: event 22 to 23 June, one Qwen4 translation, 3 statements | Downtown e-bikes 28, high | clean |

Every brief in the set has no count problems and no unverified numbers, and every over-capacity day has a staffing
action written by Qwen4.

Three alerts after day 184 that you should know about (they are outside the day 180 to 184 sequence you plan to
record, and they are the pipeline behaving as designed):
- **Day 185:** the fair's second day was slower than "about half": 6 work orders against a steered forecast of 17
  (range 10 to 23). The alert is judged against the steered forecast and fires.
- **Day 187 (Friday):** Downtown's service bay was back to 26, against a forecast of 12 (range 6 to 20). The fair
  note had expired the day before, so nothing told the forecast the dip was over, and Chronos-3 carried the three
  slow days forward. This is a real gap: the pipeline steers into an announced event but not out of it.
- **Day 188 (Saturday):** the promo weekend sold 28 e-bikes against a steered forecast of 13 (range 6 to 23). The
  promo note was steering, and the day still beat it.

Ledger after eight recorded days: 23 POS exports (69 rows), 9 typed emails, 23 manager notes, 1 whiteboard photo; 50
Qwen4 calls and 51 Chronos-3 calls; 5 note translations by Qwen4 and 16 carried forward by step-shifting; 0 open
connections to non-local hosts across 3 processes.

## 4b. Final fixtures: three takes recorded, the third kept (20:11 to 20:17)

After the weak whiteboard take, a recording is now accepted only if the data in it shows every beat the replay demo
and the video rely on. `tests/check_fixture_beats.py` reads the recordings and checks each beat;
`tests/record_until_beats_hold.sh` records, checks, and keeps a rejected take with its reason in `fixtures_takes/`.

| Take | Recorded | Kept? | Why |
|---|---|---|---|
| 1 | 19:16 to 19:22 | rejected | day 183: whiteboard translated weakly, Trailhead gravel stayed at 1 to 5 a day instead of 0 |
| 2 | 20:05 to 20:11 | rejected | every day-181-to-184 beat held; day 188's brief commentary spelled out a count ("two urgent reorder") |
| 3 | 20:11 to 20:17 | **kept** | all 20 checks hold (`fixtures/_beats_check.txt`) |

Choosing a take is a production choice, and this is the record of it: three real runs of eight days, one kept. Every
take is a genuine run of the same code (the final code, direction check included, for takes 2 and 3).

What the kept take shows:

| Recording | Run time | What it shows | Alerts raised |
|---|---|---|---|
| `day181_chaos` | 33 s | typo quarantined (Eastside typed 42), Harbor's report missing, washout | Trailhead e-bikes 1 (range 3 to 13) and service bay 5 (range 12 to 20), both low |
| `day182_steering` | 63 s | street fair and demo fleet translated; Downtown e-bikes 13, 14, 13 become 7, 7, 8 on Tue to Thu | none |
| `day183_whiteboard` | 47 s | whiteboard read; Trailhead gravel at 0 from 16 to 21 June; the two older notes carried forward with no model call | none |
| `day184_promo` | 44 s | **false alarm prevented**: Downtown service bay 15 against a steered forecast of 16; numbers-only floor 17 | none |
| `day185_normal` | 33 s | second fair day | Downtown service bay 6, low (steered forecast 17, range 10 to 23) |
| `day186_normal` | 36 s | third fair day | none |
| `day187_custom` | 36 s | routine note typed for Harbor: no event, nothing sent to the translator, 0 statements | Downtown service bay 26, high (forecast 12, range 6 to 20) |
| `day188_custom` | 48 s | disruption note typed for Harbor: event 22 to 23 June, one Qwen4 translation, 3 statements | Downtown e-bikes 28, high (steered forecast 13, range 6 to 23) |

Every brief in the kept take is clean on its first draft, and every over-capacity day has a staffing action written by
Qwen4. The direction check did not need to fire. The three alerts after day 184 are the same three as in take 1 and
are explained in section 4 (they come from the simulated sales, which are the same in every take).

Ledger after the eight days: 23 POS exports (69 rows), 9 typed emails, 23 manager notes, 1 whiteboard photo; 52 Qwen4
calls and 51 Chronos-3 calls; 5 note translations by Qwen4 and 18 carried forward by step-shifting; 0 open connections
to non-local hosts across 3 processes.

## 5. Live UI passes (real buttons, Qwen4 and Chronos-3 online)

`frontend/scripts/live-polish.mjs` drives the control room through Reset, Inject Chaos, Street Fair + Demo Day, the
whiteboard upload, +40% Promo, then two Custom Note days typed through the bar using the two fill chips, the Sovereign
Ledger, and Reset. Six real runs each time. Logs in `logs/`, screenshots `frontend/screenshots/livep_*.png`.

| Pass | Code and wording | Result |
|---|---|---|
| 1 (19:24) | API still running the OLD vague note (it had loaded the simulator before the wording change) | all checks passed; day 184 showed "False alarm prevented". The stale wording was caught from the log and the API restarted |
| 2 (19:30) | new wording, no direction check yet | **the street-fair translation came out "positive"**: Downtown e-bikes steered up to 16, day 184 raised a low alert instead of the payoff. This is what led to section 3d |
| 3 (20:00) | final code (direction check) and wording | no problems found: e-bikes 7, 7, 8 on the fair days; Trailhead gravel 0 for six days; day 184 "False alarm prevented" on screen; ledger matches the API |

Custom Note bar, all three passes:
- **Routine note** ("Quiet close today. Swept the workshop, ..."), typed for Eastside: no event found, nothing sent
  to the translator, 0 statements, and Eastside's hand-typed figures were still accepted.
- **New disruption** ("... closing the street outside our shop for resurfacing next Monday and Tuesday ..."), typed
  for Harbor: event found for 22 and 23 June, one Qwen4 translation, three statements, Harbor e-bikes 6 and 5 steered
  to 3 and 3 (pass 1) or 0 and 0 (passes 2 and 3). The depth varies; the direction and the days did not.
- The bar closes as the run starts, and the run carries the typed text.

Lesson from pass 1: restart the API after changing backend code. The live server does not reload.

## 6. Screenshots, video, commit, public repository

- **Screenshots.** `npm run polish` (with `SWEEP=1`): 59 of 59 states pass the layout checks at 1920x1080, 1536x864,
  1280x720 and 1425x823, on the final fixtures. Files: `frontend/screenshots/polish_*.png`.
- **Clip pack.** `npm run media`: six silent 1920x1080 clips, a rough cut and a shot sheet in `media_pack/`. Every app
  shot is a replay of a recorded real run and carries an on-screen "Recorded live run" pill with the replay speed.
- **Final cut.** `npm run final`: `media_pack/pacific_trail_linkedin_final.mp4`, 2:02.2, synced to the second
  voiceover recording, with captions, thumbnail, manifest and contact sheet. Cue times come from a local Whisper
  model run offline. No visual is more than 0.3 s off its spoken cue, and the manifest's word-versus-screen check
  finds no disagreement with the second recording. (The first recording said "30 coding tasks", "typos" and "three
  seconds"; the script was corrected and re-recorded.) Not checked by me or the scripts: how it sounds, and how it
  looks in motion.
- **Public repository.** https://github.com/frankcx1/pacific-trail-cycles-local-ai : a clean history of the final
  state (no earlier working commits), MIT licence, README. Left out: internal status notes, a start script tied to this machine, personal paths,
  run logs, rejected takes and the video working folder.
