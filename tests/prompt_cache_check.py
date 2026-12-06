"""Does llama-server keep the translator's ~20,000-token prompt cached when short JSON calls run in between?

Sequence: translate, translate (warm), short parse call, translate again, short parse, short parse, translate again.
For each translator call it prints how many prompt tokens were read fresh vs served from cache, and the read time.
"""
import json, os, shutil, sys, time
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
sys.path.insert(0, os.path.join(ROOT, "backend"))
os.environ["PTC_DB"] = os.path.join(ROOT, "data", "cache_check.db")
shutil.copyfile(os.path.join(ROOT, "data", "pristine.db"), os.environ["PTC_DB"])
import httpx, db, frames, orchestrator, qwen_client, simulator
import datetime as dt
con = db.connect()
day = db.get_meta(con, "sim_date")
rows, fut = frames.past_rows(con, day), frames.future_rows(con, day)
http = httpx.Client(base_url="http://127.0.0.1:8082", timeout=900)
note = {"B03_SUBURBIA": {"about_this_series": orchestrator.about_series("B03_SUBURBIA"),
                         "manager_note": "Swept the showroom and reset the kids' helmet rack. Normal week ahead."}}
feed, _ = simulator.make_feed(con, dt.date.fromisoformat(day) + dt.timedelta(days=1), "normal")
out = []
def translate(label):
    r = http.post("/translate", json={"rows": rows, "future": fut, "notes": note, "reasoning_effort": "low"}).json()
    t = r["calls"][0]["timings"]
    rec = {"step": label, "kind": "translator", "prompt_tokens_read": t["prompt_n"], "prompt_tokens_from_cache": t.get("cache_n"),
           "prompt_read_ms": round(t["prompt_ms"]), "total_ms": r["ms"]}
    out.append(rec); print(rec, flush=True)
def parse(label, i):
    p, info = qwen_client.parse_feed(feed[i])
    t = info["timings"]
    rec = {"step": label, "kind": "short JSON parse", "prompt_tokens_read": t["prompt_n"], "prompt_tokens_from_cache": t.get("cache_n"),
           "prompt_read_ms": round(t["prompt_ms"]), "total_ms": info["ms"], "valid_json": p is not None}
    out.append(rec); print(rec, flush=True)
translate("1 translator (after the bench, same prompt)")
translate("2 translator again")
parse("3 short parse", 0)
translate("4 translator after ONE short call")
parse("5 short parse", 1); parse("6 short parse", 2); parse("7 short parse", 3)
translate("8 translator after THREE short calls")
json.dump(out, open(os.path.join(ROOT, "docs", "prompt_cache_check.json"), "w"), indent=1)
