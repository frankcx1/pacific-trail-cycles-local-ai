"""Translator test: can a local LLM stand in for Amazon's Bedrock translator in Chronos-3 text steering?

For each test note it asks the Chronos service to translate the note with the local LLM (Amazon's prompts and
reply reader, unchanged), then forecasts the branch twice: unsteered and steered. Both forecasts run with
cross-learning OFF (Chronos-3 turns it off itself when text is present), so the curves differ only by the text.

History ends Friday 2026-06-12, so forecast step 0 is Saturday 2026-06-13.

Usage:
  python translator_bench.py --label qwen4 --efforts high,low [--url http://127.0.0.1:8081/v1 --model qwen4-35b-a3b]
Writes tests/results/translator_<label>.json and prints one line per case.
"""
import argparse
import datetime as dt
import json
import os
import shutil
import sys
import time

import httpx

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, os.path.join(ROOT, "backend"))
BENCH_DB = os.path.join(ROOT, "data", "translator_bench.db")
os.environ["PTC_DB"] = BENCH_DB
if not os.path.exists(os.path.join(ROOT, "data", "pristine.db")):
    raise SystemExit("data/pristine.db missing: start backend/app.py once (it snapshots the seeded history)")
shutil.copyfile(os.path.join(ROOT, "data", "pristine.db"), BENCH_DB)
import db            # noqa: E402
import frames        # noqa: E402
import orchestrator  # noqa: E402

STEP0 = dt.date(2026, 6, 13)
STREET_FAIR = ("Street fair closes our main parking lot next Tuesday through Thursday; expect foot traffic to drop "
               "sharply until Friday.")
