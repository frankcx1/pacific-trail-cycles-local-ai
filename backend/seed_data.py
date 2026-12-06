"""Seeds 180 days of synthetic but realistic history for Pacific Trail Cycles (4 branches x 3 categories).

Everything here is invented data; the models that later read and forecast it are real. The generator is
deterministic (fixed seed) so the demo is repeatable.

Day 180 (last day of history) is Friday 2026-06-12; "today" in the demo, day 181, is Saturday 2026-06-13.
"""
import datetime as dt
import math
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import db

SEED = 20261205
HISTORY_DAYS = 180
LAST_HISTORY_DAY = dt.date(2026, 6, 12)
START = LAST_HISTORY_DAY - dt.timedelta(days=HISTORY_DAYS - 1)
PRICE = {"commuter_ebike": 2350.0, "gravel_road": 3900.0, "service_bay": 95.0}

# Monday..Sunday multipliers
DOW = {
    ("B01_DOWNTOWN", "commuter_ebike"): [1.05, 1.05, 1.10, 1.10, 1.20, 1.55, 0.75],
    ("B01_DOWNTOWN", "gravel_road"):    [0.6, 0.6, 0.7, 0.8, 1.1, 1.9, 1.3],
    ("B01_DOWNTOWN", "service_bay"):    [1.25, 1.15, 1.05, 1.0, 1.0, 0.9, 0.5],
    ("B02_TRAILHEAD", "commuter_ebike"): [0.6, 0.6, 0.7, 0.8, 1.2, 1.7, 1.5],
    ("B02_TRAILHEAD", "gravel_road"):   [0.4, 0.4, 0.5, 0.7, 1.4, 2.2, 1.8],
    ("B02_TRAILHEAD", "service_bay"):   [0.9, 0.7, 0.7, 0.9, 1.3, 1.5, 1.3],
    ("B03_SUBURBIA", "commuter_ebike"): [0.7, 0.7, 0.8, 0.8, 1.0, 1.7, 1.5],
    ("B03_SUBURBIA", "gravel_road"):    [0.5, 0.5, 0.6, 0.7, 1.0, 1.8, 1.6],
    ("B03_SUBURBIA", "service_bay"):    [1.2, 1.15, 1.1, 1.05, 1.0, 0.9, 0.5],
    ("B04_COASTAL", "commuter_ebike"):  [0.6, 0.6, 0.7, 0.8, 1.1, 1.9, 1.7],
    ("B04_COASTAL", "gravel_road"):     [0.5, 0.5, 0.5, 0.7, 1.0, 1.7, 1.6],
    ("B04_COASTAL", "service_bay"):     [0.9, 0.8, 0.8, 0.9, 1.1, 1.4, 1.2],
}
BASE = {  # mean units per day in mid-season
    ("B01_DOWNTOWN", "commuter_ebike"): 11.0, ("B01_DOWNTOWN", "gravel_road"): 0.9, ("B01_DOWNTOWN", "service_bay"): 19.0,
    ("B02_TRAILHEAD", "commuter_ebike"): 3.5, ("B02_TRAILHEAD", "gravel_road"): 2.2, ("B02_TRAILHEAD", "service_bay"): 11.0,
    ("B03_SUBURBIA", "commuter_ebike"): 6.0, ("B03_SUBURBIA", "gravel_road"): 0.7, ("B03_SUBURBIA", "service_bay"): 10.5,
    ("B04_COASTAL", "commuter_ebike"): 8.0, ("B04_COASTAL", "gravel_road"): 0.6, ("B04_COASTAL", "service_bay"): 7.5,
}
REGION_TEMP = {"city": 0.0, "foothills": -2.0, "suburb": 0.5, "coast": -1.0}
# group rides / demo weekends at Trailhead (Saturdays): gravel spikes the model has to live with
TRAILHEAD_EVENTS = [dt.date(2026, 3, 7), dt.date(2026, 4, 11), dt.date(2026, 5, 16)]


def season(day):
    """Spring ramp: ~0.6 in mid December up to ~1.15 by June."""
    t = (day - START).days / (HISTORY_DAYS - 1)
    return 0.6 + 0.55 * (1 / (1 + math.exp(-7 * (t - 0.45))))


def weather(rng, days):
    """One shared regional weather story (rain fronts, warming spring) with small branch offsets added later."""
    out, wet = [], False
    for i in range(days):
        day = START + dt.timedelta(days=i)
        doy = day.timetuple().tm_yday
        temp = 12.5 - 7.5 * math.cos(2 * math.pi * (doy - 20) / 365) + rng.normal(0, 2.0)
        p_wet = 0.62 if wet else (0.30 if day.month in (12, 1, 2, 3) else 0.18)
        wet = rng.random() < p_wet
        rain = float(rng.gamma(1.6, 4.5)) if wet else 0.0
        out.append((day, round(rain, 1), round(temp, 1)))
    return out


