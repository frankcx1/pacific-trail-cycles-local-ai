"""Builds the payloads the Chronos-3 service takes, straight from SQLite.

One item per branch; its three categories are forecast jointly (multivariate), with rain and temperature as
known-future covariates. A missing or quarantined day stays in the timeline as a gap (null), never a made-up number.
"""
import datetime as dt
import os
import sys

import pandas as pd

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import db

HORIZON = 14


def past_rows(con, until, branches=None):
    """Wide rows: item_id, timestamp, commuter_ebike, gravel_road, service_bay, rain_mm, temp_c (up to `until`)."""
    df = pd.read_sql_query("SELECT date, branch_id, category, units_sold, rain_mm, temp_c FROM daily_sales "
                           "WHERE date <= ? ORDER BY date", con, params=(until,))
    if branches:
        df = df[df.branch_id.isin(branches)]
    wide = df.pivot_table(index=["branch_id", "date"], columns="category", values="units_sold", dropna=False).reset_index()
    wx = df.groupby(["branch_id", "date"])[["rain_mm", "temp_c"]].first().reset_index()
    wide = wide.merge(wx, on=["branch_id", "date"]).rename(columns={"branch_id": "item_id", "date": "timestamp"})
    wide = wide.astype(object).where(pd.notna(wide), None)
    return wide.to_dict(orient="records")


def future_rows(con, after, horizon=HORIZON, branches=None):
    """The weather forecast for the `horizon` days after `after` (the simulator's forecast, stored per sim date)."""
    start = dt.date.fromisoformat(after) + dt.timedelta(days=1)
    days = [(start + dt.timedelta(days=i)).isoformat() for i in range(horizon)]
    out = []
    for bid in (branches or db.BRANCHES):
        for d in days:
            r = con.execute("SELECT rain_mm, temp_c FROM weather_forecast WHERE sim_date=? AND target_date=? AND branch_id=?",
                            (after, d, bid)).fetchone() or \
                con.execute("SELECT rain_mm, temp_c FROM weather_forecast WHERE sim_date='TRUTH' AND target_date=? AND branch_id=?",
                            (d, bid)).fetchone()
            out.append({"item_id": bid, "timestamp": d, "rain_mm": r["rain_mm"], "temp_c": r["temp_c"]})
    return out