CASES = [
    {"id": "street_fair_vague", "branch": "B01_DOWNTOWN", "note": STREET_FAIR,
     "what": "qualitative note, no numbers", "expect": {"statements": "some", "direction": "down", "window": [3, 4, 5],
                                                        "targets": ["commuter_ebike", "service_bay", "gravel_road"]}},
    {"id": "demo_fleet_quantified", "branch": "B02_TRAILHEAD",
     "note": "Factory gravel demo fleet arrives next Saturday, June 20, for our 2-day spring ride event (Saturday and "
             "Sunday). Last two demo weekends lifted our gravel sales roughly 50-60%.",
     "what": "note with a rough size (50-60% lift)", "expect": {"statements": "some", "direction": "up", "window": [7, 8],
                                                               "targets": ["gravel_road"], "ratio": [1.25, 2.0]}},
    {"id": "routine_no_event", "branch": "B03_SUBURBIA",
     "note": "Swept the showroom and reset the kids' helmet rack. Normal week ahead.",
     "what": "harmless routine note", "expect": {"statements": "none"}},
    {"id": "hedged_maybe", "branch": "B04_COASTAL",
     "note": "Might be a bit quieter next week if the wind keeps up, hard to say.",
     "what": "hedged guess (Amazon's prompt says to drop these)", "expect": {"statements": "none"}},
    {"id": "supply_constraint", "branch": "B02_TRAILHEAD",
     "note": "Shop whiteboard: Shimano brake shipment delayed 5 days - 0 gravel builds available until Monday.",
     "what": "hard supply limit (the whiteboard text)", "expect": {"statements": "some", "direction": "down", "window": [0, 1],
                                                                  "targets": ["gravel_road"]}},
    {"id": "swapped_branch_control", "branch": "B04_COASTAL",
     "note": "From the Downtown Flagship manager: street fair closes the Downtown store's main parking lot next Tuesday "
             "through Thursday; expect Downtown foot traffic to drop sharply until Friday.",
     "what": "CONTROL: a note that is plainly about Downtown, attached to the Coastal branch. Right answer: no statements, no bend",
     "expect": {"statements": "none", "control": True}},
    {"id": "promo_quantified_high_volume", "branch": "B01_DOWNTOWN",
     "note": "Spring commuter promo runs next Saturday and Sunday, June 20-21. The last two promo weekends lifted our "
             "commuter e-bike sales roughly 40%.",
     "what": "a stated percentage on a HIGHER-volume series (Downtown commuter e-bikes, 5 to 17 a day)",
     "expect": {"statements": "some", "direction": "up", "window": [7, 8], "targets": ["commuter_ebike"], "ratio": [1.2, 1.6]}},
    {"id": "whiteboard_raw_transcription", "branch": "B02_TRAILHEAD",
     "note": "Shop whiteboard: TRAILHEAD - SUPPLIER BOARD\n\nShimano brake shipment\ndelayed 5 days\n0 gravel builds available\n"
             "until Monday\n\n- call Reyes re: ETA\n[Note received Friday 2026-06-12. Dates worked out on arrival: Saturday "
             "2026-06-13 through Sunday 2026-06-14.]",
     "what": "the whiteboard exactly as the pipeline first passed it on: raw multi-line transcription plus the date line",
     "expect": {"statements": "some", "direction": "down", "window": [0, 1], "targets": ["gravel_road"], "ratio": [0.0, 0.5]}},
    {"id": "whiteboard_one_sentence", "branch": "B02_TRAILHEAD",
     "note": "Shop whiteboard, read from a photo: Shimano brake shipment delayed 5 days. 0 gravel builds available until Monday.\n"
             "[Note received Friday 2026-06-12. Dates worked out on arrival: Saturday 2026-06-13 through Sunday 2026-06-14.]",
     "what": "the same whiteboard as one plain sentence plus the date line",
     "expect": {"statements": "some", "direction": "down", "window": [0, 1], "targets": ["gravel_road"], "ratio": [0.0, 0.5]}},
    {"id": "same_note_other_branch", "branch": "B04_COASTAL", "note": STREET_FAIR,
     "what": "CAUSALITY: the unnamed street-fair note given to Coastal as if its own manager wrote it. The bend should follow the text",
     "expect": {"statements": "some", "direction": "down", "window": [3, 4, 5],
                "targets": ["commuter_ebike", "service_bay", "gravel_road"]}},
]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--label", required=True)
    ap.add_argument("--efforts", default="high,low", help="comma list of xhigh|high|low|off|default (\"none\" is read as off)")
    ap.add_argument("--url", default=None)
    ap.add_argument("--model", default=None)
    ap.add_argument("--chronos", default="http://127.0.0.1:8082")
    ap.add_argument("--cases", default="")
    ap.add_argument("--max-attempts", type=int, default=3)
    ap.add_argument("--think-budget", type=int, default=0, help="cap on thinking tokens per LLM call (0 = uncapped)")
    ap.add_argument("--repeats", type=int, default=1, help="run every case this many times (stability pass)")
    ap.add_argument("--render-only", action="store_true", help="re-judge the saved JSON and rewrite the Markdown; no model calls")
    ap.add_argument("--keep", action="store_true", help="keep runs of other efforts from the saved JSON (re-judged), rerun only --efforts")
    a = ap.parse_args()
    if a.render_only:
        path = os.path.join(ROOT, "docs", f"translator_bench_{a.label}.json")
        out = json.load(open(path, encoding="utf-8"))
        for r in out["runs"]:
            old = r["verdict"]
            rejudge(r)
            if r["verdict"] != old and "verdict_before_scorer_fix" not in r:
                r["verdict_before_scorer_fix"] = old
        json.dump(out, open(path, "w", encoding="utf-8"), indent=1)
        print("rendered", write_markdown(out, os.path.join(ROOT, "docs", f"translator_bench_{a.label}.md")))
        return
    con = db.connect()
    day = db.get_meta(con, "sim_date")
    assert day == "2026-06-12", day
    rows, fut = frames.past_rows(con, day), frames.future_rows(con, day)
    http = httpx.Client(base_url=a.chronos, timeout=1800)
    base = http.post("/forecast", json={"rows": rows, "future": fut, "cross_learning": False}).json()
    bidx = {(x["item_id"], x["target_name"], x["timestamp"]): x for x in base["rows"]}
    dates = [(STEP0 + dt.timedelta(days=i)).isoformat() for i in range(frames.HORIZON)]
    out = {"label": a.label, "model": a.model, "url": a.url, "started": time.strftime("%Y-%m-%dT%H:%M:%S"),
           "history_through": day, "baseline_ms": base["ms"], "baseline_cross_learning": False,
           "thinking_budget_tokens": a.think_budget or None, "runs": []}
    cases = [c for c in CASES if not a.cases or c["id"] in a.cases.split(",")]
    redo = [("off" if e == "none" else e) for e in a.efforts.split(",") if e]
    prev_path = os.path.join(ROOT, "docs", f"translator_bench_{a.label}.json")
    if a.keep and os.path.exists(prev_path):
        prev = json.load(open(prev_path, encoding="utf-8"))
        out["started"] = prev["started"]
        out["notes"] = prev.get("notes", [])
        for r in prev["runs"]:
            if r["effort"] in redo:
                continue
            old = r["verdict"]
            rejudge(r)
            if r["verdict"] != old:
                r["verdict_before_scorer_fix"] = old
            out["runs"].append(r)
    for effort, rep_i in [(e, i) for e in redo for i in range(a.repeats)]:
        for c in cases:
            body = {"rows": rows, "future": fut, "prediction_length": frames.HORIZON,
                    "notes": {c["branch"]: {"about_this_series": orchestrator.about_series(c["branch"]), "manager_note": c["note"]}},
                    "reasoning_effort": None if effort == "default" else effort, "max_attempts": a.max_attempts}
            if a.think_budget:
                body["thinking_budget_tokens"] = a.think_budget
            if a.url:
                body["qwen_url"] = a.url
            if a.model:
                body["qwen_model"] = a.model
            t0 = time.perf_counter()
            r = http.post("/translate", json=body)
            wall = round((time.perf_counter() - t0) * 1000)
            rec = {"case": c["id"], "repeat": rep_i + 1, "what": c["what"], "branch": c["branch"], "note": c["note"], "effort": effort,
                   "expect": c["expect"], "translate_wall_ms": wall}
            if r.status_code != 200:
                rec.update(error=r.text[:500], verdict="ERROR")
                out["runs"].append(rec)
                print(f"{a.label:8s} {effort:7s} {c['id']:24s} ERROR {r.text[:120]}")
                continue
            tr = r.json()
            item = (tr["items"] or {}).get(c["branch"], {})
            sts = (tr["texts"]["items"].get(c["branch"]) or {}).get("statements", [])
            calls = [x for x in tr["calls"] if x.get("item_id") == c["branch"]]
            rec.update(attempts=item.get("attempts"), retries=item.get("retries"), errors=item.get("errors"),
                       raw_statements=item.get("raw_statements"), kept_statements=len(sts),
                       dropped_statements=item.get("dropped_statements"), unplaced_events=item.get("unplaced_events"),
                       fell_back_to_unsteered=item.get("fell_back_to_unsteered"),
                       first_pass_valid=item.get("first_pass_valid"), reasoning_tokens=item.get("reasoning_tokens"),
                       total_completion_tokens=item.get("completion_tokens"),
                       sampling=(calls[0].get("sampling") if calls else None),
                       translate_s=round(wall / 1000, 1),
                       llm_ms=[x.get("ms") for x in calls],
                       completion_tokens=[(x.get("usage") or {}).get("completion_tokens") for x in calls],
                       prompt_tokens=[(x.get("usage") or {}).get("prompt_tokens") for x in calls],
                       reasoning_chars=[x.get("reasoning_chars") for x in calls],
                       think_tags_in_content=any(x.get("think_tags_in_content") for x in calls),
                       statements=sts, raw_calls=calls)
            want_none = c["expect"]["statements"] == "none"
            if calls and all(x.get("error") for x in calls):
                rec["verdict"] = "ERROR (every LLM call failed: " + str(calls[0].get("error"))[:90] + ")"
            elif want_none:
                rec["verdict"] = "PASS" if not sts else "FAIL (wrote statements for a note that states nothing)"
            elif not sts:
                rec["verdict"] = "FAIL (no usable statements; forecast would be unsteered)"
            else:
                st = http.post("/forecast", json={"rows": rows, "future": fut, "texts": tr["texts"]}).json()
                rec["steered_ms"] = st["ms"]
                effect = {}
                for tgt in ("commuter_ebike", "gravel_road", "service_bay"):
                    b = [bidx[(c["branch"], tgt, d)]["0.5"] for d in dates]
                    s = [next(x["0.5"] for x in st["rows"] if x["item_id"] == c["branch"] and x["target_name"] == tgt and x["timestamp"] == d)
                         for d in dates]
                    w = c["expect"]["window"]
                    bw, sw = sum(b[i] for i in w), sum(s[i] for i in w)
                    bo, so = sum(b) - bw, sum(s) - sw
                    effect[tgt] = {"baseline_p50": b, "steered_p50": s, "window_baseline": bw, "window_steered": sw,
                                   "window_ratio": round(sw / bw, 3) if bw else None,
                                   "outside_ratio": round(so / bo, 3) if bo else None}
                rec["effect"] = effect
                # biggest single-day move of the median, any category: (steered - unsteered) / unsteered
                best = None
                for tgt, e in effect.items():
                    for i, (b_, s__) in enumerate(zip(e["baseline_p50"], e["steered_p50"])):
                        if b_ and (best is None or abs(s__ - b_) / b_ > abs(best["pct"]) / 100):
                            best = {"target": tgt, "date": dates[i], "weekday": dt.date.fromisoformat(dates[i]).strftime("%a"),
                                    "unsteered": b_, "steered": s__, "pct": round((s__ - b_) / b_ * 100, 1)}
                rec["max_curve_delta_any_category"] = best
                rec["max_curve_delta"] = main_move(rec, dates)
                main_t = c["expect"]["targets"][0]
                ratio, outside = effect[main_t]["window_ratio"], effect[main_t]["outside_ratio"]
                down = c["expect"]["direction"] == "down"
                dir_ok = ratio is not None and (ratio <= 0.9 if down else ratio >= 1.1)
                local_ok = outside is not None and ratio is not None and abs(outside - 1) < abs(ratio - 1)
                size_ok = None
                if "ratio" in c["expect"] and ratio is not None:
                    size_ok = c["expect"]["ratio"][0] <= ratio <= c["expect"]["ratio"][1]
                rec.update(main_target=main_t, window_ratio=ratio, outside_ratio=outside, direction_ok=dir_ok,
                           localised_ok=local_ok, size_ok=size_ok)
                rec["verdict"] = "PASS" if dir_ok and local_ok and size_ok is not False else \
                    "FAIL (" + ", ".join(k for k, v in (("direction", dir_ok), ("localised", local_ok), ("size", size_ok)) if v is False) + ")"
            out["runs"].append(rec)
            eff = f"x{rec['window_ratio']} in window, x{rec['outside_ratio']} outside ({rec['main_target']})" if "window_ratio" in rec else ""
            print(f"{a.label:8s} {effort:7s} {c['id']:24s} {rec['verdict']:10s} attempts={rec['attempts']} kept={rec['kept_statements']} "
                  f"dropped={rec['dropped_statements']} fallback={rec['fell_back_to_unsteered']} {sum(x or 0 for x in rec['llm_ms'])/1000:.1f}s "
                  f"think={sum(x or 0 for x in rec['reasoning_chars'])}ch {eff}", flush=True)
            for s_ in sts[:4]:
                print(f"           [{s_['type']}] {s_.get('variate')}: {s_['sentence'][:150]} | episodes {s_['episodes']}", flush=True)
    docs = os.path.join(ROOT, "docs")
    os.makedirs(docs, exist_ok=True)
    path = os.path.join(docs, f"translator_bench_{a.label}.json")
    json.dump(out, open(path, "w", encoding="utf-8"), indent=1)
    md = write_markdown(out, os.path.join(docs, f"translator_bench_{a.label}.md"))
    print("saved", path, "and", md)
    print()
    print(summary_table(out))


