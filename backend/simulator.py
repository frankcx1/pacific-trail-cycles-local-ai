"""Simulated daily branch feeds for Pacific Trail Cycles, with one-click storytelling presets.

The feeds are synthetic on purpose (this is a showcase), but they arrive the way real ones do: some branches
post a POS JSON plus a manager note, one types the closeout into a free-text message, and things go wrong.
What the models then do with them is real.

Presets (apply to the day being stepped into):
  normal     clean day at all four shops
  chaos      B03 fat-fingers 42 e-bikes for 4, B04 has no numbers yet, B02 really drops ~half after a washout
  steering   B01 warns of a street fair closing its parking lot Tue-Thu; B02 announces a 2-day gravel demo weekend
  promo      B01 announces a weekend commuter e-bike promo and says the last two lifted sales about 40%
  whiteboard B02's supplier note arrives as a photo of the shop whiteboard (brake shipment delayed)
"""
import datetime as dt
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import db
import seed_data

PRESETS = ["normal", "chaos", "steering", "promo", "whiteboard"]
WEEKDAY = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
ASSETS = os.path.join(db.ROOT, "sample_assets")


def _rng(day, salt=0):
    return np.random.default_rng(seed_data.SEED + day.toordinal() * 7 + salt)


def truth_weather(con, day, bid):
    r = con.execute("SELECT rain_mm, temp_c FROM weather_forecast WHERE sim_date='TRUTH' AND target_date=? AND branch_id=?",
                    (day.isoformat(), bid)).fetchone()
    return (r["rain_mm"], r["temp_c"]) if r else (0.0, 16.0)


EFFECTS_SCHEMA = """CREATE TABLE IF NOT EXISTS sim_effects (
  branch_id TEXT, category TEXT, start_date TEXT, end_date TEXT, multiplier REAL, label TEXT, created TEXT);"""


def _ahead(day, weekday):
    """Days from `day` to the next given weekday (Mon=0), never zero."""
    return (weekday - day.weekday()) % 7 or 7


def schedule_effects(con, day, preset):
    """What a preset's announcement will REALLY do to sales on the days it names, so that an event the managers
    announced actually happens in the simulated world when those days arrive."""
    con.executescript(EFFECTS_SCHEMA)
    rows = []
    if preset == "steering":
        tue = day + dt.timedelta(days=_ahead(day, 1))
        rows += [("B01_DOWNTOWN", "*", tue, tue + dt.timedelta(days=2), 0.50, "street fair closes the parking lot")]
        sat = day + dt.timedelta(days=_ahead(day, 5))
        rows += [("B02_TRAILHEAD", "gravel_road", sat, sat + dt.timedelta(days=1), 1.55, "gravel demo fleet weekend")]
    elif preset == "promo":
        sat = day + dt.timedelta(days=_ahead(day, 5))
        rows += [("B01_DOWNTOWN", "commuter_ebike", sat, sat + dt.timedelta(days=1), 1.40, "spring commuter promo")]
    elif preset == "whiteboard":
        mon = day + dt.timedelta(days=_ahead(day, 0))
        rows += [("B02_TRAILHEAD", "gravel_road", day + dt.timedelta(days=1), mon - dt.timedelta(days=1), 0.0, "no gravel builds: brake shipment delayed")]
    for b, c, a, z, m, label in rows:
        if z >= a:
            con.execute("INSERT INTO sim_effects VALUES (?,?,?,?,?,?,?)", (b, c, a.isoformat(), z.isoformat(), m, label, day.isoformat()))
    con.commit()


def scheduled_multipliers(con, day):
    con.executescript(EFFECTS_SCHEMA)
    out = {}
    for r in con.execute("SELECT * FROM sim_effects WHERE start_date <= ? AND end_date >= ?", (day.isoformat(), day.isoformat())):
        for cat in (db.CATEGORIES if r["category"] == "*" else [r["category"]]):
            out[(r["branch_id"], cat)] = out.get((r["branch_id"], cat), 1.0) * r["multiplier"]
    return out


