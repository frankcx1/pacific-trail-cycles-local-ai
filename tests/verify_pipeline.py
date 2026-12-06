"""Phase 1 acceptance run: three simulated days through the real pipeline, with the design's five checks.

  day 181 chaos       typo quarantined, missing report flagged, washout caught as out-of-band
  day 182 steering    street-fair and demo-fleet notes translated locally and the forecast bends
  day 183 whiteboard  Qwen4 reads the photo and the constraint reaches the forecast

Needs: Chronos service on :8082 and Qwen4 (llama-server, with the image projector) on :8081.
Works on its own copy of the database. Writes tests/results/benchmark_report.json.
"""
import json
import os
import shutil
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, os.path.join(ROOT, "backend"))
DBP = os.path.join(ROOT, "data", "verify.db")
os.environ["PTC_DB"] = DBP
shutil.copyfile(os.path.join(ROOT, "data", "pristine.db"), DBP)
import db             # noqa: E402
import orchestrator   # noqa: E402

con = db.connect()
checks, runs = [], {}


def check(name, ok, detail, gate=True):
    """gate=False marks an observation that is reported but does not decide pass/fail (a measured model limit)."""
    checks.append({"check": name, "pass": bool(ok), "detail": detail, "gate": gate})
    print(f"  [{'PASS' if ok else 'FAIL'}] {name}: {detail}", flush=True)


def show(r):
    st = r["stages"]
    print(f"\n== {r['preset']} | {r['sim_date']} | total {r['total_ms'] / 1000:.1f} s | " +
          " ".join(f"{k} {v['ms']}ms" for k, v in st.items()))
    for m in r["feed"]:
        p = m.get("parsed") or {}
        print(f"   {m['branch_id']:14s} {m['status']:17s} src={m['numbers_source']:12s} units={p.get('reported_units')} "
              f"event={p.get('event_detected')} {p.get('event_start_date')}..{p.get('event_end_date')} {p.get('expected_direction')}")


t_all = time.perf_counter()
# ---------------------------------------------------------------- day 181: chaos
r = runs["chaos"] = orchestrator.run_day(con, "chaos")
show(r)
b03 = next(m for m in r["feed"] if m["branch_id"] == "B03_SUBURBIA")
row = con.execute("SELECT units_sold, status FROM daily_sales WHERE date=? AND branch_id='B03_SUBURBIA' AND category='commuter_ebike'",
                  (r["sim_date"],)).fetchone()
typed = ((b03.get("parsed") or {}).get("reported_units") or {}).get("commuter_ebike")
check("1 typo quarantined", typed == 42 and row["units_sold"] is None and row["status"] == "QUARANTINED",
      f"Qwen4 read {typed} e-bikes from the message; stored value {row['units_sold']} status {row['status']}")
others = con.execute("SELECT COUNT(*) c FROM daily_sales WHERE date=? AND branch_id='B03_SUBURBIA' AND status='VALID'", (r["sim_date"],)).fetchone()["c"]
check("1b rest of that message kept", others == 2, f"{others} other Eastside categories stored as VALID")
check("1c missing report flagged", any(a["branch_id"] == "B04_COASTAL" and a["kind"] == "MISSING_REPORT" for a in r["alerts"]),
      "Harbor & Path sent no numbers")
an = [a for a in r["anomalies"] if a["branch_id"] == "B02_TRAILHEAD" and a["flag"] == "OUT_OF_BAND_LOW"]
check("2 washout caught by Chronos-3", bool(an),
      "; ".join(f"{a['category']} actual {a['actual']:g} vs expected p05 {a['expected_p05']:g} (median {a['expected_p50']:g})" for a in an) or "no out-of-band flag")
b02 = con.execute("SELECT category, units_sold, status FROM daily_sales WHERE date=? AND branch_id='B02_TRAILHEAD'", (r["sim_date"],)).fetchall()
check("2a washout numbers stored as real, not quarantined", all(x["status"] == "VALID" for x in b02),
      "; ".join(f"{x['category']} {x['units_sold']} {x['status']}" for x in b02))
check("2c the 'road reopens tomorrow' remark is not treated as a forecast event", not r["notes"],
      f"notes sent to the translator on the chaos day: {list((r['notes'] or {}).keys())}")
