"""Does the Python direction check do its job? Real pipeline, with the translator's answer tampered on purpose.

The fault it guards against (seen in 2 of 17 real runs on 2026-12-05): Qwen4 translates the street-fair note, which
the parser correctly reads as "down", into "a temporary POSITIVE level shift", and the forecast bends up.

Three cases, each a real day-182 run after a real day 181 (Qwen4 and Chronos-3 both live):
  A  the FIRST Downtown translation is flipped to "positive" before the orchestrator sees it; the second is left alone
     -> expect one direction retry, and the accepted Downtown statements all "negative"
  B  EVERY Downtown translation is flipped
     -> expect the note rejected, no Downtown statements, Downtown not steered, and the reason recorded
  C  nothing is tampered with (control)
     -> expect no contradiction to reach Chronos-3, whatever Qwen4 answers
Plus a table test of the direction reader on every sentence form recorded so far.

Usage: python tests/direction_guard_check.py     -> docs/direction_guard_check.md + .json
"""
import copy
import glob
import json
import os
import re
import shutil
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, os.path.join(ROOT, "backend"))
DBP = os.path.join(ROOT, "data", "direction_guard.db")
SNAP = os.path.join(ROOT, "data", "direction_guard_snapshot.db")
os.environ["PTC_DB"] = DBP
shutil.copyfile(os.path.join(ROOT, "data", "pristine.db"), DBP)
import db               # noqa: E402
import direction_guard  # noqa: E402
import orchestrator     # noqa: E402

results, t_all = {"cases": {}}, time.perf_counter()

# ---------------------------------------------------------------- table test on recorded sentence forms
forms = {}


def walk(o):
    if isinstance(o, dict):
        if isinstance(o.get("sentence"), str):
            forms.setdefault(re.sub(r"\d+(\.\d+)?%?", "N", o["sentence"]), o)
        for v in o.values():
            walk(v)
    elif isinstance(o, list):
        for v in o:
            walk(v)


for p in glob.glob(os.path.join(ROOT, "docs", "*.json")) + glob.glob(os.path.join(ROOT, "fixtures", "*.json")):
    try:
        walk(json.load(open(p, encoding="utf-8")))
    except Exception:
        pass
table = [{"form": f, "read_as": direction_guard.statement_direction(st)} for f, st in sorted(forms.items())]
wrong = [t for t in table if (("negative" in t["form"]) and t["read_as"] != "down") or (("positive" in t["form"]) and t["read_as"] != "up")
         or (("negative" not in t["form"] and "positive" not in t["form"]) and t["read_as"] is not None)]
results["sentence_forms"] = {"count": len(table), "misread": wrong, "forms": table}
print(f"sentence forms: {len(table)}, misread: {len(wrong)}", flush=True)

# ---------------------------------------------------------------- real runs with a tampered translator
con = db.connect()
orchestrator.run_day(con, "chaos")
con.close()
shutil.copyfile(DBP, SNAP)
real_post = orchestrator._post


def flip(resp):
    r = copy.deepcopy(resp)
    for item in (r.get("texts") or {}).get("items", {}).values():
        for st in item.get("statements", []):
            st["sentence"] = st["sentence"].replace("negative", "positive")
    return r


def case(name, flip_calls):
    """flip_calls: which Downtown translate calls to flip (set of 1-based indexes, or 'all')."""
    shutil.copyfile(SNAP, DBP)
    cn = db.connect()
    seen = {"n": 0, "flipped": 0}

    def post(path, body):
        resp = real_post(path, body)
        if path == "/translate" and "B01_DOWNTOWN" in (body.get("notes") or {}):
            seen["n"] += 1
            if flip_calls == "all" or seen["n"] in flip_calls:
                seen["flipped"] += 1
                return flip(resp)
        return resp
    orchestrator._post = post
    try:
        r = orchestrator.run_day(cn, "steering")
    finally:
        orchestrator._post = real_post
    tr = r["stages"]["translate"]
    notes = [n for n in r["translation_notes"] if n["branch_id"] == "B01_DOWNTOWN"]
    stmts = [s for n in notes for s in n["statements"]]
    steer = {s["category"]: s["delta_pct"] for s in r["steering"] if s["branch_id"] == "B01_DOWNTOWN"}
    out = {"downtown_translate_calls": seen["n"], "of_which_flipped_by_this_test": seen["flipped"],
           "direction_retries": tr.get("direction_retries"), "direction_rejections": tr.get("direction_rejections"),
           "note_direction": [n.get("note_direction") for n in notes], "direction_check": [n.get("direction_check") for n in notes],
           "accepted_downtown_statements": len(stmts), "accepted_direction": direction_guard.translated_direction(stmts),
           "errors_recorded": [e for n in notes for e in n["errors"]], "downtown_14day_change_pct": steer,
           "downtown_steered": "B01_DOWNTOWN" in (r["statements"] or {}), "llm_calls": tr.get("llm_calls"), "notes": tr.get("notes"),
           "brief_clean": not r["count_problems"] and not r["unverified_numbers"], "total_s": round(r["total_ms"] / 1000, 1)}
    cn.close()
    results["cases"][name] = out
    print(name, json.dumps(out), flush=True)
    return out


