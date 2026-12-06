# Pacific Trail Cycles // Local AI Ops: control room front end

One 16:9 screen (designed for 1920x1080, no vertical scroll; a smaller window gets the same composition drawn
smaller, see "Fit to the window" below) for the recorded demo: the six-stage pipeline lighting
up live, each shop note being translated by Qwen4, the baseline vs text-steered Chronos-3 forecast, and the ops brief.

Stack: Vite, React, TypeScript, Tailwind CSS v4, ECharts. Every number on screen comes from the API
(`/api/state`, `/api/series`, the `/api/stream` events) or, in replay mode only, from a recording.

## Run it

```bash
cd D:\chronos3_trial\pacific_trail_poc\frontend
npm install            # first time only
npm run dev            # http://127.0.0.1:5173, /api proxied to http://127.0.0.1:8000
```

Another backend (for example a throwaway copy on port 8010):

```bash
# Git Bash
VITE_API=http://127.0.0.1:8010 npm run dev
# PowerShell
$env:VITE_API = 'http://127.0.0.1:8010'; npm run dev
```

Production build and a static preview (same port, same proxy):

```bash
npm run build          # tsc --noEmit, then vite build into dist/
npm run preview
```

## Replay mode (no backend, no LLM)

`npm run dev` and `npm run build` first copy `..\fixtures\*.json` into `public/fixtures/` (`npm run fixtures` does
only that). Add `?replay=<recording>` to play one recorded run:

| URL | What it plays |
|---|---|
| `http://127.0.0.1:5173/?replay=day180_before_first_run` | the empty state (no run yet) |
| `http://127.0.0.1:5173/?replay=day181_chaos` | Inject Chaos: typo quarantined, missing report, washout anomaly |
| `http://127.0.0.1:5173/?replay=day182_steering` | Street Fair + Demo Day: two notes translated, Downtown bends |
| `http://127.0.0.1:5173/?replay=day183_whiteboard` | whiteboard photo: gravel builds forced to zero |
| `http://127.0.0.1:5173/?replay=day184_promo` | +40% promo |

Later days in `..\fixtures\` (if recorded) play the same way: the strip at the top lists every recording found.

Options: `&speed=4` plays four times faster (timers still show recorded seconds); `&branch=B02_TRAILHEAD&category=gravel_road`
pre-selects a chart (works in live mode too). Example:
`http://127.0.0.1:5173/?replay=day183_whiteboard&speed=4&branch=B02_TRAILHEAD&category=gravel_road`

How it works: the recording's `events` are fed on their real `dt_ms` timeline through the same reducer the live
SSE stream uses (`src/run/reducer.ts`). Until the run finishes the screen shows the previous recording's state
(what the live screen showed at that moment); then it switches to this recording's `state` and `series`.
An amber "REPLAY of a recorded run" strip is on screen the whole time, and the controls are disabled.
Without `?replay=` the replay module (`src/replay/`) is never loaded and nothing reads `public/fixtures`.

## Screenshots

```bash
npm run shots          # starts its own dev server, writes 1920x1080 PNGs to screenshots/, reports clipping
```

Needs a Chromium for Playwright (`npx playwright install chromium`), or falls back to installed Edge / Chrome.

### The showcase shots and the layout check (retake these after refreshing the fixtures)

```bash
cd D:\chronos3_trial\pacific_trail_poc\frontend
npm run polish
```