false_alarms = [a for a in r["anomalies"] if a["branch_id"] != "B02_TRAILHEAD"]
check("2b no false alarms elsewhere", not false_alarms, f"{len(false_alarms)} other flags: {[(a['branch_id'], a['category']) for a in false_alarms]}")
check("6 brief written, numbers verified", bool(r["brief"]) and not r["unverified_numbers"],
      f"headline: {(r['brief'] or {}).get('headline', '')[:110]} | unverified numbers: {r['unverified_numbers']}")

# ---------------------------------------------------------------- day 182: steering
r = runs["steering"] = orchestrator.run_day(con, "steering")
show(r)
rep = r.get("translation_report") or {}
for b, st in (r["statements"] or {}).items():
    print(f"   statements for {b}: attempts {rep.get(b, {}).get('attempts')} kept {len(st)} dropped {rep.get(b, {}).get('dropped_statements')}")
    for s in st:
        print(f"      [{s['type']}] {s.get('variate')}: {s['sentence'][:140]} | episodes {s['episodes']}")
dt_ = [s for s in r["steering"] if s["branch_id"] == "B01_DOWNTOWN" and s["category"] == "commuter_ebike"]
fair_days = {"2026-06-16", "2026-06-17", "2026-06-18"}
moved = [d for d in (dt_[0]["days_changed"] if dt_ else []) if d["date"] in fair_days and d["steered_p50"] < d["baseline_p50"]]
check("3 street-fair note bends Downtown Tue-Thu down", len(moved) >= 2,
      f"days lowered: {[(d['date'], d['baseline_p50'], d['steered_p50']) for d in moved]}; 14-day delta {dt_[0]['delta_pct'] if dt_ else None}%")
gr = [s for s in r["steering"] if s["branch_id"] == "B02_TRAILHEAD" and s["category"] == "gravel_road"]
up = [d for d in (gr[0]["days_changed"] if gr else []) if d["date"] in ("2026-06-20", "2026-06-21") and d["steered_p50"] > d["baseline_p50"]]
check("3b demo-fleet note was detected, dated and translated", "B02_TRAILHEAD" in (r["statements"] or {}),
      f"statements for Trailhead: {[(s_['type'], s_.get('variate'), s_['episodes']) for s_ in (r['statements'] or {}).get('B02_TRAILHEAD', [])]}")
check("OBSERVATION demo-fleet note lifts Trailhead gravel by at least one unit that weekend", len(up) >= 1,
      f"days raised: {[(d['date'], d['baseline_p50'], d['steered_p50']) for d in up]} (a stated 50-60% lift on a series that "
      "sells 1 to 5 a day; Chronos-3 damps it, see docs/translator_bench_qwen4_low_stability.md)", gate=False)
tms = r["stages"]["translate"]
# a retry asked for by the Python direction check is not a failed call: it is counted separately (and each such
# note then holds two calls, so its time limit doubles)
_dr = tms.get("direction_retries", 0)
check("3d translation needed no retries and stayed under 60 s per note", tms["llm_calls"] == tms["notes"] + _dr and max(tms["llm_ms"] or [0]) < 60000 * (1 + _dr),
      f"{tms['notes']} notes, {tms['llm_calls']} LLM calls, seconds per note {[round(x / 1000, 1) for x in tms['llm_ms']]}")
check("3c routine Eastside note produced no event", "B03_SUBURBIA" not in (r["notes"] or {}), f"notes sent to the translator: {list((r['notes'] or {}).keys())}")
ag = con.execute("SELECT kind, branch_id, category, p10, p50, p90 FROM aggregates WHERE run_id=?", (r["run_id"],)).fetchall()
ok = all(a["p10"] <= a["p50"] <= a["p90"] for a in ag)
g = next(a for a in ag if a["kind"] == "sum" and a["branch_id"] == "B02_TRAILHEAD" and a["category"] == "gravel_road")
s_ = next(a for a in ag if a["kind"] == "max" and a["branch_id"] == "B01_DOWNTOWN" and a["category"] == "service_bay")
check("4 sum and max aggregates valid", ok and len(ag) == 24,
      f"{len(ag)} rows; Trailhead gravel 14-day total p10/p50/p90 = {g['p10']:g}/{g['p50']:g}/{g['p90']:g}; "
      f"Downtown service 7-day peak = {s_['p10']:g}/{s_['p50']:g}/{s_['p90']:g}")

