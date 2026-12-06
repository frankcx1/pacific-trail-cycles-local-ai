"""The six-stage daily run for Pacific Trail Cycles.

  1 feed       simulator posts today's branch messages (+ 14-day weather forecast)
  2 parse      Qwen4 turns each message (and any whiteboard photo) into strict JSON
  3 guard      Python: missing-report and typo guardrails, SQLite inserts, exact KPIs
  4 translate  Qwen4, through LocalQwenTranslator, turns event notes into Chronos-3 statements
  5 forecast   Chronos-3: baseline + steered quantiles, 14-day SUM, 7-day MAX, out-of-band check on today
  6 brief      Qwen4 writes the ops brief from the structured bundle; Python checks every number in it

`run_day(con, preset, emit)` runs one simulated day; `emit(event_dict)` receives progress events (the API
streams them to the UI). Nothing here calls a cloud service.
"""
import datetime as dt
import hashlib
import json
import math
import os
import subprocess
import sys
import time
import uuid

import httpx

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import db
import direction_guard
import frames
import qwen_client
import simulator
import statement_shift

CHRONOS_URL = os.environ.get("PTC_CHRONOS_URL", "http://127.0.0.1:8082")
STAGES = ["feed", "parse", "guard", "translate", "forecast", "brief"]
MIN_GAP = 2      # units outside the 5-95% band before a day is called an anomaly
THINK_BUDGET = int(os.environ.get("PTC_TRANSLATE_THINK_BUDGET", "2000"))   # thinking tokens per translation call
Q = ["0.05", "0.1", "0.5", "0.9", "0.95"]
_http = httpx.Client(timeout=900)

EXTRA_SCHEMA = """
CREATE TABLE IF NOT EXISTS active_notes (
  note_id INTEGER PRIMARY KEY AUTOINCREMENT, created_sim_date TEXT, branch_id TEXT, source TEXT, note TEXT,
  start_date TEXT, end_date TEXT, direction TEXT, categories_json TEXT);
CREATE TABLE IF NOT EXISTS translation_cache (
  key TEXT PRIMARY KEY, branch_id TEXT, sim_date TEXT, effort TEXT, note TEXT, texts_json TEXT, report_json TEXT, ms REAL);
CREATE TABLE IF NOT EXISTS runs (
  run_id TEXT PRIMARY KEY, sim_date TEXT, preset TEXT, started_at TEXT, total_ms REAL, stages_json TEXT,
  bundle_json TEXT, truth_json TEXT);
"""


def clean(x):
    """NaN / inf (a missing or quarantined day) become null so every result is valid JSON."""
    if isinstance(x, float):
        return x if math.isfinite(x) else None
    if isinstance(x, dict):
        return {k: clean(v) for k, v in x.items()}
    if isinstance(x, (list, tuple)):
        return [clean(v) for v in x]
    return x


def gpu_snapshot():
    try:
        out = subprocess.check_output(["nvidia-smi", "--query-gpu=index,memory.used,memory.total,utilization.gpu",
                                       "--format=csv,noheader,nounits"], text=True, timeout=5)
        return [{"gpu": int(a), "used_mib": int(b), "total_mib": int(c), "util_pct": int(d)}
                for a, b, c, d in (l.split(", ") for l in out.strip().splitlines())]
    except Exception:
        return []


CALLS = {"chronos3": 0}


def _post(path, body):
    CALLS["chronos3"] += 1
    r = _http.post(CHRONOS_URL + path, json=body)
    if r.status_code != 200:
        raise RuntimeError(f"chronos {path} {r.status_code}: {r.text[:400]}")
    return r.json()


def about_series(branch_id):
    """One line telling the translator whose numbers these are, so a note about another shop is not applied here."""
    b = db.BRANCHES[branch_id]
    return (f"Daily figures for ONE shop only: the {b['name']} branch ({branch_id}) of Pacific Trail Cycles, a bicycle retailer. "
            "Columns: commuter_ebike = commuter e-bikes sold, gravel_road = gravel and road bike builds sold, "
            "service_bay = service work orders closed. A note about a different branch says nothing about this shop.")


def dated_note(r):
    """The note as the translator sees it: the manager's words, plus the day it was written and the calendar dates
    worked out when it arrived. Without this, a relative phrase such as "next Tuesday" is re-read against a later
    forecast window on each following day (on the second end-to-end run that cost one translation 16,000 tokens of
    thinking and 223 seconds)."""
    made = dt.date.fromisoformat(r["created_sim_date"])
    line = f"[Note received {made.strftime('%A')} {made.isoformat()}."
    if r["start_date"]:
        a_ = dt.date.fromisoformat(r["start_date"])
        b_ = dt.date.fromisoformat(r["end_date"] or r["start_date"])
        line += (f" Dates worked out on arrival: {a_.strftime('%A')} {a_.isoformat()}" +
                 (f" through {b_.strftime('%A')} {b_.isoformat()}" if b_ != a_ else "") + ".")
    return r["note"] + "\n" + line + "]"


