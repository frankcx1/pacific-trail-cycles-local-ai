"""Which wording of the Downtown street-fair note does the pipeline handle steadily?

Why: the note is the set-up for the day-4 beat ("the fair played out as forecast"). With the original vague wording
Qwen4 chose the depth itself and it varied between runs (0.17 to 0.50 of the series range); verification run 13 failed
the day-4 check at 0.50. A first anchored wording ("cut foot traffic roughly 40 to 50% until Friday") failed worse in
run 15: the percentage was copied into Amazon's "fraction of the context range" unit and "until Friday" became a
fourth day.

Method: real pipeline, nothing mocked. Day 181 (chaos) is run once and the database is snapshotted. For each wording,
N times: restore the snapshot, run day 182 (steering) with ONLY the Downtown note text replaced, and record what the
parser dated, what Qwen4's translation said, and Chronos-3's steered forecast for the three fair days. Each forecast
is then compared with what the simulator will actually sell on those days (the fair halves Downtown sales; those
figures are fixed by the seed), using the pipeline's own alert rule (2 or more units outside the 5-95% band).

Caveat: on the real day 4 the alert is judged against the forecast made the day BEFORE (day 183), not day 182's.
This check uses day 182's forecast for all three days, so it ranks wordings; a full verification run confirms.

Usage: python tests/street_fair_wording_check.py [repeats=4]     -> docs/street_fair_wording_check.md + .json
"""
import datetime as dt
import json
import os
import re
import shutil
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, os.path.join(ROOT, "backend"))
DBP = os.path.join(ROOT, "data", "wording.db")
SNAP = os.path.join(ROOT, "data", "wording_snapshot.db")
os.environ["PTC_DB"] = DBP
shutil.copyfile(os.path.join(ROOT, "data", "pristine.db"), DBP)
import db             # noqa: E402
import orchestrator   # noqa: E402
import simulator      # noqa: E402

N = int(sys.argv[1]) if len(sys.argv) > 1 else 4
LEAD = "{wd} close at Downtown, numbers are in the POS export. Heads up for planning: "
WORDINGS = {
    "vague (original)":
        "Street fair closes our main parking lot next Tuesday through Thursday; expect foot traffic to drop sharply until Friday.",
    "percent, until Friday (run 15)":
        "Street fair closes our main parking lot next Tuesday through Thursday; past street fairs cut foot traffic roughly 40 to 50% until Friday.",
    "percent, three days":
        "Street fair closes our main parking lot next Tuesday through Thursday. Past street fairs cut our sales by roughly 40 to 50% on those three days. Back to normal on Friday.",
    "units a day":
        "Street fair closes our main parking lot next Tuesday through Thursday. On past street-fair days we sold about half our usual: roughly 6 or 7 commuter e-bikes and about 12 service work orders a day. Back to normal on Friday.",
    "half of usual, in words":
        "Street fair closes our main parking lot next Tuesday through Thursday. On past street-fair days we did about half our usual business. Back to normal on Friday.",
}
ONLY = os.environ.get("PTC_WORDING_ONLY")      # run just one wording (by its key), e.g. for more repeats
if ONLY:
    WORDINGS = {k: v for k, v in WORDINGS.items() if k == ONLY}
SUFFIX = os.environ.get("PTC_WORDING_SUFFIX", "")
FAIR = ["2026-06-16", "2026-06-17", "2026-06-18"]
MIN_GAP = orchestrator.MIN_GAP

con = db.connect()
t_all = time.perf_counter()
orchestrator.run_day(con, "chaos")
con.close()
shutil.copyfile(DBP, SNAP)
orig_feed = simulator.make_feed
trials, actuals = [], None