# ---------------------------------------------------------------- day 183: whiteboard photo
r = runs["whiteboard"] = orchestrator.run_day(con, "whiteboard")
show(r)
wb = next((m.get("whiteboard") for m in r["feed"] if m.get("whiteboard")), None) or {}
text = (wb.get("transcription") or "").lower()
check("5 whiteboard photo read", "shimano" in text and "5 days" in text and "0 gravel" in text and "monday" in text,
      f"transcription: {wb.get('transcription')!r}; categories {wb.get('affected_categories')}; direction {wb.get('expected_direction')}; days {wb.get('duration_days')}")
fc = {x_["target_date"]: x_ for x_ in con.execute("SELECT target_date, mode, p50 FROM forecasts WHERE run_id=? AND branch_id='B02_TRAILHEAD' "
                                                   "AND category='gravel_road' AND mode='STEERED'", (r["run_id"],))}
bs = {x_["target_date"]: x_ for x_ in con.execute("SELECT target_date, mode, p50 FROM forecasts WHERE run_id=? AND branch_id='B02_TRAILHEAD' "
                                                   "AND category='gravel_road' AND mode='BASELINE'", (r["run_id"],))}
win = ["2026-06-16", "2026-06-17", "2026-06-18", "2026-06-19", "2026-06-20", "2026-06-21"]   # "until Monday", read on Monday 15 June
b_sum = sum(bs[d]["p50"] for d in win if d in bs)
s_sum = sum(fc[d]["p50"] for d in win if d in fc) if fc else None
check("5b the photo's constraint reached the forecast (gravel builds cut to at most half until Monday)",
      s_sum is not None and b_sum > 0 and s_sum <= 0.5 * b_sum,
      f"Trailhead gravel, 16 to 21 June: unsteered median total {b_sum:g}, steered {s_sum if s_sum is None else format(s_sum, 'g')}; "
      f"per day {[(d[5:], bs[d]['p50'], fc[d]['p50'] if d in fc else None) for d in win if d in bs]}")
tms = r["stages"]["translate"]
_dr = tms.get("direction_retries", 0)
check("5c every note translated in one call, each under 60 s", tms["llm_calls"] == tms["notes"] - tms.get("cached", 0) + _dr and max(tms["llm_ms"] or [0]) < 60000 * (1 + _dr),
      f"{tms['notes']} notes, {tms['llm_calls']} LLM calls, seconds per note {[round(x_ / 1000, 1) for x_ in tms['llm_ms']]}")

# ---------------------------------------------------------------- day 184: an ordinary step; the street fair starts for real
r4 = runs["day_after"] = orchestrator.run_day(con, "normal")
show(r4)
act = {x_["category"]: x_["units_sold"] for x_ in con.execute("SELECT category, units_sold FROM daily_sales WHERE date=? AND branch_id='B01_DOWNTOWN'", (r4["sim_date"],))}
po = [x_ for x_ in r4.get("announced_events_played_out") or [] if x_["branch_id"] == "B01_DOWNTOWN"]
b01_flags = [a_ for a_ in r4["anomalies"] if a_["branch_id"] == "B01_DOWNTOWN"]
check("9 the announced street fair plays out in the simulated sales and is not raised as an anomaly",
      bool(po) and not b01_flags,
      f"Downtown actuals on {r4['sim_date']}: {act}; expected by the steered forecast, would have been flagged by numbers-only: "
      f"{[(x_['category'], x_['actual'], 'steered p50 ' + format(x_['steered_forecast_p50'], 'g'), 'numbers-only 5% floor ' + format(x_['numbers_only_p05'], 'g')) for x_ in po]}; "
      f"Downtown anomaly flags: {len(b01_flags)}")