That one command first copies the recordings from `..\fixtures` into `public/fixtures` (as `npm run dev` does), so
it always plays the current recordings. It works the same from Git Bash and PowerShell. If a dev server already
answers on `http://127.0.0.1:5173` it is reused (Vite's `strictPort` would refuse a second one there); otherwise the
script starts its own on a spare port. `BASE=http://host:port npm run polish` names the server to use.

`npm run polish` (`scripts/polish-shots.mjs`) opens one headless browser and plays the recordings in replay mode (no
backend, no model). Nine states (`polish_00_empty_state` ... `polish_08_chart_tooltip`) are each loaded at three sizes:

| Size | Stands for | Files written to `screenshots/` |
|---|---|---|
| 1920x1080 @1x | the recording target | `polish_NN_name.png` |
| 1536x864 @1.25x | a 1080p display at 125% Windows scaling | `polish_NN_name_1536.png` for states 00, 01, 03 and 04 (all nine are checked) |
| 1280x720 @1.5x | a 1080p display at 150% Windows scaling | `polish_NN_name_1280.png` |
| 1425x823 @2x | an ordinary browser window on a 200% display | `polish_00_empty_state_1425.png` (empty state only) |

For every state at every size it prints PASS or FAIL, then a table. A state fails if: the page scrolls in either
direction; anything drawn leaves the viewport; two header blocks, two sibling buttons or two tab pills overlap; a
button, link, tab or switch runs past the right or bottom edge or is covered by something else; a summary card's title
or subtitle touches the numbers-only badge (or the badge loses either of its two phrases); a pipeline line is cut with
an ellipsis or by its tile, or anything in the timing box is clipped; an open popover / modal / bar is not whole and on
top; the ops brief scrolls inside its panel; an inbox card shows a cut-off line or its stat columns crowd; the
custom-note bar reaches below the pipeline strip; a chart tooltip leaves the chart. Each state also asserts what it is
there to show (the merged false-alarm card and no second "event" card, the ledger's scrim, the Stack thesis line, both
fill chips' exact texts, the tooltip's plain-English labels). Per size it compares the y-axis pixels of states 01 and
02 (Text Steering on and off), and across sizes it checks that the same hover lands on the same day. Exit code 1 if
anything failed. It also prints, as information only, how many pixels of the 1280x720 @1.5x shots match the 1920x1080
ones (both are 1920x1080 physical pixels; the ones that differ are edges of text and lines).

`SWEEP=1 npm run polish` additionally checks the finished screen of every recording in `public/fixtures` at every size
(no PNGs): run it after recording new days.

`npm run polish -- 03 04` retakes only the states whose name contains 03 or 04; `VIEWS=1920,1280 npm run polish` only
those sizes. `BREAK=1 OUT=some\other\folder npm run polish` exists only to prove the checks bite: it switches the
fit-to-window scaling off before checking, so every size below 1920x1080 must report FAILs.

### The media pack: video clips, stills, rough cut (rerun after refreshing the fixtures)

```bash
cd D:\chronos3_trial\pacific_trail_poc\frontend
npm run media
```

That one command copies the current recordings from `..\fixtures`, then rebuilds everything in
`..\media_pack\` (`scripts/media-pack.mjs`). It needs `ffmpeg` and `ffprobe` on PATH, and reuses the dev server
on :5173 if one answers (else it starts its own). It plays recordings only: no pipeline run, no POST, no GPU.
A full run takes about six minutes.

| In `media_pack\` | What |
|---|---|
| `01_benchmark_charts.mp4` ... `06_sovereign_ledger_outro.mp4` | the six silent clips: 1920x1080, 30 fps, H.264 CRF 18, yuv420p, no audio, faststart, 1.5 s of still padding at each end |
| `rough_cut_silent_60s.mp4` | the six in order with 0.3 s crossfades (each clip keeps 0.3 s of its padding at each end) |
| `shot_sheet.md` | measured durations, beat timestamps in each clip and in the rough cut, what each clip asserted |
| `stills\` | four 1920x1080 hero frames (`still_*.png`), the other chart slide, and the two source charts |
| `raw\` | one WebM (VP9) per app clip: the whole capture session, untrimmed and unpadded |
| `qc\` | first, middle and last frame of every clip and of the rough cut, extracted from the MP4s |

Every app clip is a replay of a recorded real run in **capture mode** (below) and shows the "Recorded live run" pill in
every frame. Every clip asserts what it claims to show, first in the recording and then on the page (the anomaly on
the chart, the quarantined typo, the steered curve, the whiteboard thumbnail and a forecast of 0, the green false-alarm
badge, the ledger's own figures), and checks its file (resolution, frame rate, no audio, first and last frame against a
screenshot taken at that moment). The claims are checked against the recordings for all six clips before anything is
recorded, so a recording that does not support a clip (say, a whiteboard day whose forecast never reaches 0, or a promo
day with no prevented false alarm) stops the run within seconds, naming each such clip and what is missing; a claim
that fails on the page stops it at that clip. Either way exit code 1, and no rough cut or shot sheet. Nothing in the
clips is typed into the script: shops, categories, numbers and day labels come from the recordings.

- `MEDIA_ONLY=03,05 npm run media` makes only those clips (no rough cut or shot sheet).
- `MEDIA_OUT=some\\folder npm run media` writes the pack somewhere else.
- `MEDIA_SPEED=1.5 npm run media` replays every day 1.5 times faster than planned (6x becomes 9x); the pill shows the
  real speed. The planned speeds and holds are the constants in the `CLIPS` list at the top of the script.
- How it records: frames come from the browser's own screencast as lossless PNGs with timestamps (about 32 a second)
  and the installed ffmpeg encodes them. Playwright's built-in video recorder is not used: it needs its own ffmpeg
  download and records at a fixed low bitrate.

### The final cut, synced to the voiceover

```bash
cd D:\chronos3_trial\pacific_trail_poc\frontend
npm run final
```

`scripts/final-cut.mjs` builds the finished video from `..\media_pack\voiceover.mp3` (never changed) and the
current recordings. It takes about four minutes and writes, in `..\media_pack\`:

| File | What |
|---|---|
| `pacific_trail_linkedin_final.mp4` | 1920x1080, 30 fps, H.264 CRF 18, yuv420p, AAC 192k 48 kHz, faststart |
| `pacific_trail_linkedin_final.srt` | captions timed from the words; only the spelling of names is corrected |
| `final_cut_manifest.md` | cue times, the beat table (cue against picture, with the difference), **every place where the words and the screen disagree**, replay speeds, transcript, words to check, quality checks |
| `linkedin_thumbnail.png` | Day 182 with Text Steering on, a direct screenshot of the page |
| `qa_contact_sheet.png`, `qc_final\` | twelve timed frames on one sheet, and one full-size frame per beat |
| `voiceover_loudnorm.wav` | the voiceover normalised (two-pass `loudnorm=I=-14:TP=-1.5:LRA=11`) |
| `voiceover_words.json` | the word timestamps, with the sha256 of the voiceover they were made from (reused only for that exact file) |

How it works:

- **Word times come from a model already on this machine**: `scripts/transcribe.py` runs faster-whisper large-v3 from
  the local Hugging Face cache on the CPU, offline (`HF_HUB_OFFLINE=1`; it fails rather than download). Nothing is sent
  anywhere. `FINAL_PYTHON` names the Python that has `faster_whisper` (default: the Python 3.11 install);
  The transcript is reused only when `voiceover_words.json` was made from this exact `voiceover.mp3` (sha256); any other
  file, or a transcript with no record of its source, is transcribed again. `FINAL_RETRANSCRIBE=1` forces it.
  `FINAL_PLAN=1` stops after printing the cues, the replay speeds, the captions and the words-versus-screen list: nothing is rendered.
  Cues are found by short anchors ("offline", "quarantines", "flags", "does it", "whiteboard", ...), so a new take with
  other wording or longer pauses still syncs; a cue that is not found stops the run and is named. Word times are corrected
  against the pauses ffmpeg finds in the audio (the recogniser stretches the word after a pause back over the pause), and
  every replay speed is worked out from the gaps between cues.
- **The cut is driven by the words.** The cues are phrases looked up in the transcript (the `C` table in the script); a
  new voiceover that drops one of them stops the run and says which. Two chart slides, then one continuous capture of
  the app in capture mode in which every click and every replay is fired on the wall clock when its cue arrives, then
  the closing card and a 0.75 s fade to black (the audio is padded with silence to the same length).
- **Nothing on screen is changed to fit the words.** Each statement in the voiceover that can be checked is compared
  with the recordings (or, for the charts, with what was read off the chart images) and listed in the manifest as
  "agrees" or "DISAGREES". A shot whose subject is missing from the page (no anomaly, no steered curve, no false-alarm
  badge, no ledger) stops the run, as in `npm run media`.
- Replay speeds are whatever the voiceover leaves room for, shown on the pill; the manifest lists them.

#### Capture mode (`?capture=1`, replay only)

`?capture=1&replay=<recording>` is the presentation used for recording. The amber replay strip is gone and its height
goes back to the stage; in its place a small pill beside the date says "Recorded live run", with the speed while a day
is replayed ("Recorded live run · 6x") and "· paused" while it is held. The pill sits above every scrim, modal and
drawer. Without `capture=1` nothing changes.

In capture mode `&mode=ready` holds the screen as it was before the run until told to start, and `&mode=finished`
shows the end state at once. The page also takes orders from `window.__capture`:

| Call | Does |
|---|---|
| `open(name, { speed, mode, branch, category })` | puts another recording on screen without a reload (played, held at `ready`, or `finished`) |
| `start()` | starts a recording held at `ready` |
| `pause()` / `resume()` | holds and releases the replay clock |
| `select(branch, category)` | picks the chart |
| `setSpeed(x)` | changes the playback speed from now on (`open` also takes `plan: [{ at: recordedMs, speed }]`) |
| `steerDefault(false)` | the next chart first appears with Text Steering off (the switch still flips it) |
| `status()` | `{ name, status, paused, played, speed, t }` |

### Driving the live screen

`node scripts/live-drive.mjs` drives the LIVE screen through the real buttons against whatever API the dev server
proxies to (Reset, Inject Chaos, Street Fair + Demo Day, whiteboard upload, +40% Promo, Step twice, Reset): seven
real runs, about six minutes with Qwen4 online. It logs timers, date pill, GPU meters, headline, footer and overflow
at each step and writes `screenshots/live_*.png`. It resets the demo database at the start and at the end.
`node scripts/live-short.mjs` is the two-run version (Reset, Inject Chaos, Street Fair + Demo Day, Reset; `final_*.png`).

## Where things are

| Path | What |
|---|---|
| `src/types.ts` | shapes derived from the recordings and `backend/app.py` / `backend/orchestrator.py` |
| `src/run/reducer.ts` | one reducer for a run in flight (shared by live and replay) |
| `src/data/live.ts` | the normal path: fetch + POST + EventSource |
| `src/replay/` | replay mode only |
| `src/components/` | TopBar (+ GpuSpark, LedgerPopover, StackModal, CustomNoteBar), PipelineRibbon, Inbox, ForecastStage (+ ForecastChart, AggregateCards), TranslationFeed, NoteBlock, SteeringDrawer, OpsBrief |
| `src/lib/stage.ts` | fits the 1920x1080 composition to the window (see "Fit to the window") |
| `src/lib/falseAlarms.ts` | reads `false_alarms_prevented` (or the older `announced_events_played_out`) into one shape |
| `scripts/polish-shots.mjs` | the showcase screenshots and the layout check, at three window sizes |
| `scripts/media-pack.mjs` | the video clips, stills, rough cut and shot sheet in `..\media_pack\` |
| `scripts/final-cut.mjs`, `scripts/transcribe.py` | the finished video cut to the voiceover, its captions and manifest |
| `scripts/copy-fixtures.mjs` | copies recordings (and the whiteboard photo they reference) into `public/fixtures` |

## Fit to the window

The screen is one composition designed for 1920x1080. It does not reflow for a smaller window (four inbox cards, the
chart, two cards and a brief cannot fit 1280x720): `src/lib/stage.ts` scales the whole stage by
`min(1, innerWidth / 1920, innerHeight / 1080)` with CSS `zoom`, which re-lays the text out at the smaller size, so it
stays sharp. The stage always fills the window: one side is exactly 1920 or 1080 design pixels and the other at least
that, so there is no letterbox, and at 1920x1080 or larger the scale is 1 (a larger window just gets more room). On a
1080p display at 150% Windows scaling (1280x720 CSS pixels, device pixel ratio 1.5) the result is the design at its
full physical size, 1920x1080 device pixels: boxes land about one pixel (at most a few) from the 1:1 layout, and text is
anti-aliased differently, so it is the same picture but not bit-identical.

Two things to know when changing layout:

- Size nothing with `vw` / `vh` inside the stage: under `zoom` they no longer mean the window. Use `%` or pixels.
- The chart is the one exception to "zoom scales everything": a canvas under a zoomed ancestor receives pointer
  coordinates in the wrong scale (the tooltip lands on the wrong day). `ForecastChart.tsx` therefore undoes the zoom
  for its own wrapper and shrinks it with a `transform` instead, and draws the canvas at `devicePixelRatio x scale`.

## Notes on what the screen shows

- The header has two rows: the brand, the "Stack" button, the date pill and the live hardware (GPU 1, GPU 0, last
  run, cloud badge) on the first; the controls on the second, left-aligned and allowed to wrap, so a control can never
  sit under the telemetry.

- GPU labels follow this machine: GPU 1 is Qwen4, GPU 0 is Chronos-3.
- `Qwen4 reasoning` is parse + translate + brief stage time; `Chronos-3 forecasting` is the forecast stage time.
- A null in the history is drawn as a gap with an amber marker, never as zero.
- Statement day ranges: step 0 of an episode is the day after the run's sim date.
- The date pill shows "Day N · running..." from `run_start` and the confirmed `/api/state` label once the run is
  done (or has failed).
- A note with `carried_forward` set gets the badge "step-shifted from cache · 0 ms", no thinking timer, and a line
  saying when it was translated and by how many days it was moved; such notes are counted apart from the ones Qwen4
  translates in the run.
- The ops brief is as long as Qwen4 writes it: if it does not fit its panel, the panel tightens in up to four steps
  (citation chips on one line with a "+N more" chip for those that do not fit, shorter banners, smaller type, no quoted explanations) before it falls back to scrolling.
- An anomaly banner says which forecast it was judged against.
- "False alarm prevented" (green) comes from `last_run.false_alarms_prevented`, or from `announced_events_played_out`
  in a recording made before that field existed. Only items on that list are shown: one card per item in the brief
  panel (tagged "Python, from the database", click to jump to the chart), a badge beside today's actual on that chart,
  and a green dot on the branch pill and the category pill. The alert rule: the actual is at least 2 units outside
  the 5-95% band. Python writes the brief's `kind == "EVENT"` alerts one-for-one from the same list, so whenever the
  list has entries those EVENT alerts are hidden (the green card says it once); every other alert kind is untouched.
- Statistics carry plain words beside the quantile: "Expected (p50)", "High-end (p90)", "likely range A to B
  (p10-p90)" in the chart tooltip, "normal range A to B (5-95%)" on an anomaly. The numbers are the same ones as before.
- A pipeline tile has three lines: the stage name and its time, what the stage does in plain words (read left to
  right, the six lines are the division of labour), and under it, smaller, the evidence from the run on screen.
- "Text Steering: OFF / ON" (chart header, only when the series has a steered curve) fades the cyan curve, its ribbon
  and the shaded event window over 380 ms by changing their opacity in place. Both forecasts stay in the chart, so the
  y axis is the same either way. It is on again for every new chart. The "14-day median A to B" line now sits at the
  top right of the plot, under the switch, and fades with the curve.
- The header sparklines are the last 30 seconds of each card's utilisation on a fixed 0-100% scale, drawn from the
  `gpus` on `telemetry` events (one a second) and on `stage_start` / `stage_done`; a reading is held until the next
  one. A recording without `telemetry` events only has the stage-boundary readings, so its sparklines are nearly flat.
- The cloud badge opens the "Sovereign Ledger" over the same dark scrim as the Stack card (`GET /api/ledger`; in replay the recording's `ledger`, else the
  counts of the recording's last run with the network lines left out). A missing field reads "n/a". Nothing in it
  speaks of bytes: bytes are not metered.
- The "Stack" button beside the brand opens a static card of what runs on which card. Its text is fixed in
  `StackModal.tsx`: do not add a spec there that has not been checked.
- "Custom Note" opens a bar over the pipeline ribbon: shop, two fill chips, text (600 characters), "Run Day with
  Note" (`POST /api/custom-note`). The chips only fill the text box (their texts are fixed in `CustomNoteBar.tsx`).
  The bar closes the moment the button is clicked and the chart switches to that shop; if the API refuses the note
  (409, 400, no answer) the bar comes back with the text intact and the reason in it. The button is off during a run
  and in replay ("live mode only").
- A run whose translate stage has 0 notes reads "no event, nothing sent" on node 4 and "No event in today's notes:
  nothing sent to the translator, forecast unchanged" in the chart header and the drawer.
- The brief shows `headline_facts` tagged "counts from the database" (Python) and `commentary` tagged "Qwen4's words";
  older runs without those fields show `headline`. Banners come from `last_run.alerts` / `anomalies`; a `brief.alerts`
  entry is shown only if those do not already cover it, labelled "from the data" when `alerts_written_by` is "python".
- The `feed` event fills the inbox with the raw messages ("received") right after stage 1; cards then update on
  `parsed` and `validated`. The small text by the cloud badge is the last run's `local_calls`.
- An ops-brief action whose `branch_id` holds two ids names both shops. The peak card always uses the branch's
  `staffing` row.
- Both aggregation cards carry the "Numbers-Only Baseline (Chronos-3 aggregation)" badge; the line under them is
  `last_run.aggregates_note`.
- `qwen_used: false` shows "Qwen4 offline" on the Qwen4 stages, the inbox cards, the chart header and the brief panel.