def true_units(con, day, effects=None):
    """What each shop really sold on `day`: the same demand model that made the history, plus any real-world
    effect in force that day (e.g. a washout). Returns {(branch, category): units}, and the weather used."""
    rng = _rng(day, salt=11)
    out, wx = {}, {}
    for bid, b in db.BRANCHES.items():
        rain, temp = truth_weather(con, day, bid)
        wx[bid] = (rain, temp)
        for cat in db.CATEGORIES:
            mu = seed_data.expected_units(bid, cat, day, rain, temp) * (effects or {}).get((bid, cat), 1.0)
            units = int(rng.poisson(mu))
            if cat == "service_bay":
                units = min(units, b["mechanic_capacity"])
            out[(bid, cat)] = units
    return out, wx


def publish_weather_forecast(con, sim_day, horizon=14):
    """The 14-day weather forecast as known on `sim_day`: the truth blurred a little more for days further out."""
    rng = _rng(sim_day, salt=3)
    for i in range(1, horizon + 1):
        d = sim_day + dt.timedelta(days=i)
        for bid in db.BRANCHES:
            rain, temp = truth_weather(con, d, bid)
            rain_f = max(rain + rng.normal(0, 0.15 * i), 0.0) if rain > 0 else (0.0 if rng.random() > 0.04 * i else 1.5)
            con.execute("INSERT OR REPLACE INTO weather_forecast VALUES (?,?,?,?,?)",
                        (sim_day.isoformat(), d.isoformat(), bid, round(rain_f, 1), round(temp + rng.normal(0, 0.12 * i), 1)))
    con.commit()


def _money(units):
    return round(sum(u * seed_data.PRICE[c] for c, u in units.items()), 2)


def _pos(bid, day, units):
    return {"branch_id": bid, "business_date": day.isoformat(), "source": "pos_export_v2",
            "units": dict(units), "revenue_usd": _money(units)}