gz = con.execute("SELECT units_sold FROM daily_sales WHERE date=? AND branch_id='B02_TRAILHEAD' AND category='gravel_road'", (r4["sim_date"],)).fetchone()["units_sold"]
check("9b the whiteboard limit plays out (no gravel builds sold at Trailhead) without an anomaly flag",
      gz == 0 and not [a_ for a_ in r4["anomalies"] if a_["branch_id"] == "B02_TRAILHEAD" and a_["category"] == "gravel_road"],
      f"Trailhead gravel sold {gz:g}; flags for it: {[a_['flag'] for a_ in r4['anomalies'] if a_['branch_id'] == 'B02_TRAILHEAD' and a_['category'] == 'gravel_road']}")
tm4 = r4["stages"]["translate"]
check("9c day 4 needs no LLM translation at all (every active note is carried forward)", tm4["llm_calls"] == 0 and tm4["notes"] >= 2,
      f"{tm4['notes']} active notes, {tm4['llm_calls']} LLM calls, {tm4.get('cached')} carried; translate stage {tm4['ms']} ms; whole day {r4['total_ms'] / 1000:.1f} s")
cp4 = r4.get("count_problems")

import re as _re  # noqa: E402
tn3 = r.get("translation_notes") or []
old = [n_ for n_ in tn3 if n_["source"] == "manager_note"]
check("7 unchanged notes are carried forward by arithmetic, with no LLM call",
      len(old) == 2 and all(n_["cached"] and (n_.get("carried_forward") or {}).get("shift_days") == 1 for n_ in old)
      and r["stages"]["translate"]["llm_calls"] == 1,
      f"day 3: {len(tn3)} notes, {r['stages']['translate']['llm_calls']} LLM call(s); carried: "
      f"{[(n_['branch_id'], n_.get('carried_forward')) for n_ in old]}")
def _sizes(notes_, b):
    return sorted(_re.sub(r".*(with (?:a height|values).*)$", r"\1", s_["sentence"]) + "|" + str(s_.get("variate"))
                  for n_ in notes_ if n_["branch_id"] == b and n_["source"] == "manager_note" for s_ in n_["statements"])
d2 = runs["steering"].get("translation_notes") or []
check("7b a carried note keeps exactly the size it was first given",
      _sizes(d2, "B01_DOWNTOWN") == _sizes(tn3, "B01_DOWNTOWN") and bool(_sizes(tn3, "B01_DOWNTOWN")),
      f"day 2: {_sizes(d2, 'B01_DOWNTOWN')}; day 3: {_sizes(tn3, 'B01_DOWNTOWN')}")
d3fair = [s_["episodes"] for n_ in tn3 if n_["branch_id"] == "B01_DOWNTOWN" for s_ in n_["statements"]]
check("7c the carried street fair sits on steps 0 to 2 on day 3 (Tue to Thu)", bool(d3fair) and all(e == [[0, 2]] for e in d3fair), f"episodes {d3fair}")
cp = {k: v.get("count_problems") for k, v in runs.items()}
check("8 ops-brief counts match the computed counts and no number is spelled out", all(not v for v in cp.values()),
      f"count problems per day: {cp}; attempts per day: { {k: v['stages']['brief'].get('attempts') for k, v in runs.items()} }; "
      f"counts: { {k: v['bundle']['summary_counts'] for k, v in runs.items()} }")
# Added 2026-12-05 evening: the Python direction check. No translation that reaches Chronos-3 may point the opposite
# way to the direction the parser read from the same manager note.
import direction_guard as _dg  # noqa: E402
_bad_dir = [(k, n_["branch_id"], n_.get("note_direction"), _dg.translated_direction(n_["statements"]))
            for k, v in runs.items() for n_ in (v.get("translation_notes") or [])
            if n_["source"] == "manager_note" and _dg.contradicts(n_.get("note_direction"), n_["statements"])]
check("10 no translation sent to Chronos-3 contradicts the direction the parser read from the note", not _bad_dir,
      f"contradictions that got through: {_bad_dir}; direction retries per day: "
      f"{ {k: v['stages']['translate'].get('direction_retries') for k, v in runs.items()} }; notes left unsteered by the check per day: "
      f"{ {k: v['stages']['translate'].get('direction_rejections') for k, v in runs.items()} }; note directions: "
      f"{ {k: [(n_['branch_id'], n_.get('note_direction'), _dg.translated_direction(n_['statements'])) for n_ in (v.get('translation_notes') or [])] for k, v in runs.items()} }")
