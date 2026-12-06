"""Do the recorded fixtures actually show the beats the replay demo and the video rely on?

A recording is a real run, and real runs vary: on 2026-12-05 one take of day 183 had a weak whiteboard translation
(gravel builds at 1, not 0) and was nearly used for a video whose voiceover says "snap straight to zero". This script
reads the recordings and checks each beat against the data, so a take is accepted or rejected on what it shows.

Usage: python tests/check_fixture_beats.py [fixtures_dir]     exit 0 = every beat holds; prints one line per beat
"""
import datetime as dt
import glob
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FX = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "fixtures")
out, ok_all = [], True


def beat(name, ok, detail):
    global ok_all
    ok_all = ok_all and bool(ok)
    out.append({"beat": name, "ok": bool(ok), "detail": detail})
    print(f"[{'ok' if ok else 'MISSING'}] {name}: {detail}")


def load(prefix):
    p = glob.glob(os.path.join(FX, prefix + "*.json"))
    return json.load(open(p[0], encoding="utf-8")) if p else None


def p50(series, mode):
    return {x["date"]: x["p50"] for x in (series.get(mode) or [])}


# ---- day 181, chaos
d = load("day181_")
r = d["state"]["last_run"]
an = [(a["branch_id"], a["category"], a["actual"], a["flag"]) for a in r["anomalies"]]
beat("181 washout flagged at Trailhead service bay", any(a[0] == "B02_TRAILHEAD" and a[1] == "service_bay" and a[3] == "OUT_OF_BAND_LOW" for a in an), an)
al = [(a["branch_id"], a["kind"], a.get("reported_value")) for a in r["alerts"]]
beat("181 Eastside typo quarantined (typed 42)", ("B03_SUBURBIA", "QUARANTINED_TYPO", 42) in [(a[0], a[1], int(a[2]) if a[2] is not None else None) for a in al], al)
beat("181 Harbor missing report", any(a[0] == "B04_COASTAL" and a[1] == "MISSING_REPORT" for a in al), al)

# ---- day 182, street fair
d = load("day182_")
r = d["state"]["last_run"]
s = d["series"]["B01_DOWNTOWN|commuter_ebike"]
base, steer = p50(s, "baseline"), p50(s, "steered")
fair = ["2026-06-16", "2026-06-17", "2026-06-18"]
drops = [(x[5:], base.get(x), steer.get(x)) for x in fair]
beat("182 Downtown e-bikes bend DOWN on Tue-Thu (by 3 or more each day)", bool(steer) and all(steer.get(x) is not None and base[x] - steer[x] >= 3 for x in fair), drops)
others = [(x[5:], base[x], steer.get(x)) for x in sorted(base) if x not in fair and steer and abs(base[x] - steer.get(x, base[x])) >= 4]
beat("182 the bend is confined to the fair days (no other day moves by 4 or more)", bool(steer) and not others, others)
sts = (r["statements"] or {}).get("B01_DOWNTOWN") or []
beat("182 Downtown statements cover exactly steps 1 to 3", bool(sts) and all(x.get("episodes") == [[1, 3]] for x in sts), [x.get("episodes") for x in sts])

# ---- day 183, whiteboard
d = load("day183_")
r = d["state"]["last_run"]
D = dt.date.fromisoformat(r["sim_date"])
monday = D + dt.timedelta(days=(7 - D.weekday()) % 7 or 7)
zero_days = [(D + dt.timedelta(days=i)).isoformat() for i in range(1, (monday - D).days)]
s = d["series"]["B02_TRAILHEAD|gravel_road"]
base, steer = p50(s, "baseline"), p50(s, "steered")
vals = [(x[5:], base.get(x), steer.get(x)) for x in zero_days]
beat(f"183 Trailhead gravel builds at 0 from tomorrow until Monday ({zero_days[0][5:]} to {zero_days[-1][5:]})",
     bool(steer) and all(steer.get(x) is not None and steer[x] <= 0.5 for x in zero_days), vals)
wb = next((m.get("whiteboard") or {} for m in r["feed"] if m["branch_id"] == "B02_TRAILHEAD"), {})
t = (wb.get("transcription") or "").lower()
beat("183 whiteboard photo read correctly", all(w in t for w in ("shimano", "5 days", "0 gravel", "monday")), t.replace("\n", " / ")[:120])

# ---- day 184, the payoff
d = load("day184_")
r = d["state"]["last_run"]
fa = [(a["branch_id"], a["category"], a["actual"], a["steered_p50"], a["numbers_only_p05"]) for a in r.get("false_alarms_prevented") or []]
beat("184 false alarm prevented at Downtown service bay", any(a[0] == "B01_DOWNTOWN" and a[1] == "service_bay" for a in fa), fa)
dt_an = [(a["category"], a["actual"], a["flag"]) for a in r["anomalies"] if a["branch_id"] == "B01_DOWNTOWN"]
beat("184 no alert at Downtown", not dt_an, dt_an)

# ---- every recorded day
for p in sorted(glob.glob(os.path.join(FX, "day*.json"))):
    d = json.load(open(p, encoding="utf-8"))
    r = (d.get("state") or {}).get("last_run")
    if not r:
        continue
    n = os.path.basename(p)[:-5]
    over = [k for k, v in r["staffing"].items() if v["over_capacity"]]
    staffed = any(a["branch_id"] in over and any(w in a["text"].lower() for w in ("mechanic", "staff", "capacity", "work order"))
                  for a in (r["brief"] or {}).get("actions", []))
    tel = sum(1 for e in d["events"] if e["type"] == "telemetry")
    beat(f"{n}: brief clean, staffing action if over capacity, telemetry and ledger recorded",
         bool(r["brief"]) and not r["count_problems"] and not r["unverified_numbers"] and (staffed or not over) and tel >= 10 and "ledger" in d,
         f"count problems {r['count_problems']}, unverified {r['unverified_numbers']}, over capacity {len(over)}, staffing action {staffed}, telemetry {tel}, ledger {'ledger' in d}")

# ---- the two custom days, if recorded
for p in sorted(glob.glob(os.path.join(FX, "day*_custom.json"))):
    d = json.load(open(p, encoding="utf-8"))
    r = d["state"]["last_run"]
    cn = r.get("custom_note") or {}
    m = next((x for x in r["feed"] if x["branch_id"] == cn.get("branch_id")), {})
    got = len((r["statements"] or {}).get(cn.get("branch_id")) or [])
    routine = "nothing to report" in (cn.get("text") or "").lower()
    if routine:
        beat(f"{os.path.basename(p)[:-5]}: routine note ignored (no event, 0 statements)", not (m.get("parsed") or {}).get("event_detected") and got == 0,
             f"event_detected {(m.get('parsed') or {}).get('event_detected')}, statements {got}")
    else:
        beat(f"{os.path.basename(p)[:-5]}: disruption note steers its shop", bool((m.get("parsed") or {}).get("event_detected")) and got > 0,
             f"event {(m.get('parsed') or {}).get('event_start_date')} to {(m.get('parsed') or {}).get('event_end_date')}, statements {got}")

json.dump({"fixtures": FX, "all_beats_hold": ok_all, "beats": out}, open(os.path.join(FX, "_beats_check.json"), "w", encoding="utf-8"), indent=1)
print("ALL BEATS HOLD" if ok_all else "NOT ALL BEATS HOLD")
sys.exit(0 if ok_all else 1)