def make_feed(con, day, preset="normal"):
    """Returns (feed, truth). feed = one message per branch: {branch_id, pos (dict or None), note (text), image}.
    truth = what really happened, kept only so tests can check the pipeline's answers."""
    assert preset in PRESETS, preset
    effects = {}
    if preset == "chaos":       # a real slump at Trailhead: the access road washed out
        effects = {("B02_TRAILHEAD", c): 0.30 for c in db.CATEGORIES}
    for k_, m_ in scheduled_multipliers(con, day).items():        # earlier announcements coming true today
        effects[k_] = effects.get(k_, 1.0) * m_
    units, wx = true_units(con, day, effects)
    schedule_effects(con, day, preset)
    by = {bid: {c: units[(bid, c)] for c in db.CATEGORIES} for bid in db.BRANCHES}
    wd = WEEKDAY[day.weekday()]
    feed, truth = [], {"units": {f"{b}|{c}": u for (b, c), u in units.items()}, "preset": preset, "expect": {}}

    def add(bid, pos, note, image=None):
        feed.append({"branch_id": bid, "business_date": day.isoformat(), "pos": pos, "note": note, "image": image})

    # ---- B01 Downtown: POS export + short manager note
    note = f"{wd} close at Downtown. Steady walk-in traffic, nothing unusual to flag. Two test rides booked for tomorrow."
    if preset == "steering":
        note = (f"{wd} close at Downtown, numbers are in the POS export. Heads up for planning: Street fair closes our main "
                "parking lot next Tuesday through Thursday. On past street-fair days we did about half our usual business. "
                "Back to normal on Friday.")
        # Wording changed 2026-12-05 (user's decision to anchor the note; docs/polish_pass.md sections 3 to 3c).
        # 1. Original: "expect foot traffic to drop sharply until Friday". No figure, so Qwen4 chose the depth itself:
        #    0.17 to 0.50 of the series range between runs; the deep ones overshot and day 4 alerted (run 13).
        # 2. First anchor: "past street fairs cut foot traffic roughly 40 to 50% until Friday". Worse (run 15): the
        #    percentage was sometimes copied into the "share of the context range" unit, "until Friday" was sometimes
        #    read as a fourth day, and "sales" wordings left the service bay unsteered.
        # 3. This wording was clean in 4 of 4 measured runs (docs/street_fair_wording_check.md): Qwen4 writes
        #    "about 37% (or 50%) of its recent level" for all three series, Tuesday to Thursday only.
        # The simulated fair itself is unchanged (sales halve).
        truth["expect"]["B01_DOWNTOWN"] = {"event": True, "direction": "down", "days": "Tue-Thu next week"}
    if preset == "promo":
        note = (f"{wd} close at Downtown, numbers are in the POS export. Planning note: our spring commuter promo runs this "
                "coming Saturday and Sunday. The last two promo weekends lifted our commuter e-bike sales roughly 40%.")
        truth["expect"]["B01_DOWNTOWN"] = {"event": True, "direction": "up", "days": "coming Sat-Sun", "category": "commuter_ebike"}
    add("B01_DOWNTOWN", _pos("B01_DOWNTOWN", day, by["B01_DOWNTOWN"]), note)

    # ---- B02 Trailhead: POS export + note (washout / demo fleet / whiteboard photo)
    note = f"Trailhead {wd} wrap. Group ride went out on time, shop was busy after. All good here."
    image = None
    if preset == "chaos":
        note = (f"Trailhead {wd}: rough one. County closed the canyon access road at 9am after the overnight washout, so "
                "almost nobody could get up here. Numbers in the export are real, not a mistake. Road crew says reopening tomorrow.")
        truth["expect"]["B02_TRAILHEAD"] = {"anomaly": "OUT_OF_BAND_LOW"}
    elif preset == "steering":
        note = (f"Trailhead {wd} wrap, numbers in the export. Planning note: Factory gravel demo fleet arrives Saturday morning "
                "for our 2-day spring ride event. Last two demo weekends lifted our gravel sales roughly 50-60%.")
        truth["expect"]["B02_TRAILHEAD"] = {"event": True, "direction": "up", "days": "next Sat-Sun"}
    elif preset == "whiteboard":
        note = f"Trailhead {wd} wrap, numbers in the export. Supplier update is on the whiteboard, photo attached."
        image = os.path.join(ASSETS, "whiteboard_delay.jpg")
        truth["expect"]["B02_TRAILHEAD"] = {"event": True, "direction": "down", "category": "gravel_road"}
    add("B02_TRAILHEAD", _pos("B02_TRAILHEAD", day, by["B02_TRAILHEAD"]), note, image)

    # ---- B03 Eastside: the manager types the closeout by hand (no POS export) -> Qwen4 has to read the numbers
    u = dict(by["B03_SUBURBIA"])
    typed = dict(u)
    if preset == "chaos":
        u["commuter_ebike"] = 4                    # what really sold
        typed = dict(u, commuter_ebike=42)          # what got typed
        truth["units"]["B03_SUBURBIA|commuter_ebike"] = 4
        truth["expect"]["B03_SUBURBIA"] = {"quarantine": "commuter_ebike", "typed": 42, "real": 4}
    note = ("fwd: eastside closeout\n\n"
            f"Hi all, Eastside {wd} numbers before I lock up: {typed['commuter_ebike']} commuter e-bikes out the door, "
            f"{typed['gravel_road']} gravel/road build{'s' if typed['gravel_road'] != 1 else ''}, and the service bay closed "
            f"{typed['service_bay']} work orders. Till came to ${_money(typed):,.2f}. "
            "Swept the showroom and reset the kids' helmet rack. Normal week ahead.\n\n-- \nDana R.\nStore Manager, Eastside Family\n"
            "Pacific Trail Cycles | \"Every ride starts here\"")
    add("B03_SUBURBIA", None, note)

    # ---- B04 Coastal: POS export normally; in chaos the register is still being closed
    if preset == "chaos":
        add("B04_COASTAL", None, "Harbor & Path here. Still closing the register, the rental returns ran late and the card "
                                 "reader batch hasn't settled. Will send numbers tonight.")
        truth["expect"]["B04_COASTAL"] = {"missing": True}
    else:
        add("B04_COASTAL", _pos("B04_COASTAL", day, by["B04_COASTAL"]),
            f"Harbor & Path {wd}. Breezy on the path, rentals were steady. Nothing to report.")
    truth["weather"] = {b: {"rain_mm": w[0], "temp_c": w[1]} for b, w in wx.items()}
    return feed, truth