for name, text in WORDINGS.items():
    for k in range(N):
        shutil.copyfile(SNAP, DBP)
        con = db.connect()

        def patched(cn, day, preset, _text=text):
            feed, truth = orig_feed(cn, day, preset)
            for m in feed:
                if m["branch_id"] == "B01_DOWNTOWN":
                    m["note"] = LEAD.format(wd=simulator.WEEKDAY[day.weekday()]) + _text
            return feed, truth
        simulator.make_feed = patched
        try:
            r = orchestrator.run_day(con, "steering")
        finally:
            simulator.make_feed = orig_feed
        if actuals is None:      # what the simulator will sell at Downtown on the fair days (same for every wording)
            actuals = {}
            for d in FAIR:
                day = dt.date.fromisoformat(d)
                units, _ = simulator.true_units(con, day, dict(simulator.scheduled_multipliers(con, day)))
                actuals[d] = {c: units[("B01_DOWNTOWN", c)] for c in db.CATEGORIES}
        parsed = next((m.get("parsed") or {} for m in r["feed"] if m["branch_id"] == "B01_DOWNTOWN"), {})
        tn = [n for n in r["translation_notes"] if n["branch_id"] == "B01_DOWNTOWN"]
        sts = [s for n in tn for s in n["statements"]]
        fc = {}
        for row in con.execute("SELECT category, target_date, mode, p05, p50, p95 FROM forecasts WHERE run_id=? AND branch_id='B01_DOWNTOWN' "
                               "AND target_date IN (?,?,?)", (r["run_id"], *FAIR)):
            fc.setdefault(row["mode"], {}).setdefault(row["target_date"], {})[row["category"]] = [row["p05"], row["p50"], row["p95"]]
        steered = fc.get("STEERED") or {}
        flags = []
        for d in FAIR:
            for c in db.CATEGORIES:
                if d in steered and c in steered[d]:
                    p05, p50, p95 = steered[d][c]
                    a = actuals[d][c]
                    if a <= p05 - MIN_GAP or a >= p95 + MIN_GAP:
                        flags.append({"date": d, "category": c, "actual": a, "steered": [p05, p50, p95],
                                      "side": "above" if a > p50 else "below"})
        heights = {s.get("variate"): (re.search(r"height about ([\d.]+)", s.get("sentence") or "") or [None, None])[1] for s in sts}
        t = {"wording": name, "repeat": k + 1, "event_dates": [parsed.get("event_start_date"), parsed.get("event_end_date")],
             "event_detected": parsed.get("event_detected"), "statements": len(sts),
             "episodes": sorted({json.dumps(s.get("episodes")) for s in sts}), "types": sorted({s.get("type") for s in sts}),
             "heights": heights, "translate_ms": sum(n["ms"] for n in tn), "attempts": sum(n["attempts"] for n in tn),
             "steered": steered, "baseline": fc.get("BASELINE") or {}, "would_alert": flags,
             "three_days_only": bool(sts) and all(s.get("episodes") == [[1, 3]] for s in sts),
             "sentences": [s.get("sentence") for s in sts], "statements_full": sts,
             "direction_vs_baseline": {c: [round((steered.get(d, {}).get(c, [0, 0, 0])[1]) - ((fc.get("BASELINE") or {}).get(d, {}).get(c, [0, 0, 0])[1]), 1) for d in FAIR] for c in db.CATEGORIES}}
        t["clean"] = bool(sts) and not flags and t["three_days_only"]
        trials.append(t)
        print(f"{name} #{k + 1}: dates {t['event_dates']} episodes {t['episodes']} heights {heights} "
              f"alerts {[(f['date'][5:], f['category'], f['actual'], f['steered']) for f in flags]} clean={t['clean']} "
              f"change vs baseline {t['direction_vs_baseline']} first sentence: {(t['sentences'] or [''])[0][:60]}", flush=True)
        con.close()

out = {"when": time.strftime("%Y-%m-%dT%H:%M:%S"), "repeats": N, "wall_s": round(time.perf_counter() - t_all, 1),
       "actual_downtown_sales_on_fair_days": actuals, "wordings": WORDINGS, "trials": trials}
DOCS = os.path.join(ROOT, "docs")
json.dump(out, open(os.path.join(DOCS, f"street_fair_wording_check{SUFFIX}.json"), "w", encoding="utf-8"), indent=1)
L = ["# Street-fair note: which wording does the pipeline handle steadily?", "",
     f"Run {out['when']}, {N} repeats per wording, {out['wall_s']} s. Raw data: `docs/street_fair_wording_check.json`. "
     "Script: `tests/street_fair_wording_check.py` (method and caveat in its header).", "",
     "What the simulator sells at Downtown on the three fair days (fixed by the seed; the fair halves sales): "
     + "; ".join(f"{d[5:]}: {v['commuter_ebike']:g} e-bikes, {v['gravel_road']:g} gravel, {v['service_bay']:g} work orders" for d, v in actuals.items()) + ".", "",
     "A trial is **clean** when the translation covers exactly Tuesday to Thursday and none of the nine day-by-series "
     f"actuals would raise an alert against the steered forecast ({MIN_GAP} or more units outside the 5-95% band).", "",
     "| Wording | Clean | Exactly Tue-Thu | Depths given to e-bikes (share of range) | Steered e-bike median, Tue / Wed / Thu | Would alert |",
     "|---|---|---|---|---|---|"]
for name in WORDINGS:
    ts = [t for t in trials if t["wording"] == name]
    med = ["/".join(f"{t['steered'].get(d, {}).get('commuter_ebike', [None, None, None])[1]:g}" if t["steered"].get(d) else "-" for d in FAIR) for t in ts]
    al = [", ".join(f"{f['date'][5:]} {f['category']} {f['actual']:g} {f['side']} band {f['steered'][0]:g}-{f['steered'][2]:g}" for f in t["would_alert"]) or "none" for t in ts]
    L.append(f"| {name} | {sum(t['clean'] for t in ts)} of {len(ts)} | {sum(t['three_days_only'] for t in ts)} of {len(ts)} | "
             f"{', '.join(str(t['heights'].get('commuter_ebike')) for t in ts)} | {'; '.join(med)} | {' // '.join(al)} |")
L += ["", "## The wordings", ""] + [f"- **{k}**: \"{v}\"" for k, v in WORDINGS.items()]
open(os.path.join(DOCS, f"street_fair_wording_check{SUFFIX}.md"), "w", encoding="utf-8", newline="\n").write("\n".join(L) + "\n")
print("saved docs/street_fair_wording_check.md and .json")
