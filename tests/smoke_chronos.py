"""First real forecast from the seeded history: baseline quantiles, sum/max aggregation, and a 1-step backtest."""
import json, os, sys, time
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "backend"))
import httpx
import db, frames

con = db.connect()
day = db.get_meta(con, "sim_date")
rows, fut = frames.past_rows(con, day), frames.future_rows(con, day)
print("history through", day, "| rows", len(rows), "| future rows", len(fut), "| sample", rows[-1])
c = httpx.Client(base_url="http://127.0.0.1:8082", timeout=300)
for label, body in (("cold", {}), ("warm", {})):
    t = time.perf_counter()
    r = c.post("/forecast", json={"rows": rows, "future": fut}).json()
    print(f"forecast {label}: service {r['ms']} ms, round trip {round((time.perf_counter()-t)*1000)} ms, rows {len(r['rows'])}, vram {r['vram']}")
print("columns:", list(r["rows"][0].keys()))
for x in r["rows"]:
    if x["item_id"] == "B01_DOWNTOWN" and x["target_name"] == "commuter_ebike":
        print("  ", x["timestamp"], {k: round(v, 1) for k, v in x.items() if k[0] == "0" or k == "predictions"})
a = c.post("/aggregate", json={"rows": rows, "future": fut, "aggregation": "sum", "window": 14}).json()
print("sum 14d:", a["ms"], "ms")
for x in a["rows"]:
    if x["target_name"] == "gravel_road":
        print("  ", x["item_id"], {k: round(v, 1) for k, v in x.items() if k[0] == "0"})
m = c.post("/aggregate", json={"rows": rows, "future": fut, "aggregation": "max", "window": 7}).json()
print("max 7d:", m["ms"], "ms")
for x in m["rows"]:
    if x["target_name"] == "service_bay":
        print("  ", x["item_id"], {k: round(v, 1) for k, v in x.items() if k[0] == "0"}, "capacity", db.BRANCHES[x["item_id"]]["mechanic_capacity"])
print(json.dumps(c.get("/health").json()["vram"]))
