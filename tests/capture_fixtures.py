"""Records REAL runs for UI development: for each preset day, the full result, every progress event with its
timing, and the chart series for all 12 branch/category pairs. Nothing here is invented; it is a recording of
the live pipeline (Qwen4 + Chronos-3) so the control room can be built and replayed without holding the GPU."""
import json, os, shutil, sys, time
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
sys.path.insert(0, os.path.join(ROOT, "backend"))
os.environ["PTC_DB"] = os.path.join(ROOT, "data", "fixtures.db")
if not os.environ.get("PTC_FIXTURE_CONTINUE"):
    shutil.copyfile(os.path.join(ROOT, "data", "pristine.db"), os.environ["PTC_DB"])
import db, orchestrator, app
OUT = os.path.join(ROOT, "fixtures")
con = db.connect()
con.executescript(orchestrator.EXTRA_SCHEMA)
def series_all():
    return {f"{b}|{c}": app.series(b, c) for b in db.BRANCHES for c in db.CATEGORIES}
if not os.environ.get("PTC_FIXTURE_CONTINUE"):
    json.dump({"state": {k: v for k, v in app.state().items() if k != "services"}, "series": series_all()},
              open(os.path.join(OUT, "day180_before_first_run.json"), "w"), indent=1)
import threading
# A preset written as custom:<branch_id>:<note text> records a "Custom Note" day (the note typed in for one shop).
_presets = os.environ.get("PTC_FIXTURE_PRESETS") or "chaos,steering,whiteboard,promo,normal,normal"
for preset in _presets.split("||" if "||" in _presets else ","):      # use || between presets when a note contains commas
    events, t0 = [], time.time()
    def emit(e):
        e = dict(e); e["dt_ms"] = round((time.time() - t0) * 1000); events.append(e)
    # GPU load once a second while the day runs, recorded like the live stream sends it, so a replay can draw the
    # header sparklines from what the two cards really did
    stop = threading.Event()
    def sample():
        while not stop.is_set():
            emit({"type": "telemetry", "gpus": orchestrator.gpu_snapshot(), "running": True})
            stop.wait(1.0)
    th = threading.Thread(target=sample, daemon=True); th.start()
    try:
        if preset.startswith("custom:"):
            _, bid, text = preset.split(":", 2)
            res = orchestrator.run_day(con, "normal", emit, custom_note={"branch_id": bid, "text": text})
        else:
            res = orchestrator.run_day(con, preset, emit)
    finally:
        stop.set(); th.join(timeout=10)
    for _ in range(3):      # three idle seconds after the run, so the sparkline settles
        time.sleep(1.0); emit({"type": "telemetry", "gpus": orchestrator.gpu_snapshot(), "running": False})
    events.sort(key=lambda e: e["dt_ms"])
    preset = res["preset"]
    res["qwen_used"] = True
    app.STATE["last_run"] = res
    app.STATE["local_calls"] += sum((res.get("local_calls") or {}).values())
    app.record_run(con, res)
    st = app.state(); st.pop("services", None)
    name = f"day{res['day_number']}_{preset}" + (f"_{os.environ['PTC_FIXTURE_SUFFIX']}" if os.environ.get("PTC_FIXTURE_SUFFIX") else "")
    json.dump({"preset": preset, "state": st, "events": events, "series": series_all(), "ledger": app.ledger_data(con)},
              open(os.path.join(OUT, f"{name}.json"), "w"), indent=1)
    print(preset, res["sim_date"], round(res["total_ms"] / 1000, 1), "s", len(events), "events", "statements", {b: len(v) for b, v in res["statements"].items()}, flush=True)
