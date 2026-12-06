"""Core API for the Pacific Trail Cycles control room (port 8000).

  GET  /api/state                  current sim date, service health, GPUs, the latest run (everything the UI shows)
  GET  /api/series?branch=&category=   30 days of actuals + baseline / steered forecast bands + aggregation cards
  POST /api/step                   run the next simulated day (body: {"preset": "normal"})
  POST /api/inject/{preset}        same, with a storytelling preset: chaos | steering | whiteboard
  POST /api/upload-whiteboard      multipart image -> runs the whiteboard day with that photo
  POST /api/reset                  restore the seeded 180-day history
  GET  /api/stream                 Server-Sent Events: stage_start / stage_done / parsed / validated / translated /
                                   run_done, plus a telemetry event with GPU memory every 2 s
  GET  /api/image?path=            serves an uploaded / sample whiteboard photo for the inbox card

A run executes in a worker thread; its progress events fan out to every connected stream.
"""
import asyncio
import datetime as dt
import json
import os
import shutil
import sys
import threading
import time

import httpx
import uvicorn
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, StreamingResponse
from pydantic import BaseModel

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import db
import orchestrator
import qwen_client
import seed_data
import simulator

PRISTINE = os.path.join(db.ROOT, "data", "pristine.db")
UPLOADS = os.path.join(db.ROOT, "sample_assets", "uploads")
app = FastAPI(title="Pacific Trail Cycles - local AI ops")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

STATE = {"last_run": None, "running": False, "local_calls": 0, "cloud_calls": 0}
SUBSCRIBERS: set = set()
LOOP = None
RUN_LOCK = threading.Lock()


def con():
    c = db.connect()
    c.executescript(orchestrator.EXTRA_SCHEMA)
    return c


def emit(event):
    event["t"] = round(time.time(), 3)
    if LOOP is None:
        return
    for q in list(SUBSCRIBERS):
        LOOP.call_soon_threadsafe(q.put_nowait, event)


def ensure_pristine():
    if not os.path.exists(db.DB_PATH):
        seed_data.main()
    if not os.path.exists(PRISTINE):
        shutil.copyfile(db.DB_PATH, PRISTINE)


def health(url, path="/health"):
    try:
        r = httpx.get(url + path, timeout=1.5)
        return r.json() if r.status_code == 200 else {"status": f"http {r.status_code}"}
    except Exception as e:
        return {"status": "down", "error": type(e).__name__}


def services():
    q = health(qwen_client.BASE_URL.rsplit("/v1", 1)[0])
    return {"qwen4": {"url": qwen_client.BASE_URL, "model": qwen_client.MODEL, **q},
            "chronos3": health(orchestrator.CHRONOS_URL)}


def record_run(c, res):
    """Add one finished run's model-call counts to the running totals kept in the database (they reset with it)."""
    tot = json.loads(db.get_meta(c, "ledger_calls") or '{"qwen4": 0, "chronos3": 0}')
    for k, v in (res.get("local_calls") or {}).items():
        tot[k] = tot.get(k, 0) + (v or 0)
    db.set_meta(c, "ledger_calls", json.dumps(tot))
    c.commit()


def _loopback(url):
    host = (url.split("//", 1)[-1].split("/", 1)[0].rsplit(":", 1)[0]).strip("[]")
    return host in ("127.0.0.1", "localhost", "::1")


def non_local_connections():
    """Live check, not a claim: open sockets to non-loopback hosts held by the showcase's own processes (this API and
    whatever is listening on the Qwen4 and Chronos-3 ports). Returns {"checked": False} if the OS will not say."""
    try:
        import psutil
        ports = {int(u.split("//", 1)[-1].split("/", 1)[0].rsplit(":", 1)[1]) for u in (qwen_client.BASE_URL, orchestrator.CHRONOS_URL)}
        pids = {os.getpid()}
        for cn in psutil.net_connections(kind="inet"):
            if cn.status == psutil.CONN_LISTEN and cn.laddr and cn.laddr.port in ports and cn.pid:
                pids.add(cn.pid)
        count = 0
        for pid in pids:
            for cn in psutil.Process(pid).net_connections(kind="inet"):
                ip = cn.raddr.ip if cn.raddr else None
                if ip and not (ip.startswith("127.") or ip in ("::1", "::ffff:127.0.0.1")):
                    count += 1
        return {"checked": True, "count": count, "processes": len(pids)}
    except Exception as e:
        return {"checked": False, "error": type(e).__name__}


