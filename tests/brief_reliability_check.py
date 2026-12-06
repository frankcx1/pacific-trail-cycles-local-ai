"""How often does Qwen4 write a clean ops brief? Uses the six recorded day bundles in fixtures/, three briefs per
bundle per setting, and the Python checks in qwen_client (figures, counts, leaked names, empty headline, alerts the
data does not contain). No redraft here: this measures the first draft."""
import glob, json, os, statistics as st, sys, time
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
sys.path.insert(0, os.path.join(ROOT, "backend"))
import qwen_client as q
bundles = [(os.path.basename(f)[:-5], json.load(open(f, encoding="utf-8"))["state"]["last_run"]["bundle"]) for f in sorted(glob.glob(os.path.join(ROOT, "fixtures", "day18[1-6]*.json")))]
out = []
for effort in ("off",):
    q.EFFORT["brief"] = effort
    for name, b in bundles:
        b = dict(b)
        for i in range(3):
            brief, info = q.ops_brief(b)
            probs = q.brief_check(brief, b) if brief else ["no valid JSON"]
            unv = q.number_check(brief, b) if brief else []
            out.append({"effort": effort, "day": name, "ms": info["ms"], "problems": probs, "unverified_numbers": unv, "headline": (brief or {}).get("headline")})
            print(effort, name, i + 1, f"{info['ms'] / 1000:.1f}s", "clean" if not probs and not unv else f"{len(probs)} problem(s), unverified {unv}", "|", (probs or [""])[0][:110], flush=True)
json.dump(out, open(os.path.join(ROOT, "docs", "brief_reliability_check.json"), "w"), indent=1)
for effort in ("off",):
    rs = [r for r in out if r["effort"] == effort]
    print(effort, "clean first drafts:", sum(1 for r in rs if not r["problems"] and not r["unverified_numbers"]), "of", len(rs), "| median s", round(st.median(r["ms"] for r in rs) / 1000, 1), "| max s", round(max(r["ms"] for r in rs) / 1000, 1))