def expected_units(bid, cat, day, rain, temp):
    mu = BASE[(bid, cat)] * DOW[(bid, cat)][day.weekday()] * season(day)
    region = db.BRANCHES[bid]["region"]
    if cat == "commuter_ebike":
        mu *= math.exp(-0.035 * rain)                        # rain keeps commuters out of the shop
        if region == "coast":
            mu *= 1 + 0.035 * (temp - 14)                    # warm days drive coastal e-bike demand
    elif cat == "gravel_road":
        mu *= math.exp(-0.02 * rain)
        if bid == "B02_TRAILHEAD" and any(0 <= (day - e).days <= 1 for e in TRAILHEAD_EVENTS):
            mu *= 1.55       # demo weekends lift Trailhead gravel sales by about 55%
    else:  # service bay: rain brings repairs in a day later; modelled simply as a small lift on wet days
        mu *= 1 + 0.008 * rain
    return max(mu, 0.02)


def main():
    rng = np.random.default_rng(SEED)
    os.makedirs(os.path.dirname(db.DB_PATH), exist_ok=True)
    if os.path.exists(db.DB_PATH):
        os.remove(db.DB_PATH)
    con = db.connect()
    db.init(con)
    wx = weather(rng, HISTORY_DAYS + 30)        # 30 extra days = the "true" future the simulator draws from
    rows = []
    for i in range(HISTORY_DAYS):
        day, rain0, temp0 = wx[i]
        for bid, b in db.BRANCHES.items():
            rain = round(max(rain0 + rng.normal(0, 0.6), 0.0) if rain0 > 0 else 0.0, 1)
            temp = round(temp0 + REGION_TEMP[b["region"]] + rng.normal(0, 0.5), 1)
            for cat in db.CATEGORIES:
                mu = expected_units(bid, cat, day, rain, temp)
                if cat == "service_bay":
                    units = int(min(rng.poisson(mu), b["mechanic_capacity"]))   # capacity-constrained
                else:
                    units = int(rng.poisson(mu))
                revenue = round(units * PRICE[cat] * float(rng.normal(1.0, 0.04)), 2) if units else 0.0
                rows.append((day.isoformat(), bid, cat, units, revenue, rain, temp, "VALID"))
    con.executemany("INSERT INTO daily_sales VALUES (?,?,?,?,?,?,?,?)", rows)
    # the future weather "truth" (days 181..210), stored so forecasts and simulated actuals agree
    for i in range(HISTORY_DAYS, HISTORY_DAYS + 30):
        day, rain0, temp0 = wx[i]
        for bid, b in db.BRANCHES.items():
            con.execute("INSERT OR REPLACE INTO weather_forecast VALUES (?,?,?,?,?)",
                        ("TRUTH", day.isoformat(), bid, rain0, round(temp0 + REGION_TEMP[b["region"]], 1)))
    stock = {("B01_DOWNTOWN", "commuter_ebike"): 260, ("B01_DOWNTOWN", "gravel_road"): 30,
             ("B02_TRAILHEAD", "commuter_ebike"): 70, ("B02_TRAILHEAD", "gravel_road"): 38,
             ("B03_SUBURBIA", "commuter_ebike"): 85, ("B03_SUBURBIA", "gravel_road"): 28,
             ("B04_COASTAL", "commuter_ebike"): 150, ("B04_COASTAL", "gravel_road"): 12}
    con.executemany("INSERT OR REPLACE INTO stock_on_hand VALUES (?,?,?)", [(b, c, u) for (b, c), u in stock.items()])
    db.set_meta(con, "sim_date", LAST_HISTORY_DAY.isoformat())
    db.set_meta(con, "day_number", HISTORY_DAYS)
    db.set_meta(con, "seed", SEED)
    con.commit()
    n = con.execute("SELECT COUNT(*) c, MIN(date) a, MAX(date) b FROM daily_sales").fetchone()
    print(f"seeded {n['c']} rows, {n['a']} .. {n['b']} -> {db.DB_PATH}")
    for r in con.execute("SELECT branch_id, category, ROUND(AVG(units_sold),2) m, MAX(units_sold) mx, "
                         "SUM(units_sold=0) z FROM daily_sales GROUP BY 1,2"):
        print(f"  {r['branch_id']:14s} {r['category']:15s} mean {r['m']:6.2f}  max {int(r['mx']):3d}  zero-days {r['z']}")


if __name__ == "__main__":
    main()