def ledger_data(c):
    """Everything the "Sovereign Ledger" popover shows. Counts come from the database (so they cover every day run since
    the last reset); the network lines come from configuration and a live socket check, not from metering bytes."""
    ev = c.execute("SELECT raw_payload_json, raw_note_text, image_path FROM raw_feed_events").fetchall()
    pos = [json.loads(r["raw_payload_json"]) for r in ev if r["raw_payload_json"]]
    tr = [json.loads(r["stages_json"]).get("translate", {}) for r in c.execute("SELECT stages_json FROM runs")]
    ch = health(orchestrator.CHRONOS_URL)
    roles = {1: "Qwen4", 0: "Chronos-3"}
    return {
        "days_run": len(tr), "cloud_calls": STATE["cloud_calls"],
        "endpoints": {"qwen4": qwen_client.BASE_URL, "chronos3": orchestrator.CHRONOS_URL},
        "all_endpoints_loopback": _loopback(qwen_client.BASE_URL) and _loopback(orchestrator.CHRONOS_URL),
        "hf_hub_offline": (str(ch.get("hf_offline")) == "1") if "hf_offline" in ch else None,
        "aws_credentials_in_env": (bool(ch.get("aws_credentials_in_env")) or any(k.startswith("AWS_") and "KEY" in k for k in os.environ))
        if "aws_credentials_in_env" in ch else None,
        "non_local_connections": non_local_connections(),
        "processed_locally": {"pos_exports": len(pos), "pos_rows": sum(len(p.get("units") or {}) for p in pos),
                              "typed_emails": sum(1 for r in ev if not r["raw_payload_json"] and r["raw_note_text"]),
                              "manager_notes": sum(1 for r in ev if r["raw_payload_json"] and r["raw_note_text"]),
                              "whiteboard_photos": sum(1 for r in ev if r["image_path"])},
        "local_calls": json.loads(db.get_meta(c, "ledger_calls") or '{"qwen4": 0, "chronos3": 0}'),
        "translations": {"by_qwen4": sum(t.get("llm_calls") or 0 for t in tr), "step_shifted_from_cache": sum(t.get("cached") or 0 for t in tr),
                         # measured once on Amazon's translator prompt (docs/translator_bench_qwen4.md), not per call
                         "prompt_chars_each": 65000, "metered_api_cost_usd": 0.0},
        "gpu_memory": [{"gpu": g["gpu"], "role": roles.get(g["gpu"], f"GPU {g['gpu']}"), "used_mib": g["used_mib"],
                        "total_mib": g["total_mib"]} for g in sorted(orchestrator.gpu_snapshot(), key=lambda g: -g["gpu"])],
    }


def do_run(preset, image=None, custom_note=None):
    with RUN_LOCK:
        STATE["running"] = True
        c = con()
        qwen_up = services()["qwen4"].get("status") == "ok"
        try:
            if custom_note:
                res = orchestrator.run_day(c, "normal", emit, use_qwen=qwen_up, custom_note=custom_note)
            elif image:
                simulator_image = image
                orig = simulator.make_feed

                def patched(cn, day, p):
                    feed, truth = orig(cn, day, p)
                    for m in feed:
                        if m["image"]:
                            m["image"] = simulator_image
                    return feed, truth
                simulator.make_feed = patched
                try:
                    res = orchestrator.run_day(c, preset, emit, use_qwen=qwen_up)
                finally:
                    simulator.make_feed = orig
            else:
                res = orchestrator.run_day(c, preset, emit, use_qwen=qwen_up)
            res["qwen_used"] = qwen_up      # False = Qwen4 was offline: parse, translate and brief were skipped, not faked
            STATE["local_calls"] += sum((res.get("local_calls") or {}).values())
            record_run(c, res)
            STATE["last_run"] = res
        except Exception as e:
            emit({"type": "run_error", "error": f"{type(e).__name__}: {e}"})
            raise
        finally:
            STATE["running"] = False
            c.close()


