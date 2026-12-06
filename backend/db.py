"""SQLite schema and the exact (deterministic) history math for the Pacific Trail Cycles showcase.

Rule of the project: every backward-looking number comes from here (SQL + pandas), never from an LLM.
"""
import json
import os
import sqlite3

import pandas as pd

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DB_PATH = os.environ.get("PTC_DB", os.path.join(ROOT, "data", "pacific_trail.db"))

CATEGORIES = ["commuter_ebike", "gravel_road", "service_bay"]
CATEGORY_LABEL = {"commuter_ebike": "Commuter E-Bikes", "gravel_road": "Gravel & Road", "service_bay": "Service Bay"}
BRANCHES = {
    "B01_DOWNTOWN": {"name": "Downtown Flagship", "region": "city", "mechanic_capacity": 26,
                     "target_safety_stock": {"commuter_ebike": 40, "gravel_road": 6}},
    "B02_TRAILHEAD": {"name": "Trailhead Outpost", "region": "foothills", "mechanic_capacity": 18,
                      "target_safety_stock": {"commuter_ebike": 12, "gravel_road": 14}},
    "B03_SUBURBIA": {"name": "Eastside Family", "region": "suburb", "mechanic_capacity": 20,
                     "target_safety_stock": {"commuter_ebike": 22, "gravel_road": 5}},
    "B04_COASTAL": {"name": "Harbor & Path", "region": "coast", "mechanic_capacity": 16,
                    "target_safety_stock": {"commuter_ebike": 30, "gravel_road": 4}},
}

SCHEMA = """
CREATE TABLE IF NOT EXISTS branches (
  branch_id TEXT PRIMARY KEY, name TEXT, region TEXT, mechanic_capacity INTEGER, target_safety_stock_json TEXT);
CREATE TABLE IF NOT EXISTS daily_sales (
  date TEXT, branch_id TEXT, category TEXT, units_sold REAL, revenue REAL, rain_mm REAL, temp_c REAL,
  status TEXT DEFAULT 'VALID', PRIMARY KEY (date, branch_id, category));
CREATE TABLE IF NOT EXISTS stock_on_hand (
  branch_id TEXT, category TEXT, units INTEGER, PRIMARY KEY (branch_id, category));
CREATE TABLE IF NOT EXISTS weather_forecast (
  sim_date TEXT, target_date TEXT, branch_id TEXT, rain_mm REAL, temp_c REAL,
  PRIMARY KEY (sim_date, target_date, branch_id));
CREATE TABLE IF NOT EXISTS raw_feed_events (
  event_id INTEGER PRIMARY KEY AUTOINCREMENT, received_at TEXT, sim_date TEXT, branch_id TEXT,
  raw_payload_json TEXT, raw_note_text TEXT, image_path TEXT, validation_status TEXT, qwen_extracted_json TEXT,
  detail TEXT);
CREATE TABLE IF NOT EXISTS steering_logs (
  run_id TEXT, sim_date TEXT, branch_id TEXT, category TEXT, raw_note TEXT, qwen4_translated_text TEXT,
  statements_json TEXT, translation_ms REAL, chronos_ms REAL, baseline_p50_sum REAL, steered_p50_sum REAL,
  delta_pct REAL);
CREATE TABLE IF NOT EXISTS forecasts (
  run_id TEXT, sim_date TEXT, target_date TEXT, branch_id TEXT, category TEXT, mode TEXT,
  p05 REAL, p10 REAL, p50 REAL, p90 REAL, p95 REAL);
CREATE TABLE IF NOT EXISTS aggregates (
  run_id TEXT, sim_date TEXT, branch_id TEXT, category TEXT, mode TEXT, kind TEXT, horizon_days INTEGER,
  p10 REAL, p50 REAL, p90 REAL);
CREATE TABLE IF NOT EXISTS anomalies (
  run_id TEXT, sim_date TEXT, branch_id TEXT, category TEXT, actual REAL, p05 REAL, p50 REAL, p95 REAL, flag TEXT);
CREATE TABLE IF NOT EXISTS ops_briefs (
  run_id TEXT, sim_date TEXT, headline TEXT, actions_json TEXT, anomalies_json TEXT, markdown_body TEXT,
  generation_ms REAL);
CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT);
"""