def whiteboard_end(day, wb):
    """Last affected day of a whiteboard constraint: the day before the weekday it names ("until Monday"), else the
    stated number of days, else five days."""
    names = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"]
    wd = (wb.get("ends_on_weekday") or "").strip().lower()
    if wd in names:
        ahead = (names.index(wd) - day.weekday()) % 7 or 7
        return day + dt.timedelta(days=ahead - 1)
    n = wb.get("duration_days") or 5
    return day + dt.timedelta(days=max(n - 1, 0))


def typo_flag(value, median, recent_max):
    """The guardrail from the design (reject a number > 3x or < 0.2x the trailing median), with two adjustments made
    after the first dry run quarantined an ordinary Saturday: the median is of the same weekday over the last 8 weeks,
    and for low-volume series (median under 3, where ratios mean nothing) the test is > 3x the 60-day maximum."""
    if value is None or median is None:
        return None
    if median >= 3:
        if value > 3 * median:
            return f"{value:g} is more than 3x the same-weekday median of {median:g}"
        if value < 0.2 * median:
            return f"{value:g} is less than 0.2x the same-weekday median of {median:g}"
    elif recent_max is not None and value > max(3 * recent_max, 6):
        return f"{value:g} is more than 3x the 60-day maximum of {recent_max:g}"
    return None


def apply_custom_note(feed, custom_note):
    """Put a presenter-typed note into one shop's message for today (the "Custom Note" bar). Nothing downstream is
    special-cased: the note is parsed, guarded and translated exactly like a simulator-written one.
    A shop with a POS export gets the typed text as its whole note (its numbers come from the export). Eastside types
    its closeout by hand, so there the text is added under the figures instead of replacing them."""
    for m in feed:
        if m["branch_id"] != custom_note["branch_id"]:
            continue
        text = custom_note["text"].strip()
        if m["pos"]:
            m["note"] = text
        else:
            body, sep, sig = (m["note"] or "").partition("\n\n-- \n")
            m["note"] = body.replace(" Normal week ahead.", "") + "\n\n" + text + sep + sig
    return feed