class Step(BaseModel):
    preset: str = "normal"


@app.on_event("startup")
async def startup():
    global LOOP
    LOOP = asyncio.get_running_loop()
    ensure_pristine()
    asyncio.create_task(telemetry())


async def telemetry():
    while True:
        if SUBSCRIBERS:
            # off the event loop: nvidia-smi takes a moment, and the stream must keep flowing while it runs
            gpus = await asyncio.get_running_loop().run_in_executor(None, orchestrator.gpu_snapshot)
            emit({"type": "telemetry", "gpus": gpus, "running": STATE["running"]})
        await asyncio.sleep(1)      # 1 s, so the header sparklines show the hand-off between the two cards


@app.get("/api/state")
def state():
    c = con()
    D = db.get_meta(c, "sim_date")
    day = dt.date.fromisoformat(D)
    return {"sim_date": D, "weekday": day.strftime("%a"), "day_number": int(db.get_meta(c, "day_number")),
            "label": f"Day {db.get_meta(c, 'day_number')} - {day.strftime('%a, %b')} {day.day}",
            "branches": [{"branch_id": b, **v} for b, v in db.BRANCHES.items()],
            "categories": [{"id": k, "label": v} for k, v in db.CATEGORY_LABEL.items()],
            "presets": simulator.PRESETS, "running": STATE["running"], "services": services(),
            "gpus": orchestrator.gpu_snapshot(), "last_run": STATE["last_run"],
            "calls": {"cloud": STATE["cloud_calls"], "local": STATE["local_calls"]}}


@app.get("/api/series")
def series(branch: str, category: str):
    if branch not in db.BRANCHES or category not in db.CATEGORIES:
        raise HTTPException(404, "unknown branch or category")
    c = con()
    D = db.get_meta(c, "sim_date")
    start = (dt.date.fromisoformat(D) - dt.timedelta(days=29)).isoformat()
    hist = [dict(r) for r in c.execute("SELECT date, units_sold AS units, status FROM daily_sales WHERE branch_id=? AND category=? "
                                       "AND date>=? ORDER BY date", (branch, category, start))]
    run = c.execute("SELECT run_id FROM runs WHERE sim_date=? ORDER BY started_at DESC LIMIT 1", (D,)).fetchone()
    out = {"branch": branch, "category": category, "sim_date": D, "history": hist, "baseline": [], "steered": None,
           "anomaly": None, "sum14": None, "max7": None, "statements": [], "note": None}
    if not run:
        return out
    rid = run["run_id"]
    for mode in ("BASELINE", "STEERED"):
        rows = [dict(r) for r in c.execute("SELECT target_date AS date, p05, p10, p50, p90, p95 FROM forecasts WHERE run_id=? AND "
                                           "branch_id=? AND category=? AND mode=? ORDER BY target_date", (rid, branch, category, mode))]
        if mode == "BASELINE":
            out["baseline"] = rows
        elif rows:
            out["steered"] = rows
    a = c.execute("SELECT * FROM anomalies WHERE run_id=? AND branch_id=? AND category=?", (rid, branch, category)).fetchone()
    out["anomaly"] = dict(a) if a else None
    for kind, key in (("sum", "sum14"), ("max", "max7")):
        r = c.execute("SELECT p10, p50, p90, mode FROM aggregates WHERE run_id=? AND branch_id=? AND category=? AND kind=?",
                      (rid, branch, category, kind)).fetchone()
        out[key] = dict(r) if r else None
    stock = db.stock(c).get((branch, category))
    if out["sum14"]:
        out["sum14"].update(stock_on_hand=stock, decision=None if stock is None else ("REORDER NOW" if stock < out["sum14"]["p90"] else "HOLD"))
    if out["max7"]:
        out["max7"]["mechanic_capacity"] = db.BRANCHES[branch]["mechanic_capacity"]
    s = c.execute("SELECT raw_note, statements_json, delta_pct, baseline_p50_sum, steered_p50_sum FROM steering_logs WHERE run_id=? AND "
                  "branch_id=? AND category=?", (rid, branch, category)).fetchone()
    if s:
        out["note"] = s["raw_note"]
        out["statements"] = [x for x in json.loads(s["statements_json"]) if x.get("variate") in (category, None)]
        out["steering"] = {"delta_pct": s["delta_pct"], "baseline_p50_sum": s["baseline_p50_sum"], "steered_p50_sum": s["steered_p50_sum"]}
    return out