a = case("A first translation flipped", {1})
b = case("B every translation flipped", "all")
c = case("C control, nothing flipped", set())

verdict = {
    "table": not wrong,
    # the second answer in case A is Qwen4's own: it is normally right, but if it flips by itself the check must reject it
    "A": a["direction_retries"] == 1 and ((a["accepted_direction"] == "down" and a["accepted_downtown_statements"] > 0)
                                           or (a["direction_rejections"] == 1 and a["accepted_downtown_statements"] == 0)),
    "B": b["direction_rejections"] == 1 and b["accepted_downtown_statements"] == 0 and not b["downtown_steered"] and bool(b["errors_recorded"]),
    "C": c["accepted_direction"] in ("down", None),
}
results.update(verdict=verdict, passed=all(verdict.values()), when=time.strftime("%Y-%m-%dT%H:%M:%S"), wall_s=round(time.perf_counter() - t_all, 1))
DOCS = os.path.join(ROOT, "docs")
json.dump(results, open(os.path.join(DOCS, "direction_guard_check.json"), "w", encoding="utf-8"), indent=1)
L = ["# Direction check: does Python catch a translation that points the wrong way?", "",
     f"Run {results['when']}, {results['wall_s']} s, real Qwen4 and Chronos-3. Raw data: `docs/direction_guard_check.json`. "
     "Script: `tests/direction_guard_check.py`. Code: `backend/direction_guard.py`, used in `backend/orchestrator.py` (translate stage).", "",
     f"**Result: {'all four parts pass' if results['passed'] else 'NOT all parts pass: ' + str(verdict)}.**", "",
     "| Case | What the test did | What the pipeline did | Pass |", "|---|---|---|---|",
     f"| Sentence reader | read the direction of all {len(table)} sentence forms recorded so far | misread {len(wrong)} | {'yes' if verdict['table'] else 'NO'} |",
     f"| A | flipped the first Downtown translation to \"positive\" | direction retries {a['direction_retries']}; accepted {a['accepted_downtown_statements']} statements, direction {a['accepted_direction']}; "
     f"Downtown 14-day change {a['downtown_14day_change_pct']} | {'yes' if verdict['A'] else 'NO'} |",
     f"| B | flipped every Downtown translation | rejected {b['direction_rejections']} note; accepted {b['accepted_downtown_statements']} statements; Downtown steered: {b['downtown_steered']}; "
     f"recorded: {b['errors_recorded']} | {'yes' if verdict['B'] else 'NO'} |",
     f"| C | nothing (control) | direction retries {c['direction_retries']}, rejections {c['direction_rejections']}; accepted direction {c['accepted_direction']}; "
     f"Downtown 14-day change {c['downtown_14day_change_pct']} | {'yes' if verdict['C'] else 'NO'} |", "",
     "The rule: for a manager note whose parsed direction is up or down, a translation whose directional statements all point "
     "the other way is rejected and Qwen4 is asked once more; if the second answer contradicts too, that note steers nothing "
     "that day and the reason is recorded with the note. Mixed-direction translations are accepted. Whiteboard notes are not "
     "checked (the photo step's direction is not used as a gate).", "",
     "What it does not do: it checks direction only. A translation that points the right way but is too deep, too shallow, or "
     "leaves a series out still gets through (seen today: the service bay left out, or understated, in 2 of 10 runs)."]
open(os.path.join(DOCS, "direction_guard_check.md"), "w", encoding="utf-8", newline="\n").write("\n".join(L) + "\n")
print("PASSED" if results["passed"] else "FAILED", verdict)