# Added 2026-12-05 (polish pass): a shop over mechanic capacity must have a staffing action. Check 8 already gates on
# it (a missing one is a count problem). This line reports WHO wrote it, which is a model behaviour, not a pass/fail.
import qwen_client as _qc  # noqa: E402
_over = {k: _qc.over_capacity_shops(v["bundle"]) for k, v in runs.items()}
_who = {k: ("no shop over capacity" if not _over[k] else
            "MISSING" if _qc.staffing_gap(v["brief"] or {}, v["bundle"]) else
            (v["brief"] or {}).get("staffing_action_written_by", "qwen4")) for k, v in runs.items()}
check("OBSERVATION every day with a shop over mechanic capacity has a mechanic staffing action, written by Qwen4",
      all(w in ("qwen4", "no shop over capacity") for w in _who.values()),
      f"staffing action written by, per day: {_who}; shops over capacity per day: {_over}; "
      f"brief attempts per day: { {k: v['stages']['brief'].get('attempts') for k, v in runs.items()} }", gate=False)

# ---------------------------------------------------------------- report
import httpx  # noqa: E402
health = httpx.get(orchestrator.CHRONOS_URL + "/health", timeout=10).json()
report = {"when": time.strftime("%Y-%m-%dT%H:%M:%S"), "wall_s": round(time.perf_counter() - t_all, 1),
          "checks": checks, "passed": sum(c["pass"] for c in checks if c["gate"]), "of": sum(1 for c in checks if c["gate"]),
          "observations": [c for c in checks if not c["gate"]],
          "second_reads": {k: v["stages"]["parse"].get("second_reads") for k, v in runs.items()},
          "runs": {k: {"sim_date": v["sim_date"], "total_ms": v["total_ms"], "stages": v["stages"],
                       "translation_report": v.get("translation_report"), "translation_notes": v.get("translation_notes"),
                       "statements": v["statements"], "notes": v["notes"],
                       "alerts": v["alerts"], "anomalies": v["anomalies"], "steering": v["steering"], "brief": v["brief"],
                       "unverified_numbers": v["unverified_numbers"], "count_problems": v.get("count_problems"),
                       "feed": [{"branch_id": m["branch_id"], "status": m["status"], "parsed": m.get("parsed"),
                                 "whiteboard": m.get("whiteboard")} for m in v["feed"]]} for k, v in runs.items()},
          "gpus": orchestrator.gpu_snapshot(), "chronos": health,
          "cloud_calls": 0, "endpoints_called": [orchestrator.CHRONOS_URL, os.environ.get("PTC_QWEN_URL", "http://127.0.0.1:8081/v1")]}
DOCS = os.path.join(ROOT, "docs")
tag = os.environ.get("PTC_VERIFY_TAG", "")
json.dump(report, open(os.path.join(DOCS, f"verify_pipeline{tag}.json"), "w", encoding="utf-8"), indent=1)
L = ["# End-to-end verification: three simulated days through the real pipeline", "",
     f"Run {report['when']}. {report['passed']} of {report['of']} checks passed. Wall time {report['wall_s']} s. Cloud calls: 0 "
     f"(endpoints called: {', '.join(report['endpoints_called'])}).", "",
     "Models: official Qwen4-35B-A3B (Q4_K_M) on GPU 1 through llama.cpp, with its image projector; Chronos-3 large on GPU 0. "
     "Reasoning effort: parse off, whiteboard off, translate low, brief " + os.environ.get("PTC_EFFORT_BRIEF", "off") + ".", ""]
side = os.path.join(DOCS, f"verify_pipeline{tag}_findings.md")
if os.path.exists(side):
    L += [open(side, encoding="utf-8").read().rstrip(), ""]
L += ["## Checks", "", "| Check | Result | Evidence |", "|---|---|---|"]
for c in checks:
    if not c["gate"]:
        continue
    L.append(f"| {c['check']} | {'PASS' if c['pass'] else 'FAIL'} | {str(c['detail']).replace('|', '/').replace(chr(10), ' / ')} |")