def start(preset, image=None):
    if preset not in simulator.PRESETS:
        raise HTTPException(400, f"preset must be one of {simulator.PRESETS}")
    if STATE["running"]:
        raise HTTPException(409, "a run is already in progress")
    threading.Thread(target=do_run, args=(preset, image), daemon=True).start()
    return {"started": True, "preset": preset}


@app.post("/api/step")
def step(body: Step):
    return start(body.preset)


@app.post("/api/inject/{preset}")
def inject(preset: str):
    return start(preset)


class CustomNote(BaseModel):
    branch_id: str
    text: str


@app.post("/api/custom-note")
def custom_note(body: CustomNote):
    """Run the next simulated day as a normal day, with a note typed by the presenter for one shop."""
    text = (body.text or "").strip()
    if body.branch_id not in db.BRANCHES:
        raise HTTPException(400, f"branch_id must be one of {list(db.BRANCHES)}")
    if not text:
        raise HTTPException(400, "the note is empty")
    if len(text) > 600:
        raise HTTPException(400, "the note is longer than 600 characters")
    if STATE["running"]:
        raise HTTPException(409, "a run is already in progress")
    threading.Thread(target=do_run, args=("normal", None, {"branch_id": body.branch_id, "text": text}), daemon=True).start()
    return {"started": True, "preset": "custom"}


@app.get("/api/ledger")
def ledger():
    c = con()
    try:
        return ledger_data(c)
    finally:
        c.close()


@app.post("/api/upload-whiteboard")
async def upload(file: UploadFile = File(...)):
    os.makedirs(UPLOADS, exist_ok=True)
    name = f"{int(time.time())}_{os.path.basename(file.filename or 'whiteboard.jpg')}"
    path = os.path.join(UPLOADS, name)
    with open(path, "wb") as fh:
        fh.write(await file.read())
    return start("whiteboard", path)


@app.post("/api/reset")
def reset():
    if STATE["running"]:
        raise HTTPException(409, "a run is in progress")
    ensure_pristine()
    shutil.copyfile(PRISTINE, db.DB_PATH)
    STATE.update(last_run=None, local_calls=0, cloud_calls=0)
    emit({"type": "reset"})
    return {"reset": True, "sim_date": db.get_meta(con(), "sim_date")}


@app.get("/api/image")
def image(path: str):
    full = os.path.abspath(path)
    if not full.startswith(os.path.abspath(os.path.join(db.ROOT, "sample_assets"))) or not os.path.exists(full):
        raise HTTPException(404, "no such image")
    return FileResponse(full)


@app.get("/api/stream")
async def stream():
    q: asyncio.Queue = asyncio.Queue()
    SUBSCRIBERS.add(q)

    async def gen():
        try:
            yield "data: " + json.dumps({"type": "hello", "running": STATE["running"]}) + "\n\n"
            while True:
                try:
                    ev = await asyncio.wait_for(q.get(), timeout=15)
                    yield "data: " + json.dumps(ev, default=str) + "\n\n"
                except asyncio.TimeoutError:
                    yield ": keep-alive\n\n"
        finally:
            SUBSCRIBERS.discard(q)
    return StreamingResponse(gen(), media_type="text/event-stream", headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})


if __name__ == "__main__":
    uvicorn.run(app, host="127.0.0.1", port=int(os.environ.get("PTC_PORT", "8000")), log_level="warning")