def run_day(con, preset="normal", emit=lambda e: None, use_qwen=True, custom_note=None):
    """custom_note = {"branch_id", "text"}: run a normal simulated day with that note typed in for one shop. The run
    is reported as preset "custom". The simulator does not make a typed-in event come true on later days."""
    con.executescript(EXTRA_SCHEMA)
    CALLS["chronos3"] = 0
    qwen_calls = 0
    run_id = uuid.uuid4().hex[:10]
    prev = dt.date.fromisoformat(db.get_meta(con, "sim_date"))
    day = prev + dt.timedelta(days=1)
    D = day.isoformat()
    day_no = int(db.get_meta(con, "day_number")) + 1
    stages, t_run = {}, time.perf_counter()

    def stage(name):
        emit({"type": "stage_start", "run_id": run_id, "stage": name, "gpus": gpu_snapshot()})
        return time.perf_counter()

    def done(name, t0, **info):
        stages[name] = {"ms": round((time.perf_counter() - t0) * 1000), **info}
        emit({"type": "stage_done", "run_id": run_id, "stage": name, **stages[name], "gpus": gpu_snapshot()})

    if custom_note:
        preset = "custom"
    emit({"type": "run_start", "run_id": run_id, "sim_date": D, "day_number": day_no, "preset": preset,
          **({"custom_note": custom_note} if custom_note else {})})

    # ------------------------------------------------------------------ 1 feed
    t0 = stage("feed")
    simulator.publish_weather_forecast(con, day)
    feed, truth = simulator.make_feed(con, day, "normal" if custom_note else preset)
    if custom_note:
        apply_custom_note(feed, custom_note)
        truth["preset"], truth["custom_note"] = "custom", custom_note
    for m in feed:
        cur = con.execute("INSERT INTO raw_feed_events (received_at, sim_date, branch_id, raw_payload_json, raw_note_text, "
                          "image_path, validation_status) VALUES (?,?,?,?,?,?,?)",
                          (dt.datetime.now().isoformat(timespec="seconds"), D, m["branch_id"],
                           json.dumps(m["pos"]) if m["pos"] else None, m["note"], m["image"], "RECEIVED"))
        m["event_id"] = cur.lastrowid
    con.commit()
    done("feed", t0, messages=len(feed))
    # the raw messages, as they arrived, so the inbox can fill at stage 1 instead of after the run
    emit({"type": "feed", "run_id": run_id, "sim_date": D,
          "messages": [{k: m.get(k) for k in ("branch_id", "pos", "note", "image")} for m in feed]})

    # ------------------------------------------------------------------ 2 parse (Qwen4)
    t0 = stage("parse")
    parse_ms, parse_tokens = [], 0
    for m in feed:
        parsed, info = qwen_client.parse_feed_checked(m) if use_qwen else (None, {"ms": 0})
        m["parsed"], m["parse_info"] = parsed, info
        parse_ms.append(info["ms"])
        qwen_calls += info.get("reads", 1) if use_qwen else 0
        parse_tokens += (info.get("usage") or {}).get("completion_tokens", 0)
        if m["image"]:
            wb, wi = qwen_client.read_whiteboard(m["image"], D) if use_qwen else (None, {"ms": 0})
            m["whiteboard"], m["whiteboard_info"] = wb, wi
            qwen_calls += 1 if use_qwen else 0
            parse_ms.append(wi["ms"])
        con.execute("UPDATE raw_feed_events SET qwen_extracted_json=? WHERE event_id=?",
                    (json.dumps({"parsed": parsed, "whiteboard": m.get("whiteboard")}), m["event_id"]))
        m["parse_reads"] = {"reads": info.get("reads", 1), "first_read_problems": info.get("first_read_problems") or [],
                            "used": info.get("used", "first")}
        emit({"type": "parsed", "run_id": run_id, "branch_id": m["branch_id"], "parsed": parsed,
              "whiteboard": m.get("whiteboard"), "ms": info["ms"], **m["parse_reads"]})
    con.commit()
    done("parse", t0, calls=len(parse_ms), per_call_ms=parse_ms, output_tokens=parse_tokens,
         second_reads=[{"branch_id": m["branch_id"], **m["parse_reads"]} for m in feed if m.get("parse_reads", {}).get("reads", 1) > 1])

    # ------------------------------------------------------------------ 3 guardrails + SQL + exact KPIs (Python)
    t0 = stage("guard")
    alerts = []
    for m in feed:
        bid, parsed = m["branch_id"], m.get("parsed") or {}
        rain, temp = truth["weather"][bid]["rain_mm"], truth["weather"][bid]["temp_c"]
        if m["pos"]:
            units, revenue, src = dict(m["pos"]["units"]), m["pos"]["revenue_usd"], "pos_export"
        elif parsed.get("has_sales_figure"):
            units, revenue, src = dict(parsed.get("reported_units") or {}), parsed.get("reported_revenue_usd"), "message_text"
        else:
            units, revenue, src = {}, None, "none"
        status, detail = "ACCEPTED", []
        if not units or all(units.get(c) is None for c in db.CATEGORIES):
            status = "MISSING_REPORT"
            detail.append("no sales figure in the message")
            alerts.append({"branch_id": bid, "kind": "MISSING_REPORT", "detail": "No sales numbers received.",
                           "manager_said": (m["note"] or "")[:200]})
        for cat in db.CATEGORIES:
            v = units.get(cat)
            med = db.trailing_median(con, bid, cat, D)
            mx = db.trailing_max(con, bid, cat, D)
            # The typo guardrail applies to numbers a person typed. A POS export is machine-written: an extreme value
            # there is a real day (the first end-to-end run quarantined Trailhead's genuine washout slump as a "typo"),
            # so it is stored and left to the Chronos-3 out-of-band check.
            why = typo_flag(v, med, mx) if src == "message_text" else None
            if v is None:
                row = (D, bid, cat, None, None, rain, temp, "MISSING")
            elif why:
                row = (D, bid, cat, None, None, rain, temp, "QUARANTINED")
                status = "QUARANTINED_TYPO"
                detail.append(f"{cat}: {why}")
                alerts.append({"branch_id": bid, "kind": "QUARANTINED_TYPO", "category": cat, "reported_value": v,
                               "same_weekday_median": med, "detail": why})
            else:
                share = (v * simulator.seed_data.PRICE[cat])
                row = (D, bid, cat, v, round(share, 2), rain, temp, "VALID")
            con.execute("INSERT OR REPLACE INTO daily_sales VALUES (?,?,?,?,?,?,?,?)", row)
        m["status"], m["numbers_source"] = status, src
        con.execute("UPDATE raw_feed_events SET validation_status=?, detail=? WHERE event_id=?",
                    (status, "; ".join(detail), m["event_id"]))
        # future events become active notes that steer forecasts until they have passed
        ev = None
        if parsed.get("event_detected"):
            ev = {"source": "manager_note", "note": m["note"], "start": parsed.get("event_start_date"),
                  "end": parsed.get("event_end_date"), "direction": parsed.get("expected_direction"),
                  "cats": parsed.get("affected_categories") or []}
        wb = m.get("whiteboard") or {}
        # The photo step has ONE dependable job: reading the writing (correct in every run). Its yes/no judgment of
        # whether the board states a constraint was wrong in one recorded run, so it is not used as a gate: any board
        # with writing becomes a note, and the translator decides what, if anything, it means for the forecast (it
        # returns no statements for text that says nothing).
        if (wb.get("transcription") or "").strip():
            ev = {"source": "whiteboard_photo", "note": "Shop whiteboard: " + (wb.get("transcription") or ""),
                  # a supply limit on the board applies from tomorrow, the first day the forecast covers (today's sales
                  # are already in the books); dating it from today made one translation weak in the sixth end-to-end run
                  "start": (day + dt.timedelta(days=1)).isoformat(), "end": max(whiteboard_end(day, wb), day + dt.timedelta(days=1)).isoformat(),
                  "direction": wb.get("expected_direction"), "cats": wb.get("affected_categories") or []}
        if ev:
            m["status"] = status = "EVENT_DETECTED" if status == "ACCEPTED" else status
            con.execute("INSERT INTO active_notes (created_sim_date, branch_id, source, note, start_date, end_date, direction, "
                        "categories_json) VALUES (?,?,?,?,?,?,?,?)",
                        (D, bid, ev["source"], ev["note"], ev["start"], ev["end"] or ev["start"] or D, ev["direction"],
                         json.dumps(ev["cats"])))
        emit({"type": "validated", "run_id": run_id, "branch_id": bid, "status": status, "detail": detail,
              "numbers_source": src, "units": units})
    db.set_meta(con, "sim_date", D)
    db.set_meta(con, "day_number", day_no)
    con.commit()
    kpis = db.kpis(con, D)
    done("guard", t0, alerts=len(alerts))

    # ------------------------------------------------------------------ 4 translate notes -> Chronos-3 statements (Qwen4)
    t0 = stage("translate")
    notes_rows = con.execute("SELECT * FROM active_notes WHERE end_date IS NULL OR end_date > ? ORDER BY note_id", (D,)).fetchall()
    notes = {}
    for r in notes_rows:
        notes[r["branch_id"]] = (notes.get(r["branch_id"], "") + "\n" + dated_note(r)).strip()
    rows, fut = frames.past_rows(con, D), frames.future_rows(con, D)
    # ONE NOTE, ONE TRANSLATION. Each active note is translated on its own and the statements are then merged per
    # branch. The fifth end-to-end run showed why: two notes for one shop in a single prompt (a demo weekend and a
    # parts shortage) came back as a vague "negative level shift" instead of "values at exactly 0", while every
    # single-note translation in the bench was clean. It also makes the cache natural: a translation is stored in
    # SQLite keyed by note + forecast window + settings, so re-forecasting the same day or toggling views costs no
    # LLM call. (A new day needs a new translation, because Amazon's sentences state positions as "N steps into the
    # forecast window".)
    effort = os.environ.get("PTC_EFFORT_TRANSLATE", "low")
    items, statements, report, per_note, llm_calls, cached, failures, meta = {}, {}, {}, [], 0, 0, {}, None
    direction_retries, direction_rejections = 0, 0
    for r in notes_rows:
        bid, text = r["branch_id"], dated_note(r)
        # 1. the note's FIRST translation, carried forward by arithmetic if the note is from an earlier day
        key = f"note:{r['note_id']}|{frames.HORIZON}|{effort}|{THINK_BUDGET}"
        hit = con.execute("SELECT texts_json, report_json, ms, sim_date FROM translation_cache WHERE key=?", (key,)).fetchone()
        one, rep, ms, was_cached, carried = None, {}, 0, False, None
        dcheck, direction_rejected = None, False
        if hit:
            first = json.loads(hit["texts_json"])
            src_item = first["items"].get(bid) or {"cutoff": hit["sim_date"], "statements": []}
            moved, info = statement_shift.shift(src_item, D)
            if moved is not None:
                one = {**{k: first[k] for k in ("freq", "prediction_length", "text_version")}, "items": {bid: moved} if moved["statements"] else {}}
                rep, was_cached, carried = json.loads(hit["report_json"]), True, info
                cached += 1
        emit({"type": "translate_item_start", "run_id": run_id, "branch_id": bid, "note_id": r["note_id"], "source": r["source"],
              "note": r["note"], "cached": was_cached, "carried_forward": carried})
        # 2. otherwise ask Qwen4 (a new note, or one whose sentences could not be moved safely)
        if one is None and use_qwen:
            r1 = _post("/translate", {"rows": rows, "future": fut, "prediction_length": frames.HORIZON,
                                      "notes": {bid: {"about_this_series": about_series(bid), "manager_note": text}},
                                      "reasoning_effort": effort, "max_tokens": 8192, "max_attempts": 2,
                                      "thinking_budget_tokens": THINK_BUDGET})
            one, rep, ms = r1["texts"], (r1["items"] or {}).get(bid, {}), r1["ms"]
            llm_calls += rep.get("attempts", 0)
            failures.update({f"{bid}#{r['note_id']}": v for v in (r1.get("failures") or {}).values()})
            # DIRECTION CHECK (Python). The parser and the translator read the same note in separate calls. If the
            # parser says the event pushes sales one way and every directional statement points the other way, the
            # translation is rejected and Qwen4 is asked once more. If the second answer contradicts as well, this
            # note steers nothing: an unsteered forecast is better than one bent the wrong way. See direction_guard.py.
            first_stmts = (one["items"].get(bid) or {}).get("statements") or []
            # Applied to manager notes only: the parser's direction there has the two-read rule behind it. The photo
            # step's own judgments are not used as gates (see the whiteboard comment above).
            if r["source"] == "manager_note" and direction_guard.contradicts(r["direction"], first_stmts):
                first_dir = direction_guard.translated_direction(first_stmts)
                r2 = _post("/translate", {"rows": rows, "future": fut, "prediction_length": frames.HORIZON,
                                          "notes": {bid: {"about_this_series": about_series(bid), "manager_note": text}},
                                          "reasoning_effort": effort, "max_tokens": 8192, "max_attempts": 2,
                                          "thinking_budget_tokens": THINK_BUDGET})
                rep2 = (r2["items"] or {}).get(bid, {})
                llm_calls += rep2.get("attempts", 0)
                direction_retries += 1
                ms += r2["ms"]
                second_stmts = (r2["texts"]["items"].get(bid) or {}).get("statements") or []
                attempts_both = (rep.get("attempts", 0) or 0) + (rep2.get("attempts", 0) or 0)
                if direction_guard.contradicts(r["direction"], second_stmts):
                    direction_rejected = True
                    direction_rejections += 1
                    one = {**{k: one[k] for k in ("freq", "prediction_length", "text_version")}, "items": {}}
                    rep = {**rep2, "attempts": attempts_both}
                    dcheck = {"note_says": r["direction"], "first_translation": first_dir,
                              "second_translation": direction_guard.translated_direction(second_stmts),
                              "action": "both translations contradicted the note; this note steers nothing today"}
                else:
                    one, rep = r2["texts"], {**rep2, "attempts": attempts_both}
                    dcheck = {"note_says": r["direction"], "first_translation": first_dir,
                              "second_translation": direction_guard.translated_direction(second_stmts),
                              "action": "first translation rejected, second accepted"}
            if not hit and not direction_rejected:
                con.execute("INSERT OR REPLACE INTO translation_cache VALUES (?,?,?,?,?,?,?,?)",
                            (key, bid, D, effort, text, json.dumps(one), json.dumps(rep), ms))
                con.commit()
        if one is None:
            continue
        meta = {k: one[k] for k in ("freq", "prediction_length", "text_version")}
        got = (one["items"].get(bid) or {}).get("statements") or []
        if got:
            items.setdefault(bid, {"cutoff": one["items"][bid]["cutoff"], "statements": []})["statements"] += got
            statements.setdefault(bid, []).extend(got)
        note_rep = {"note_id": r["note_id"], "branch_id": bid, "source": r["source"], "note": r["note"], "attempts": rep.get("attempts", 0),
                    "retries": rep.get("retries", 0), "kept_statements": len(got), "dropped_statements": rep.get("dropped_statements"),
                    "reasoning_tokens": rep.get("reasoning_tokens"),
                    "errors": (rep.get("errors") or []) + ([f"direction check: note says {dcheck['note_says']}, first translation said "
                                                            f"{dcheck['first_translation']}; {dcheck['action']}"] if dcheck else []),
                    "cached": was_cached, "ms": ms, "carried_forward": carried, "direction_check": dcheck,
                    "note_direction": r["direction"],
                    "fell_back_to_unsteered": not got, "statements": got}
        per_note.append(note_rep)
        agg = report.setdefault(bid, {"attempts": 0, "retries": 0, "kept_statements": 0, "dropped_statements": 0, "ms": 0,
                                      "reasoning_tokens": 0, "errors": [], "cached": True, "notes": 0})
        agg["notes"] += 1
        for k_ in ("attempts", "retries", "kept_statements", "ms"):
            agg[k_] += note_rep[k_] or 0
        agg["dropped_statements"] += note_rep["dropped_statements"] or 0
        agg["reasoning_tokens"] += note_rep["reasoning_tokens"] or 0
        agg["errors"] += note_rep["errors"]
        agg["cached"] = agg["cached"] and was_cached
        agg["fell_back_to_unsteered"] = not statements.get(bid)
        emit({"type": "translate_item_done", "run_id": run_id, "branch_id": bid, "note_id": r["note_id"], "statements": got,
              "report": {k_: v_ for k_, v_ in note_rep.items() if k_ != "statements"}, "ms": ms, "cached": was_cached})
    texts = {**meta, "items": items, "failures": {}} if items else None
    done("translate", t0, notes=len(notes_rows), branches=len(notes), llm_calls=llm_calls, cached=cached, effort=effort,
         thinking_budget_tokens=THINK_BUDGET, statements=sum(len(v) for v in statements.values()), failures=failures, items=report,
         direction_retries=direction_retries, direction_rejections=direction_rejections,
         llm_ms=[n["ms"] for n in per_note])
    emit({"type": "translated", "run_id": run_id, "notes": notes, "statements": statements, "failures": failures})

    # ------------------------------------------------------------------ 5 Chronos-3
    t0 = stage("forecast")
    chronos_ms = {}
    base = _post("/forecast", {"rows": rows, "future": fut, "prediction_length": frames.HORIZON})
    chronos_ms["baseline"] = base["ms"]
    steer = None
    if texts:
        steer = _post("/forecast", {"rows": rows, "future": fut, "prediction_length": frames.HORIZON, "texts": texts})
        chronos_ms["steered"] = steer["ms"]
        # Chronos-3 switches cross-learning off for items that carry text. For those branches the gray baseline is
        # therefore re-run with cross-learning off as well, so the two curves differ ONLY by the text.
        fair = _post("/forecast", {"rows": rows, "future": fut, "prediction_length": frames.HORIZON, "cross_learning": False})
        chronos_ms["baseline_no_cross_learning"] = fair["ms"]
        swap = {(x["item_id"], x["target_name"], x["timestamp"]): x for x in fair["rows"] if x["item_id"] in statements}
        base["rows"] = [swap.get((x["item_id"], x["target_name"], x["timestamp"]), x) for x in base["rows"]]
    # Library limit found on the first end-to-end run: chronos-forecasting 3.0.0 raises "aggregation is not supported
    # with text". The 14-day total and 7-day peak therefore always come from the numbers-only model, and every result
    # says so (`aggregates_use_text: false`); they do not reflect a note that is steering the daily curve.
    sum14 = _post("/aggregate", {"rows": rows, "future": fut, "aggregation": "sum", "window": 14})
    max7 = _post("/aggregate", {"rows": rows, "future": fut, "aggregation": "max", "window": 7})
    chronos_ms["sum14"], chronos_ms["max7"] = sum14["ms"], max7["ms"]
    # out-of-band check: what did the model expect for TODAY, knowing only yesterday and before?
    P = prev.isoformat()
    back = _post("/forecast", {"rows": frames.past_rows(con, P), "future": frames.future_rows(con, P),
                               "prediction_length": frames.HORIZON})
    chronos_ms["backtest"] = back["ms"]
    expected = {(x["item_id"], x["target_name"]): x for x in back["rows"] if x["timestamp"] == D}
    # An event that was announced and steered into yesterday's forecast is not a surprise when it happens. Where the
    # previous run steered a shop, today's actuals are judged against that steered forecast instead.
    prev_run = con.execute("SELECT run_id FROM runs WHERE sim_date=? ORDER BY started_at DESC LIMIT 1", (P,)).fetchone()
    numbers_only_expected = dict(expected)
    judged_against = {}
    if prev_run:
        steered_shops = {r_["branch_id"] for r_ in con.execute("SELECT DISTINCT branch_id FROM steering_logs WHERE run_id=?", (prev_run["run_id"],))}
        for r_ in con.execute("SELECT branch_id, category, p05, p50, p95 FROM forecasts WHERE run_id=? AND target_date=? AND mode='STEERED'",
                              (prev_run["run_id"], D)):
            if r_["branch_id"] in steered_shops:
                expected[(r_["branch_id"], r_["category"])] = {"0.05": r_["p05"], "0.5": r_["p50"], "0.95": r_["p95"]}
                judged_against[r_["branch_id"]] = "yesterday's steered forecast"
    anomalies = []
    actual = {(r["branch_id"], r["category"]): r["units_sold"] for r in
              con.execute("SELECT branch_id, category, units_sold FROM daily_sales WHERE date=?", (D,))}
    for key, e in expected.items():
        a = actual.get(key)
        if a is None:
            continue
        # Outside the model's 5-95% band for today, by at least MIN_GAP units. The gap is there because twelve
        # series are checked every day: a bare 5-95% test would raise about one alert a day by chance alone, most of
        # them a single unit on a low-volume series.
        flag = "OUT_OF_BAND_LOW" if a <= e["0.05"] - MIN_GAP else ("OUT_OF_BAND_HIGH" if a >= e["0.95"] + MIN_GAP else None)
        if flag:
            said = next((m.get("parsed") or {} for m in feed if m["branch_id"] == key[0]), {}).get("explains_todays_numbers")
            anomalies.append({"branch_id": key[0], "category": key[1], "actual": a, "expected_p05": e["0.05"],
                              "expected_p50": e["0.5"], "expected_p95": e["0.95"], "flag": flag, "manager_explanation": said,
                              "judged_against": judged_against.get(key[0], "numbers-only forecast")})
            con.execute("INSERT INTO anomalies VALUES (?,?,?,?,?,?,?,?,?)",
                        (run_id, D, key[0], key[1], a, e["0.05"], e["0.5"], e["0.95"], flag))
    # Announced events that happened: days the numbers-only forecast WOULD have flagged, but the steered forecast expected.
    played_out = []
    flagged = {(a_["branch_id"], a_["category"]) for a_ in anomalies}
    for key, e in expected.items():
        a = actual.get(key)
        nb = numbers_only_expected.get(key)
        if a is None or nb is None or key[0] not in judged_against or key in flagged:
            continue
        if a <= nb["0.05"] - MIN_GAP or a >= nb["0.95"] + MIN_GAP:
            played_out.append({"branch_id": key[0], "category": key[1], "actual": a, "steered_forecast_p50": e["0.5"],
                               "numbers_only_p05": nb["0.05"], "numbers_only_p50": nb["0.5"], "numbers_only_p95": nb["0.95"],
                               "direction": "below" if a < nb["0.5"] else "above"})
    # The same days, with yesterday's full steered band, for the "false alarm prevented" callout on screen. Kept out
    # of the brief's facts bundle (which stays exactly as verified); this list goes to the UI only.
    false_alarms_prevented = [
        {"branch_id": p_["branch_id"], "category": p_["category"], "date": D, "actual": p_["actual"],
         "steered_p05": expected[(p_["branch_id"], p_["category"])]["0.05"], "steered_p50": p_["steered_forecast_p50"],
         "steered_p95": expected[(p_["branch_id"], p_["category"])]["0.95"], "numbers_only_p05": p_["numbers_only_p05"],
         "numbers_only_p50": p_["numbers_only_p50"], "numbers_only_p95": p_["numbers_only_p95"], "direction": p_["direction"],
         "rule": f"an alert fires at {MIN_GAP} or more units outside the 5-95% band"} for p_ in played_out]
    for mode, res in (("BASELINE", base), ("STEERED", steer)):
        for x in (res["rows"] if res else []):
            con.execute("INSERT INTO forecasts VALUES (?,?,?,?,?,?,?,?,?,?,?)",
                        (run_id, D, x["timestamp"], x["item_id"], x["target_name"], mode, *[x[q] for q in Q]))
    stock = db.stock(con)
    reorder, staffing = {}, {}
    for x in sum14["rows"]:
        bid, cat = x["item_id"], x["target_name"]
        con.execute("INSERT INTO aggregates VALUES (?,?,?,?,?,?,?,?,?,?)",
                    (run_id, D, bid, cat, "BASELINE", "sum", 14, x["0.1"], x["0.5"], x["0.9"]))
        if cat != "service_bay":
            on_hand = stock.get((bid, cat))
            reorder.setdefault(bid, {})[cat] = {"demand_14d_p50": x["0.5"], "demand_14d_p90": x["0.9"], "stock_on_hand": on_hand,
                                                "decision": "REORDER NOW" if on_hand is not None and on_hand < x["0.9"] else "HOLD"}
    for x in max7["rows"]:
        bid, cat = x["item_id"], x["target_name"]
        con.execute("INSERT INTO aggregates VALUES (?,?,?,?,?,?,?,?,?,?)",
                    (run_id, D, bid, cat, "BASELINE", "max", 7, x["0.1"], x["0.5"], x["0.9"]))
        if cat == "service_bay":
            cap = db.BRANCHES[bid]["mechanic_capacity"]
            staffing[bid] = {"peak_day_work_orders_p50": x["0.5"], "peak_day_work_orders_p90": x["0.9"], "mechanic_capacity": cap,
                             "over_capacity": bool(x["0.5"] > cap)}
    steering = []
    if steer:
        bidx = {(x["item_id"], x["target_name"], x["timestamp"]): x["0.5"] for x in base["rows"]}
        for bid in statements:
            for cat in db.CATEGORIES:
                s_rows = [x for x in steer["rows"] if x["item_id"] == bid and x["target_name"] == cat]
                b_sum = round(sum(bidx[(bid, cat, x["timestamp"])] for x in s_rows), 1)
                s_sum = round(sum(x["0.5"] for x in s_rows), 1)
                delta = round((s_sum - b_sum) / b_sum * 100, 1) if b_sum else None
                days = [{"date": x["timestamp"], "baseline_p50": bidx[(bid, cat, x["timestamp"])], "steered_p50": x["0.5"]}
                        for x in s_rows if abs(x["0.5"] - bidx[(bid, cat, x["timestamp"])]) >= 1]
                steering.append({"branch_id": bid, "category": cat, "baseline_p50_sum_14d": b_sum, "steered_p50_sum_14d": s_sum,
                                 "delta_pct": delta, "days_changed": days})
                con.execute("INSERT INTO steering_logs VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
                            (run_id, D, bid, cat, notes.get(bid), " | ".join(s["sentence"] for s in statements[bid]
                                                                            if s.get("variate") in (cat, None)),
                             json.dumps(statements[bid]), report.get(bid, {}).get("ms"), steer["ms"], b_sum, s_sum, delta))
    con.commit()
    done("forecast", t0, chronos_ms=chronos_ms, anomalies=len(anomalies), steered=bool(steer), vram=base.get("vram"))

    # ------------------------------------------------------------------ 6 ops brief (Qwen4) + number check (Python)
    t0 = stage("brief")
    names = {b: v["name"] for b, v in db.BRANCHES.items()}
    bundle = {
        "date": D, "weekday": day.strftime("%A"), "day_number": day_no, "branch_names": names,
        "today": {f"{k['branch_id']}.{k['category']}": {"units": k["today_units"], "last7_units": k["last7_units"],
                                                        "wow_pct": k["wow_pct"], "mtd_units": k["mtd_units"]} for k in kpis},
        "summary_counts": {
            "shops_total": len(db.BRANCHES),
            "missing_report_count": sum(1 for a_ in alerts if a_["kind"] == "MISSING_REPORT"),
            "quarantined_entry_count": sum(1 for a_ in alerts if a_["kind"] == "QUARANTINED_TYPO"),
            "out_of_band_alert_count": len(anomalies),
            "reorder_flag_count": sum(1 for v_ in reorder.values() for c_ in v_.values() if c_["decision"] == "REORDER NOW"),
            "shops_with_a_reorder_flag_count": sum(1 for v_ in reorder.values() if any(c_["decision"] == "REORDER NOW" for c_ in v_.values())),
            "over_capacity_shop_count": sum(1 for v_ in staffing.values() if v_["over_capacity"]),
            "under_capacity_shop_count": sum(1 for v_ in staffing.values() if not v_["over_capacity"]),
            "active_event_note_count": len(notes_rows)},
        "alerts": alerts, "anomalies": anomalies,
        "announced_events_that_played_out_today": played_out,
        "reorder": reorder, "staffing": staffing,
        "steering": [{k: v for k, v in s.items()} for s in steering if s["days_changed"]],
        "events": [{"branch_id": r["branch_id"], "source": r["source"], "note": r["note"], "start": r["start_date"],
                    "end": r["end_date"]} for r in notes_rows],
    }
    bundle = clean(bundle)
    brief, binfo, unverified, brief_attempts, count_problems = None, {"ms": 0}, [], 0, []
    if use_qwen:
        brief, binfo = qwen_client.ops_brief(bundle)
        count_problems = qwen_client.brief_check(brief, bundle) if brief else []
        brief_attempts = 1
        if brief and count_problems:                 # one redraft, with the specific mistakes named
            brief2, binfo2 = qwen_client.ops_brief(bundle, corrections=count_problems)
            binfo["ms"] += binfo2["ms"]
            brief_attempts = 2
            if brief2 and len(qwen_client.brief_check(brief2, bundle)) < len(count_problems):
                brief = brief2
            count_problems = qwen_client.brief_check(brief, bundle)
        # A shop over mechanic capacity always gets a staffing action. Qwen4 is asked for one (prompt rule 5) and gets
        # one redraft; if both drafts leave it out, Python writes it from the staffing facts and says so.
        if brief and qwen_client.staffing_gap(brief, bundle):
            fix = qwen_client.python_staffing_action(bundle)
            if len(brief["actions"]) >= 4:
                brief["action_replaced_by_python"] = brief["actions"][-1]
                brief["actions"] = brief["actions"][:3]
            brief["actions"].append(fix)
            brief["staffing_action_written_by"] = "python"
            count_problems = qwen_client.brief_check(brief, bundle)
        if brief:                                     # an alert the data does not contain never reaches the screen
            bad = qwen_client.unsupported_alerts(brief, bundle)
            if bad:
                brief["alerts"] = [a_ for a_ in brief["alerts"] if a_ not in bad]
                brief["alerts_removed_by_python"] = bad
                count_problems = qwen_client.brief_check(brief, bundle)
        if brief:
            unverified = qwen_client.number_check(brief, bundle)
            md = "### " + brief["headline"] + "\n\n" + "\n".join(f"- **{a['kind']}** {names.get(a['branch_id'], a['branch_id'])}: {a['text']}"
                                                                 for a in brief["alerts"]) + "\n\n" + \
                 "\n".join(f"{i + 1}. {a['text']}" for i, a in enumerate(brief["actions"]))
            con.execute("INSERT INTO ops_briefs VALUES (?,?,?,?,?,?,?)",
                        (run_id, D, brief["headline"], json.dumps(brief["actions"]), json.dumps(anomalies), md, binfo["ms"]))
    done("brief", t0, llm_ms=binfo["ms"], unverified_numbers=unverified,
         count_problems=count_problems if use_qwen and brief else [], attempts=brief_attempts if use_qwen and brief else 0,
         output_tokens=(binfo.get("usage") or {}).get("completion_tokens"))
    total = round((time.perf_counter() - t_run) * 1000)
    con.execute("INSERT INTO runs VALUES (?,?,?,?,?,?,?,?)",
                (run_id, D, preset, dt.datetime.now().isoformat(timespec="seconds"), total, json.dumps(stages),
                 json.dumps(clean(bundle)), json.dumps(truth)))
    con.commit()
    result = {"run_id": run_id, "sim_date": D, "day_number": day_no, "preset": preset, "total_ms": total, "stages": stages,
              "feed": [{k: m.get(k) for k in ("branch_id", "pos", "note", "image", "parsed", "whiteboard", "status", "numbers_source",
                                              "parse_reads")}
                       for m in feed],
              "alerts": alerts, "anomalies": anomalies, "announced_events_played_out": played_out,
              "false_alarms_prevented": false_alarms_prevented,
              **({"custom_note": custom_note} if custom_note else {}),
              "notes": notes, "statements": statements,
              "steering": steering, "reorder": reorder, "staffing": staffing,
              "translation_report": report, "translation_notes": per_note, "aggregates_use_text": False,
              "aggregates_note": "Chronos-3's sum/max aggregation does not accept text (library limit), so the reorder "
                                 "and peak figures come from the numbers-only forecast.",
              "brief": brief, "unverified_numbers": unverified,
              "count_problems": count_problems if use_qwen and brief else [], "truth": truth, "bundle": bundle,
              # every model call this run made; all of them went to 127.0.0.1
              "local_calls": {"qwen4": qwen_calls + llm_calls + (brief_attempts if use_qwen and brief else 0),
                              "chronos3": CALLS["chronos3"]},
              "cloud_calls": 0}
    emit({"type": "run_done", "run_id": run_id, "total_ms": total, "stages": stages})
    return clean(result)