def connect(path=None):
    con = sqlite3.connect(path or DB_PATH, timeout=30, check_same_thread=False)
    con.row_factory = sqlite3.Row
    return con


def init(con):
    con.executescript(SCHEMA)
    for bid, b in BRANCHES.items():
        con.execute("INSERT OR REPLACE INTO branches VALUES (?,?,?,?,?)",
                    (bid, b["name"], b["region"], b["mechanic_capacity"], json.dumps(b["target_safety_stock"])))
    con.commit()


def get_meta(con, key, default=None):
    r = con.execute("SELECT value FROM meta WHERE key=?", (key,)).fetchone()
    return r["value"] if r else default


def set_meta(con, key, value):
    con.execute("INSERT OR REPLACE INTO meta VALUES (?,?)", (key, str(value)))
    con.commit()


def history(con, until=None):
    """All VALID/CORRECTED sales up to and including `until` (ISO date) as a DataFrame."""
    q = "SELECT * FROM daily_sales"
    df = pd.read_sql_query(q + (" WHERE date <= ?" if until else "") + " ORDER BY date", con,
                           params=(until,) if until else None, parse_dates=["date"])
    return df


def trailing_median(con, branch_id, category, before, weeks=8):
    """Median units on the same weekday over the previous `weeks` weeks (gaps ignored). The typo guardrail compares
    against this rather than an all-days median, because a bike shop's Saturday is nothing like its Tuesday."""
    import datetime as _dt
    d0 = _dt.date.fromisoformat(before)
    days = [(d0 - _dt.timedelta(days=7 * i)).isoformat() for i in range(1, weeks + 1)]
    rows = con.execute(
        f"SELECT units_sold FROM daily_sales WHERE branch_id=? AND category=? AND units_sold IS NOT NULL "
        f"AND date IN ({','.join('?' * len(days))})", (branch_id, category, *days)).fetchall()
    vals = sorted(r["units_sold"] for r in rows)
    if not vals:
        return None
    n = len(vals)
    return vals[n // 2] if n % 2 else (vals[n // 2 - 1] + vals[n // 2]) / 2


def trailing_max(con, branch_id, category, before, days=60):
    r = con.execute("SELECT MAX(units_sold) m FROM (SELECT units_sold FROM daily_sales WHERE branch_id=? AND category=? "
                    "AND date<? AND units_sold IS NOT NULL ORDER BY date DESC LIMIT ?)", (branch_id, category, before, days)).fetchone()
    return r["m"]


def kpis(con, sim_date):
    """Exact backward-looking KPIs per branch/category for the day `sim_date` (must already be in daily_sales)."""
    df = history(con, sim_date)
    out = []
    d = pd.Timestamp(sim_date)
    for (bid, cat), g in df.groupby(["branch_id", "category"]):
        g = g.set_index("date").sort_index()
        units = g["units_sold"]
        today = float(units.get(d)) if d in units.index and pd.notna(units.get(d)) else None
        last7 = units[(units.index > d - pd.Timedelta(days=7)) & (units.index <= d)]
        prev7 = units[(units.index > d - pd.Timedelta(days=14)) & (units.index <= d - pd.Timedelta(days=7))]
        mtd = units[(units.index >= d.replace(day=1)) & (units.index <= d)]
        wow = None
        if len(prev7) and prev7.sum() > 0:
            wow = round((last7.sum() - prev7.sum()) / prev7.sum() * 100, 1)
        out.append({"branch_id": bid, "category": cat, "today_units": today,
                    "last7_units": float(last7.sum()), "last7_avg": round(float(last7.mean()), 2) if len(last7) else None,
                    "wow_pct": wow, "mtd_units": float(mtd.sum()),
                    "today_revenue": float(g["revenue"].get(d)) if d in g.index and pd.notna(g["revenue"].get(d)) else None})
    return out


def stock(con):
    return {(r["branch_id"], r["category"]): r["units"] for r in con.execute("SELECT * FROM stock_on_hand")}