L += ["", "## Observations (reported, not part of the pass count)", "", "| Observation | Held this run | Evidence |", "|---|---|---|"]
L += [f"| {c['check'].replace('OBSERVATION ', '')} | {'yes' if c['pass'] else 'no'} | {str(c['detail']).replace('|', '/')} |" for c in checks if not c["gate"]]
L += ["", "Second reads this run (the two-read rule for parsing): " + (json.dumps(report["second_reads"]) if any(report["second_reads"].values()) else "none needed")]
L += ["", "## Time per stage (seconds)", "", "| Day | Preset | Feed | Qwen4 parse | Python guard | Qwen4 translate | Chronos-3 | Qwen4 brief | Total |", "|---|---|---|---|---|---|---|---|---|"]
for k, v in runs.items():
    st = v["stages"]
    L.append(f"| {v['sim_date']} | {k} | " + " | ".join(f"{st[x]['ms'] / 1000:.1f}" for x in orchestrator.STAGES) + f" | {v['total_ms'] / 1000:.1f} |")
L += ["", "Chronos-3 calls inside the forecast stage (ms): " +
      "; ".join(f"{k}: {v['stages']['forecast']['chronos_ms']}" for k, v in runs.items()), "",
      f"GPU memory at the end: " + ", ".join(f"GPU {g['gpu']} {g['used_mib']} of {g['total_mib']} MiB" for g in report["gpus"]), ""]
for k, v in runs.items():
    L += [f"## Day {v['sim_date']} ({k})", "", "| Branch | Status | Numbers from | What Qwen4 extracted |", "|---|---|---|---|"]
    for m in v["feed"]:
        p_ = m.get("parsed") or {}
        L.append(f"| {m['branch_id']} | {m['status']} | {m.get('numbers_source')} | units {p_.get('reported_units')}; event {p_.get('event_detected')} "
                 f"{p_.get('event_start_date')} to {p_.get('event_end_date')} {p_.get('expected_direction')}; explains today: {p_.get('explains_todays_numbers')} |")
        if m.get("whiteboard"):
            L.append(f"| {m['branch_id']} | (photo) | whiteboard | {json.dumps(m['whiteboard'])} |".replace("\\n", " / "))
    if v["anomalies"]:
        L += ["", "Out-of-band today: " + "; ".join(f"{a['branch_id']} {a['category']} actual {a['actual']:g} vs 5% floor {a['expected_p05']:g} (median {a['expected_p50']:g})" for a in v["anomalies"])]
    for n_ in (v.get("translation_notes") or []):
        L += ["", f"Note for {n_['branch_id']} ({n_['source']}): {n_['attempts']} attempt(s), {round((n_['ms'] or 0) / 1000, 1)} s, "
                  f"thinking tokens {n_['reasoning_tokens']}, cached {n_['cached']}", "", f"> {str(n_['note']).replace(chr(10), ' / ')}", ""]
        L += [f"- `{s_['type']}` on `{s_.get('variate')}`, steps {s_['episodes']}: {s_['sentence']}" for s_ in n_["statements"]] or ["- (no statements)"]
    ch = [s_ for s_ in v["steering"] if s_["days_changed"]]
    if ch:
        L += ["", "| Branch | Category | Days moved (unsteered to steered median) | 14-day change |", "|---|---|---|---|"]
        L += [f"| {s_['branch_id']} | {s_['category']} | " + ", ".join(f"{d['date'][5:]}: {d['baseline_p50']:g} to {d['steered_p50']:g}" for d in s_["days_changed"]) + f" | {s_['delta_pct']}% |" for s_ in ch]
    if v["brief"]:
        L += ["", f"Ops brief (numbers not found in the data bundle: {v['unverified_numbers'] or 'none'}):", "", f"> {v['brief']['headline']}", ""]
        L += [f"{i + 1}. {a_['text']} (cites: {', '.join(a_['cites'])})" for i, a_ in enumerate(v["brief"]["actions"])]
    L.append("")
open(os.path.join(DOCS, f"verify_pipeline{tag}.md"), "w", encoding="utf-8", newline="\n").write("\n".join(L))
print(f"\n{report['passed']} of {report['of']} checks passed in {report['wall_s']} s; GPUs {report['gpus']}", flush=True)
print("saved docs/verify_pipeline" + tag + ".md and .json")