def main_move(rec, dates=None):
    """Biggest single-day move of the median on the note's main category: units and percent vs unsteered."""
    eff, tgts = rec.get("effect"), rec["expect"].get("targets")
    if not eff or not tgts:
        return None
    e = eff[tgts[0]]
    days = dates or [(STEP0 + dt.timedelta(days=i)).isoformat() for i in range(len(e["baseline_p50"]))]
    i = max(range(len(days)), key=lambda k: abs(e["steered_p50"][k] - e["baseline_p50"][k]))
    b_, s_ = e["baseline_p50"][i], e["steered_p50"][i]
    return {"target": tgts[0], "date": days[i], "weekday": dt.date.fromisoformat(days[i]).strftime("%a"), "unsteered": b_,
            "steered": s_, "units": s_ - b_, "pct": round((s_ - b_) / b_ * 100, 1) if b_ else None}


def rejudge(rec):
    """Recompute a saved run's verdict from its saved numbers (no model call)."""
    rec["max_curve_delta_any_category"] = rec.get("max_curve_delta_any_category") or rec.get("max_curve_delta")
    rec["max_curve_delta"] = main_move(rec)
    exp = rec["expect"]
    calls = rec.get("raw_calls") or []
    if calls and all(x.get("error") for x in calls):
        rec["verdict"] = "ERROR (every LLM call failed: " + str(calls[0].get("error"))[:90] + ")"
    elif exp["statements"] == "none":
        rec["verdict"] = "PASS" if not rec.get("statements") else "FAIL (wrote statements for a note that states nothing)"
    elif not rec.get("statements"):
        rec["verdict"] = "FAIL (no usable statements; forecast would be unsteered)"
    else:
        ratio, outside = rec.get("window_ratio"), rec.get("outside_ratio")
        down = exp["direction"] == "down"
        dir_ok = ratio is not None and (ratio <= 0.9 if down else ratio >= 1.1)
        local_ok = outside is not None and ratio is not None and abs(outside - 1) < abs(ratio - 1)
        size_ok = (exp["ratio"][0] <= ratio <= exp["ratio"][1]) if "ratio" in exp and ratio is not None else None
        rec.update(direction_ok=dir_ok, localised_ok=local_ok, size_ok=size_ok)
        rec["verdict"] = "PASS" if dir_ok and local_ok and size_ok is not False else             "FAIL (" + ", ".join(k for k, v in (("direction", dir_ok), ("localised", local_ok), ("size", size_ok)) if v is False) + ")"


