# Pacific Trail Cycles: a 100% local AI operations demo

Two open-weight models released in December 2026, one desktop, no cloud calls.

A fictional four-shop bicycle retailer sends in its end-of-day messages: POS exports, a hand-typed closeout with a
typo, manager notes about next week, a photo of a whiteboard. Every morning the system reads them, forecasts the next
14 days, and writes the owner a short list of actions.

| Runs on | Model | Job |
|---|---|---|
| GPU 1 (RTX 3090) | **Qwen4-35B-A3B** (Alibaba, Apache 2.0), 4-bit GGUF through llama.cpp | reads messy text and the photo; turns manager notes into steering statements for the forecaster; writes the brief's commentary and actions |
| GPU 0 (RTX 3090) | **Chronos-3 Large** (Amazon, Apache 2.0), 1.5B parameters | daily forecasts with uncertainty bands, 14-day totals, 7-day peaks, and text-steered forecasts |
| CPU | **Python** | typo and missing-report guardrails, SQL history, exact counts, alert rules, the checks on what the models said |

The idea being shown: two specialist models with a deterministic harness between them. Qwen4 handles language and
photos, Chronos-3 handles forecasting, and Python enforces the rules and checks the numbers.

This is a showcase, not a product. The shops and their sales are synthetic. The model calls, the forecasts and
every number on screen are real: nothing is mocked.

![Control room, day 184](frontend/screenshots/polish_03_false_alarm_prevented.png)

## What it does, in six stages

1. **Raw shop feed.** Four messages a day: three POS exports with a manager note, one closeout typed by hand.
2. **Qwen4 reads them.** Structured output for each message; a second read when Python finds the first one
   contradicts itself. The whiteboard photo is transcribed by the same model.
3. **Python guards.** A hand-typed figure far outside that weekday's history is quarantined (the "42 e-bikes" typo);
   a message with no numbers is flagged as a missing report. Machine-written POS figures are never "corrected".