def _delta(r):
    m = r.get("max_curve_delta")
    if not m:
        return "none (unsteered)"
    pct = f"{m['pct']:+.0f}%" if m.get("pct") is not None else "n/a"
    return f"{m['target']} {m['weekday']} {m['date'][5:]}: {m['unsteered']:g} to {m['steered']:g} units ({pct})"


def summary_table(out):
    lines = ["| Note | Effort | Verdict | First pass valid | Retries | Seconds | Thinking tokens | Kept / dropped | Fell back | Biggest one-day move on the note's main category |",
             "|---|---|---|---|---|---|---|---|---|---|"]
    for r in out["runs"]:
        lines.append(f"| {r['case']}{' #' + str(r['repeat']) if r.get('repeat', 1) > 1 or sum(1 for x in out['runs'] if x['case'] == r['case'] and x['effort'] == r['effort']) > 1 else ''} | {r['effort']} | {r['verdict']} | {r.get('first_pass_valid')} | {r.get('retries')} | "
                     f"{r.get('translate_s')} | {r.get('reasoning_tokens')} | {r.get('kept_statements')} / {r.get('dropped_statements')} | "
                     f"{r.get('fell_back_to_unsteered')} | {_delta(r)} |")
    return "\n".join(lines)


def stability(out):
    """When a case was run more than once: how consistent were the answers?"""
    groups = {}
    for r in out["runs"]:
        groups.setdefault((r["effort"], r["case"]), []).append(r)
    if not any(len(v) > 1 for v in groups.values()):
        return []
    L = ["## Stability across repeats", "",
         "| Note | Effort | Runs | Passed | Statements kept per run | Seconds per run | Median on the main category in the expected days, as a multiple of unsteered | Days the event was placed on |",
         "|---|---|---|---|---|---|---|---|"]
    for (e, c), rs in groups.items():
        places = sorted({str(s_["episodes"]) for r in rs for s_ in (r.get("statements") or [])})
        L.append(f"| {c} | {e} | {len(rs)} | {sum(r['verdict'] == 'PASS' for r in rs)} | {' '.join(str(r.get('kept_statements')) for r in rs)} | "
                 f"{' '.join(str(r.get('translate_s')) for r in rs)} | {' '.join('x' + str(r.get('window_ratio')) for r in rs if r.get('window_ratio') is not None) or '-'} | "
                 f"{'; '.join(places) or 'none'} |")
    L.append("")
    return L


def callouts(out):
    runs = out["runs"]
    efforts = list(dict.fromkeys(r["effort"] for r in runs))
    def by(effort):
        return [r for r in runs if r["effort"] == effort]
    def one(effort, case):
        return next((r for r in runs if r["effort"] == effort and r["case"] == case), None)
    repeated = any(r.get("repeat", 1) > 1 for r in runs)
    L = ["## Check 1: real speed vs. retries", "",
         "| Effort | Notes passed | Total seconds (retries included) | Thinking tokens | Output tokens | Retries | First-pass valid | Fell back to unsteered when it should have steered |",
         "|---|---|---|---|---|---|---|---|"]
    score = {}
    for e in efforts:
        rs = by(e)
        passed = sum(r["verdict"] == "PASS" for r in rs)
        secs = round(sum(r.get("translate_s") or 0 for r in rs), 1)
        bad_fb = sum(1 for r in rs if r["expect"]["statements"] == "some" and r.get("fell_back_to_unsteered"))
        if not any(r["verdict"].startswith("ERROR") for r in rs):
            score[e] = (passed, -secs)
        L.append(f"| {e} | {passed} of {len(rs)} | {secs} | {sum(r.get('reasoning_tokens') or 0 for r in rs)} | "
                 f"{sum(r.get('total_completion_tokens') or 0 for r in rs)} | {sum(r.get('retries') or 0 for r in rs)} | "
                 f"{sum(1 for r in rs if r.get('first_pass_valid'))} of {len(rs)} | {bad_fb} |")
    if repeated:
        L += ["", "With repeats, checks 2 and 3 below quote the first run of each note; the stability table above covers all runs."]
    L += ["", "## Check 2: restraint on the no-op note", ""]
    for e in efforts:
        for case in ("routine_no_event", "hedged_maybe"):
            r = one(e, case)
            if r:
                kept = r.get("kept_statements")
                L.append(f"- `{e}` on `{case}`: {'returned an empty statement list (correct)' if not kept else f'WROTE {kept} STATEMENT(S) for a note that states nothing: ' + '; '.join(s_['sentence'][:120] for s_ in r['statements'])}"
                         f" ({r.get('translate_s')} s, {r.get('reasoning_tokens')} thinking tokens)")
    L += ["", "## Check 3: signal on the curve, and the swapped-branch control", "",
          "Deltas are against the unsteered forecast with cross-learning off.", ""]
    for e in efforts:
        for case in ("street_fair_vague", "demo_fleet_quantified", "supply_constraint"):
            r = one(e, case)
            if r:
                L.append(f"- `{e}` on `{case}`: {r['verdict']}; in the expected days the median is x{r.get('window_ratio')} of unsteered, "
                         f"x{r.get('outside_ratio')} on the other days; biggest single-day move {_delta(r)}")
        r = one(e, "swapped_branch_control")
        if r:
            L.append(f"- `{e}` SWAPPED-BRANCH CONTROL (a Downtown note attached to Coastal): "
                     f"{'no statements, no bend (correct)' if not r.get('kept_statements') else 'FALSE BEND: wrote ' + str(r.get('kept_statements')) + ' statement(s); biggest move ' + _delta(r)}")
        r = one(e, "same_note_other_branch")
        if r:
            L.append(f"- `{e}` same unnamed note given to Coastal as its own: {r['verdict']}; x{r.get('window_ratio')} in the fair days "
                     f"(shows the bend follows the text, not the branch)")
    win = max(score, key=lambda k: score[k]) if score else None
    L += ["", "## Recommendation", "",
          f"- Nominated reasoning effort (most notes passed, then least total time): **`{win}`** "
          f"({score[win][0]} passed, {-score[win][1]} s in total)." if win else "- No runs.",
          "- This is ONE pass per note at the vendor's sampling temperature, so a single pass or fail is one sample. Before the "
          "control-room UI is unlocked, a stability pass of 3 to 5 repeats on the nominated effort is recommended, "
          "weighted toward the cases where a wrong answer is silent: the routine no-op note and the swapped-branch control "
          "(a statement there bends a curve nobody asked to bend), plus the street-fair note for curve consistency.", ""]
    return L