4. **Qwen4 translates notes for Chronos-3.** Chronos-3 accepts plain-language statements about the future ("a
   temporary negative level shift, 1 step into the forecast window ..."). Amazon ships a translator that calls a
   cloud model through Bedrock; here a local subclass (`backend/local_translator.py`) sends the same prompt to Qwen4.
   Unchanged notes are carried to the next day by arithmetic (`backend/statement_shift.py`), with no model call.
5. **Chronos-3 forecasts 14 days**, with and without the notes, plus the 14-day total (reorder) and the 7-day peak
   (mechanic staffing). Today's sales are checked against yesterday's forecast.
6. **Qwen4 writes the brief; Python checks it.** Python writes the counts and the alerts. Qwen4 writes one sentence
   of commentary and up to four actions, and every number it uses must appear in the facts it was given.

## What we measured (short version; details in `docs/`)

- **Local translator works.** Qwen4's first reply was accepted by Amazon's own statement reader in every bench run
  (21 of 21, 20 of 20, 30 of 30). `docs/translator_bench_qwen4.md`
- **End to end:** the final code passes 24 of 24 checks over four simulated days. `docs/verify_pipeline_run17.md`
- **Coding benchmark on the side:** Qwen4, Qwen 3.8 and Qwen 3.6 each passed 30 of 30 small coding tasks in GitHub
  Copilot CLI (offline). At matched low reasoning effort Qwen4 took 27 minutes against Qwen 3.8's 72.
  `docs/coding_benchmark_copilot_cli.md`
- **Speculative decoding (MTP)** was faster on one long answer and slower across this pipeline, so it is off.
  `docs/mtp_check.md`

## What did not work, and what we learned

These are in the repo on purpose.

- **A vague note steers unreliably.** "Expect foot traffic to drop sharply" left the size to the model; it ranged
  from mild to "sales go to zero" between runs. `docs/polish_pass.md`, section 3
- **A percentage is not automatically better.** "Cut foot traffic 40 to 50%" was sometimes written into the wrong
  unit, and "sales" was read as bikes only. The wording that held was plain proportion: "we did about half our usual
  business", with the days stated. `docs/street_fair_wording_check.md`
- **The translator sometimes flips the direction.** In 2 of 17 runs it wrote a "positive" shift for an event the
  parser correctly read as "down". Python now compares the two and rejects a contradiction
  (`backend/direction_guard.py`, `docs/direction_guard_check.md`). It checks direction only, not depth.
- **A stated 50 to 60% lift on a series that sells 1 to 5 a day barely moves the forecast.** Kept as a failing
  observation in every verification run rather than tuned away.
- **The system steers into an announced event but not out of it.** Once a note expires, nothing tells the forecast
  the dip is over. `docs/polish_pass.md`, section 4
- **Chronos-3's sum and max aggregation does not accept text**, so the reorder and staffing cards always use the
  numbers-only forecast, and the screen says so.
- **The ops brief needed a redesign.** Letting the model write counts and alerts produced miscounts and one invented
  alert; Python writes those now. `docs/live_ui_integration.md`

## Try it without any GPU (replay mode)

The repo contains recordings of real runs (`fixtures/`), and the front end can replay them.

```bash
cd frontend
npm install
npm run dev
# then open, for example:
#   http://127.0.0.1:5173/?replay=day182_steering&speed=4
#   http://127.0.0.1:5173/?replay=day184_promo&speed=4
```

A strip at the top says it is a replay and lets you switch days (181 to 188). Details: `frontend/README.md`.

## Run it live

What we used: Windows 11, two RTX 3090s (24 GB each), llama.cpp build b13001, Python 3.11, Node 24.

1. **Qwen4** on port 8081 (about 23 GB with the image projector at a 40,960-token context):
   ```bash
   llama-server -m Qwen4-35B-A3B-Q4_K_M.gguf --mmproj mmproj-Qwen4-35B-A3B-Q8_0.gguf \
     -a qwen4-35b-a3b -ngl 99 -c 40960 -np 1 --jinja --host 127.0.0.1 --port 8081 \
     --temp 1.0 --top-p 0.95 --top-k 20
   ```
   We converted the official weights to Q4_K_M ourselves; `start_qwen4.sh` is the same command with our paths.
2. **Chronos-3** service on port 8082 (about 4.5 GB with the text encoder):
   ```bash
   pip install chronos-forecasting==3.0.0 fastapi uvicorn httpx pandas pillow psutil
   python backend/chronos_service.py        # reads ../models/chronos-3-large; settings at the top of the file
   ```
3. **API** on port 8000: `python backend/app.py`
4. **Control room**: `cd frontend && npm install && npm run dev`, then open `http://127.0.0.1:5173/`

Checks you can run yourself (Qwen4 and Chronos-3 must be up):

```bash
python tests/verify_pipeline.py          # four simulated days, 24 checks
python tests/direction_guard_check.py    # the direction check, with deliberately flipped answers
python tests/translator_bench.py --help  # the local translator bench
```

Model paths, ports and reasoning-effort settings are environment variables at the top of
`backend/qwen_client.py`, `backend/chronos_service.py` and `backend/orchestrator.py`.

## Map of the repo

| Path | What |
|---|---|
| `backend/` | simulator, SQLite schema, Qwen4 client, local translator, Chronos-3 service, orchestrator, API |
| `frontend/` | the React control room (Vite, TypeScript, Tailwind, ECharts), replay mode, screenshot scripts |
| `fixtures/` | recordings of real runs, days 180 to 188 |
| `tests/` | verification, benches and checks; each writes a report into `docs/` |
| `docs/` | every report with its raw JSON beside it, including the runs that failed |
| `data/pristine.db` | the seeded 180-day history every run starts from |

## Honest limits

- Synthetic shops and synthetic sales. The simulator makes announced events come true, which a real business does not.
- One machine, small sample sizes. Where a result rests on four or ten runs, the report says so.
- No authentication and no hardening. Do not put this on a network.
- "0 cloud calls" means both model endpoints are 127.0.0.1 and the processes hold no connections to other hosts
  (checked live by the API). Bytes are not metered.
- The translator prompt is Amazon's, from `chronos-forecasting`; the statement format is theirs too.

## Credits and licences

Code in this repository: MIT (see `LICENSE`). Qwen4-35B-A3B by Alibaba Cloud and Chronos-3 by Amazon are both
released under Apache 2.0 and are not included here. `docs/qwen4_chat_template.jinja` is the chat template shipped
with Qwen4, kept for reference. Built on TheBeast, December 2026.