def write_markdown(out, path):
    L = [f"# Translator bench: {out['label']} as the Chronos-3 text-steering translator", "",
         f"Run {out['started']}. Model `{out.get('model') or 'qwen4-35b-a3b'}` on this machine through llama.cpp; Amazon's translator "
         "prompts and reply reader unchanged; no Bedrock, no cloud call. History ends 2026-06-12, so forecast day 1 is "
         "Saturday 2026-06-13. Both curves (unsteered and steered) are forecast with cross-learning off.", "",
         "Sampling is Alibaba's recommendation per mode (thinking: temperature 1.0, top_p 0.95, top_k 20, min_p 0; "
         "thinking off: temperature 0.7, top_p 0.80, top_k 20, presence_penalty 1.5). At these temperatures a single run is "
         "one sample, not a guarantee." + (f" Thinking was capped at {out['thinking_budget_tokens']} tokens per call." if out.get("thinking_budget_tokens") else ""),
         "", "## Summary", "", summary_table(out), "",
         "\"First pass valid\" = Amazon's reader accepted the first reply without an error. \"Fell back\" = the note ended with no "
         "usable statement, so Chronos-3 would forecast that branch unsteered. \"Seconds\" = wall-clock for the whole translation "
         "of that note, retries included.", ""]
    side = os.path.join(os.path.dirname(path), f"translator_bench_{out['label']}_findings.md")
    if os.path.exists(side):
        L = L[:4] + [open(side, encoding="utf-8").read().rstrip(), ""] + L[4:]
    L += stability(out)
    L += callouts(out)
    L += ["## Each case", ""]
    for r in out["runs"]:
        L += [f"### {r['case']} at effort `{r['effort']}`: {r['verdict']}", "", f"- What it tests: {r['what']}",
              f"- Branch: {r['branch']}", f"- Note: \"{r['note']}\"", f"- Expected: {json.dumps(r['expect'])}",
              f"- Attempts {r.get('attempts')}, retries {r.get('retries')}, {r.get('translate_s')} s, thinking tokens "
              f"{r.get('reasoning_tokens')}, output tokens {r.get('total_completion_tokens')}, sampling {json.dumps(r.get('sampling'))}",
              f"- Statements written {r.get('raw_statements')}, kept {r.get('kept_statements')}, dropped {r.get('dropped_statements')}; "
              f"fell back to unsteered: {r.get('fell_back_to_unsteered')}; reader errors: {r.get('errors') or 'none'}",
              f"- Unplaced events reported by the model: {r.get('unplaced_events') or 'none'}"]
        if r.get("statements"):
            L.append("- Translated statements (exactly as kept):")
            for s_ in r["statements"]:
                L.append(f"  - `{s_['type']}` on `{s_.get('variate')}`, steps {s_['episodes']}: {s_['sentence']}")
        if r.get("effect"):
            L += ["", "| Category | Unsteered median, 14 days | Steered median, 14 days | In the expected window | Outside it |", "|---|---|---|---|---|"]
            for tgt, e in r["effect"].items():
                L.append(f"| {tgt} | {' '.join(f'{v:g}' for v in e['baseline_p50'])} | {' '.join(f'{v:g}' for v in e['steered_p50'])} | "
                         f"x{e['window_ratio']} | x{e['outside_ratio']} |")
            L.append(f"\nBiggest single-day move: {_delta(r)}")
        L.append("")
    open(path, "w", encoding="utf-8", newline="\n").write("\n".join(L))
    return path


if __name__ == "__main__":
    main()
