"""Client for the local Qwen4 endpoint (llama.cpp llama-server, OpenAI-compatible).

Three jobs, all language, no arithmetic:
  parse_feed       a branch's free-text message (and POS export if any) -> strict JSON
  read_whiteboard  a photo of a handwritten note -> the text and the constraint it states
  ops_brief        the structured results bundle -> a short morning brief

`number_check` then verifies that every number in the brief also appears in the bundle it was written from.
"""
import base64
import datetime as dt
import json
import os
import re
import time

import httpx

BASE_URL = os.environ.get("PTC_QWEN_URL", "http://127.0.0.1:8081/v1")
MODEL = os.environ.get("PTC_QWEN_MODEL", "qwen4-35b-a3b")
CATEGORIES = ["commuter_ebike", "gravel_road", "service_bay"]
_client = httpx.Client(timeout=600)
# Qwen4 reasoning effort per job (xhigh | high | low | off). The model's own default is high. Plain form-filling
# runs with thinking off; override per job with these variables to compare.
EFFORT = {"parse": os.environ.get("PTC_EFFORT_PARSE", "off"), "vision": os.environ.get("PTC_EFFORT_VISION", "low"),
          "brief": os.environ.get("PTC_EFFORT_BRIEF", "off")}

PARSE_SCHEMA = {
    "type": "object",
    "properties": {
        "has_sales_figure": {"type": "boolean", "description": "true only if today's sales numbers are stated in the message or the POS export"},
        "reported_units": {
            "type": "object",
            "properties": {c: {"type": ["integer", "null"]} for c in CATEGORIES},
            "required": CATEGORIES, "additionalProperties": False},
        "reported_revenue_usd": {"type": ["number", "null"]},
        "numbers_source": {"type": "string", "enum": ["pos_export", "message_text", "none"]},
        "explains_todays_numbers": {"type": ["string", "null"], "description": "the manager's stated reason for an unusual day today, else null"},
        "event_detected": {"type": "boolean", "description": "true only if the message announces something in the FUTURE that will change demand"},
        "event_summary": {"type": ["string", "null"]},
        "event_start_date": {"type": ["string", "null"], "description": "YYYY-MM-DD"},
        "event_end_date": {"type": ["string", "null"], "description": "YYYY-MM-DD"},
        "expected_direction": {"type": "string", "enum": ["up", "down", "none"]},
        "affected_categories": {"type": "array", "items": {"type": "string", "enum": CATEGORIES}},
        "other_notes": {"type": ["string", "null"]},
    },
    "required": ["has_sales_figure", "reported_units", "reported_revenue_usd", "numbers_source", "explains_todays_numbers",
                 "event_detected", "event_summary", "event_start_date", "event_end_date", "expected_direction",
                 "affected_categories", "other_notes"],
    "additionalProperties": False,
}

WHITEBOARD_SCHEMA = {
    "type": "object",
    "properties": {
        "transcription": {"type": "string", "description": "the handwritten text, as written"},
        "constraint_detected": {"type": "boolean"},
        "constraint_summary": {"type": ["string", "null"]},
        "affected_categories": {"type": "array", "items": {"type": "string", "enum": CATEGORIES}},
        "expected_direction": {"type": "string", "enum": ["up", "down", "none"]},
        "duration_days": {"type": ["integer", "null"]},
        "ends_on_weekday": {"type": ["string", "null"]},
    },
    "required": ["transcription", "constraint_detected", "constraint_summary", "affected_categories",
                 "expected_direction", "duration_days", "ends_on_weekday"],
    "additionalProperties": False,
}

BRIEF_SCHEMA = {
    "type": "object",
    "properties": {
        "commentary": {"type": "string", "description": "ONE sentence, in your own words, on what matters most today"},
        "actions": {"type": "array", "minItems": 1, "maxItems": 4, "items": {
            "type": "object",
            "properties": {"text": {"type": "string"},
                           "branch_id": {"type": "string", "enum": ["B01_DOWNTOWN", "B02_TRAILHEAD", "B03_SUBURBIA", "B04_COASTAL"],
                                         "description": "the ONE shop this action is mainly for"},
                           "cites": {"type": "array", "items": {"type": "string"}, "description": "keys of the bundle facts this action rests on"}},
            "required": ["text", "branch_id", "cites"], "additionalProperties": False}},
    },
    "required": ["commentary", "actions"],
    "additionalProperties": False,
}


SAMPLING = {"thinking": {"temperature": 1.0, "top_p": 0.95, "top_k": 20, "min_p": 0.0, "presence_penalty": 0.0},
            "off": {"temperature": 0.7, "top_p": 0.80, "top_k": 20, "min_p": 0.0, "presence_penalty": 1.5}}


def chat(messages, *, schema=None, name="reply", effort="off", temperature=None, max_tokens=2048, think_budget=None):
    """One call. Returns (parsed_or_text, info) where info has wall ms, token counts and the server's own timings.
    The model's thinking comes back in a separate field (`reasoning_content`) and is never part of the returned text."""
    body = {"model": MODEL, "messages": messages, "max_tokens": max_tokens,
            **SAMPLING["off" if effort == "off" else "thinking"],        # Alibaba's recommended sampling per mode
            "chat_template_kwargs": {"enable_thinking": False} if effort == "off" else {"reasoning_effort": effort}}
    if schema is not None:
        body["presence_penalty"] = 0.0     # a repetition penalty fights a fixed JSON form (repeated keys); the grammar constrains it
    if temperature is not None:
        body["temperature"] = temperature
    if think_budget and effort != "off":
        body["thinking_budget_tokens"] = int(think_budget)      # llama-server ends the thinking there and makes it answer
    if schema is not None:
        body["response_format"] = {"type": "json_schema", "json_schema": {"name": name, "strict": True, "schema": schema}}
    t0 = time.perf_counter()
    r = _client.post(BASE_URL + "/chat/completions", json=body)
    r.raise_for_status()
    data = r.json()
    msg = data["choices"][0]["message"]
    info = {"ms": round((time.perf_counter() - t0) * 1000), "usage": data.get("usage"), "timings": data.get("timings"),
            "finish_reason": data["choices"][0].get("finish_reason"), "effort": effort,
            "reasoning_chars": len(msg.get("reasoning_content") or "")}
    text = msg.get("content") or ""
    if "</think>" in text:                 # belt and braces: if a server ever leaves thinking inline, cut it off
        info["think_tags_in_content"] = True
        text = text.split("</think>", 1)[1].strip()
    if schema is None:
        return text, info
    try:
        return json.loads(text), info
    except ValueError:
        info["error"] = "reply was not valid JSON"
        info["raw"] = text[:500]
        return None, info


def _calendar(day, n=15):
    d0 = dt.date.fromisoformat(day)
    return ", ".join(f"{(d0 + dt.timedelta(days=i)).strftime('%a %Y-%m-%d')}" for i in range(n))


def parse_feed(msg):
    """msg = one branch message from the simulator: {branch_id, business_date, pos, note}."""
    day = msg["business_date"]
    system = ("You read end-of-day messages from bicycle shop managers and fill in a form. Report only what the message or "
              "the POS export states. Never estimate, correct or compute a number: copy it exactly as written, even if it "
              "looks wrong. If no sales numbers are given, set has_sales_figure to false and the unit fields to null. "
              "An event is something announced for a FUTURE date that will raise or lower sales compared with a normal "
              "day; give its start and end dates as YYYY-MM-DD using the calendar provided. A reason for today's result "
              "is not an event, and neither is things going back to normal afterwards (a road reopening, a register "
              "being fixed, a late report being sent).")
    user = (f"Branch: {msg['branch_id']}\nBusiness date: {dt.date.fromisoformat(day).strftime('%A')} {day}\n"
            f"Calendar: {_calendar(day)}\n"
            f"Categories: commuter_ebike (commuter e-bikes), gravel_road (gravel and road bike builds), service_bay (service work orders)\n\n"
            f"POS export:\n{json.dumps(msg['pos']) if msg.get('pos') else '(none received)'}\n\nManager message:\n{msg['note']}")
    return chat([{"role": "system", "content": system}, {"role": "user", "content": user}], schema=PARSE_SCHEMA,
                name="branch_feed", effort=EFFORT["parse"])


def parse_problems(parsed, msg):
    """Deterministic consistency checks on one read of a message. An empty list means the read hangs together."""
    if parsed is None:
        return ["reply was not valid JSON"]
    out = []
    if not msg.get("pos") and not parsed.get("has_sales_figure") and re.search(r"\d", msg.get("note") or ""):
        out.append("says there is no sales figure, but the message contains numbers")
    if not parsed.get("event_detected") and parsed.get("expected_direction") in ("up", "down"):
        out.append("gives a direction for an event it says does not exist")
    if parsed.get("event_detected") and not parsed.get("event_start_date"):
        out.append("reports an event without a start date")
    return out


def parse_feed_checked(msg):
    """Two-read rule. Read once with thinking off (fast; right 24 times in 25 in docs/parse_reliability_check.md).
    If that read fails a consistency check, read again with thinking on and keep the second read when it is
    cleaner. Python decides which read stands; the model is never asked to grade itself."""
    first, info = parse_feed(msg)
    problems = parse_problems(first, msg)
    info.update(reads=1, first_read_problems=problems)
    if not problems:
        return first, info
    keep = EFFORT["parse"]
    EFFORT["parse"] = "low" if keep == "off" else "off"
    try:
        second, info2 = parse_feed(msg)
    finally:
        EFFORT["parse"] = keep
    p2 = parse_problems(second, msg)
    info.update(reads=2, ms=info["ms"] + info2["ms"], second_read_problems=p2, second_read_effort=info2.get("effort"),
                used="second" if len(p2) < len(problems) else "first")
    return (second, info) if len(p2) < len(problems) else (first, info)


def read_whiteboard(image_path, business_date):
    with open(image_path, "rb") as fh:
        b64 = base64.b64encode(fh.read()).decode()
    mime = "image/png" if image_path.lower().endswith(".png") else "image/jpeg"
    system = ("You read photos of handwritten shop whiteboards and supplier notes for a bicycle retailer. Transcribe the "
              "writing exactly, then say whether it states a supply or demand constraint. Do not add anything the photo does not say.")
    user = [{"type": "text", "text": f"Business date: {dt.date.fromisoformat(business_date).strftime('%A')} {business_date}. "
                                     "Categories: commuter_ebike, gravel_road (gravel and road bike builds), service_bay. "
                                     "What does this whiteboard say?"},
            {"type": "image_url", "image_url": {"url": f"data:{mime};base64,{b64}"}}]
    return chat([{"role": "system", "content": system}, {"role": "user", "content": user}], schema=WHITEBOARD_SCHEMA,
                name="whiteboard", effort=EFFORT["vision"])


def headline_facts(bundle):
    """The day's counts as one line, written by Python from `summary_counts` (so they cannot be miscounted)."""
    c = bundle.get("summary_counts") or {}
    def n(k, one, many):
        v = c.get(k) or 0
        return f"{v} {one if v == 1 else many}"
    parts = [f"{n('reorder_flag_count', 'reorder flag', 'reorder flags')} across {n('shops_with_a_reorder_flag_count', 'shop', 'shops')}",
             f"{n('over_capacity_shop_count', 'shop', 'shops')} over mechanic capacity on the peak day"]
    if c.get("missing_report_count"):
        parts.append(n("missing_report_count", "report missing", "reports missing"))
    if c.get("quarantined_entry_count"):
        parts.append(n("quarantined_entry_count", "entry quarantined", "entries quarantined"))
    if c.get("out_of_band_alert_count"):
        parts.append(n("out_of_band_alert_count", "out-of-band alert", "out-of-band alerts"))
    if c.get("active_event_note_count"):
        parts.append(n("active_event_note_count", "event note steering the forecast", "event notes steering the forecast"))
    day = f"{bundle.get('weekday', '')} {bundle.get('date', '')}".strip()
    return f"{day}: " + "; ".join(parts) + "."


def python_alerts(bundle):
    """The alert list, built from the data and nothing else. The model never writes alerts: when it did, it
    occasionally reported a quarantine or an anomaly that did not exist."""
    names, out = bundle.get("branch_names") or {}, []
    cat = {"commuter_ebike": "commuter e-bikes", "gravel_road": "gravel and road builds", "service_bay": "service work orders"}
    for a in bundle.get("alerts", []):
        if a["kind"] == "MISSING_REPORT":
            out.append({"branch_id": a["branch_id"], "kind": "MISSING_REPORT", "text": f"{names.get(a['branch_id'], a['branch_id'])} sent no sales numbers today."})
        else:
            out.append({"branch_id": a["branch_id"], "kind": "QUARANTINED_TYPO",
                        "text": f"{names.get(a['branch_id'], a['branch_id'])} reported {a.get('reported_value'):g} {cat.get(a.get('category'), a.get('category'))}; "
                                f"held out of the history because {a.get('detail')}."})
    for a in bundle.get("anomalies", []):
        low = a["flag"] == "OUT_OF_BAND_LOW"
        out.append({"branch_id": a["branch_id"], "kind": "ANOMALY",
                    "text": f"{names.get(a['branch_id'], a['branch_id'])} {cat.get(a['category'], a['category'])}: {a['actual']:g} today, "
                            f"{'below' if low else 'above'} the expected range of {a['expected_p05']:g} to {a['expected_p95']:g} (median {a['expected_p50']:g})."
                            + (f" Manager: {a['manager_explanation']}" if a.get("manager_explanation") else "")})
    for e in bundle.get("announced_events_that_played_out_today", []):
        out.append({"branch_id": e["branch_id"], "kind": "EVENT",
                    "text": f"{names.get(e['branch_id'], e['branch_id'])} {cat.get(e['category'], e['category'])}: {e['actual']:g} today, as the announced event "
                            f"predicted (steered forecast {e['steered_forecast_p50']:g}); the numbers-only forecast expected about {e['numbers_only_p50']:g}."})
    return out


def ops_brief(bundle, corrections=None):
    """Python writes the counts line and the alerts; Qwen4 writes one sentence of commentary and up to four actions."""
    facts = headline_facts(bundle)
    system = ("You write the action list for the owner of Pacific Trail Cycles, a four-shop bicycle retailer, from a JSON "
              "bundle of facts computed by the database and the forecasting model. Rules:\n"
              "1. Use ONLY numbers that appear in the bundle, copied exactly as digits. Never add, subtract, average, round "
              "or count anything yourself, and never write a number as a word.\n"
              "2. Call each shop by its name from `branch_names`. Never print a branch id or a field name; say '70 on hand' "
              "and 'expected demand of 60', not 'stock_on_hand 70'.\n"
              "3. `commentary` is ONE sentence on what matters most today. The day's counts are already printed above it, "
              "so do not repeat or restate any count of shops, flags, alerts or reports.\n"
              "4. `actions`: at most four, each concrete (stock transfer, reorder, mechanic staffing, chasing a missing "
              "report, fixing a quarantined entry), naming the shop, the category and the numbers. In `cites` list the "
              "bundle keys the action rests on, e.g. \"reorder.B02_TRAILHEAD.gravel_road\".\n"
              "5. Mechanic staffing comes first. If the counts line says one or more shops are over mechanic capacity, at "
              "least one action MUST be a mechanic staffing action for a shop whose `staffing` entry has `over_capacity` "
              "true, giving its peak-day work orders and its mechanic capacity. If that leaves too few slots, group routine "
              "reorders for several shops into one action.")
    user = "Counts line already written for you (do not repeat it):\n" + facts + "\n\nFacts bundle:\n" + json.dumps(bundle, indent=1)
    if corrections:
        user += ("\n\nA previous draft was rejected for these mistakes. Write a new one that avoids them:\n- " + "\n- ".join(corrections))
    brief, info = chat([{"role": "system", "content": system}, {"role": "user", "content": user}], schema=BRIEF_SCHEMA,
                       name="ops_brief", max_tokens=2000, effort=EFFORT["brief"],
                       think_budget=int(os.environ.get("PTC_BRIEF_THINK_BUDGET", "800")))
    if brief:
        brief = {"headline": facts + " " + (brief.get("commentary") or "").strip(), "headline_facts": facts,
                 "commentary": (brief.get("commentary") or "").strip(), "alerts": python_alerts(bundle), "alerts_written_by": "python",
                 "actions": brief.get("actions") or []}
    return brief, info


_NUM = re.compile(r"(?<![\w.])-?\$?\d[\d,]*(?:\.\d+)?%?(?!\d|(?:st|nd|rd|th)\b)")   # ordinals (13th, 90th-percentile) are not figures


def _numbers(obj):
    found = set()
    def walk(x):
        if isinstance(x, dict):
            for k, v in x.items():
                walk(k); walk(v)
        elif isinstance(x, (list, tuple)):
            for v in x:
                walk(v)
        elif isinstance(x, bool) or x is None:
            return
        elif isinstance(x, (int, float)):
            found.add(float(x))
        else:
            for m in _NUM.findall(str(x)):
                try:
                    found.add(float(m.replace("$", "").replace(",", "").replace("%", "")))
                except ValueError:
                    pass
    walk(obj)
    return found


WORDS = {"zero": 0, "one": 1, "two": 2, "three": 3, "four": 4, "five": 5, "six": 6, "seven": 7, "eight": 8, "nine": 9,
         "ten": 10, "eleven": 11, "twelve": 12}
_QTY = r"(\d+|" + "|".join(WORDS) + r")"
COUNT_CLAIMS = [   # (what the phrase is counting, pattern, key in summary_counts). The number must sit directly on the
    # counted noun (one adjective allowed); "demand of 41 the reorder ..." is a figure, not a count of reorders.
    ("reorder flags", re.compile(_QTY + r"\s+(?:(?:open|new|active|outstanding|current)\s+)?(?:reorder\s+(?:flags?|lines?|alerts?)|reorders\b)", re.I), "reorder_flag_count"),
    ("shops over mechanic capacity", re.compile(_QTY + r"\s+shops?\s+(?:(?!shops?\b|and\b)\w+\s+){0,4}?(?:over|above|beyond|exceed\w*)\s+(?:\w+\s+){0,2}?capacity", re.I), "over_capacity_shop_count"),
    ("shops under mechanic capacity", re.compile(_QTY + r"\s+shops?\s+(?:(?!shops?\b|and\b)\w+\s+){0,4}?(?:below|under|within)\s+(?:\w+\s+){0,2}?capacity", re.I), "under_capacity_shop_count"),
    ("missing reports", re.compile(_QTY + r"\s+(?:missing\s+reports?|reports?\s+(?:is\s+|are\s+)?missing|shops?\s+(?:still\s+)?owe)", re.I), "missing_report_count"),
    ("quarantined entries", re.compile(_QTY + r"\s+(?:quarantined\s+(?:entries|entry|figures?|numbers?)|(?:entries|entry|figures?)\s+(?:is\s+|are\s+|was\s+|were\s+)?quarantined)", re.I), "quarantined_entry_count"),
    ("out-of-band alerts", re.compile(_QTY + r"\s+(?:out-of-band|anomal\w+)\s*(?:alerts?|flags?|days?)?\b", re.I), "out_of_band_alert_count"),
]


def _brief_text(brief):
    first = brief.get("commentary") if brief.get("alerts_written_by") == "python" else brief.get("headline")
    alerts = [] if brief.get("alerts_written_by") == "python" else [("alert", a.get("text") or "") for a in brief.get("alerts", [])]
    return [("commentary", first or "")] + alerts + [("action", a.get("text") or "") for a in brief.get("actions", [])]


def count_check(brief, bundle):
    """Counts the brief states must equal the counts Python computed (`summary_counts`), whether written as digits or
    as words, and no number may be spelled out. Returns a list of plain-English problems (empty = clean)."""
    counts = bundle.get("summary_counts") or {}
    problems = []
    for where, text in _brief_text(brief):
        for label, pat, key in COUNT_CLAIMS:
            for m in pat.finditer(text):
                raw = m.group(1).lower()
                stated = WORDS.get(raw, None) if not raw.isdigit() else int(raw)
                allowed = {counts.get(key)}
                if key == "reorder_flag_count":
                    allowed.add(counts.get("shops_with_a_reorder_flag_count"))
                if stated is not None and stated not in allowed:
                    problems.append(f"the {where} says \"{m.group(0)}\" but {key} is {counts.get(key)}")
        for m in re.finditer(r"\b(" + "|".join(k for k in WORDS if k != "one") + r")\s+(?:\w+\s+)?(shops?|flags?|reorders?|alerts?|reports?|entries|entry|events?|notes?|branches)\b", text, re.I):
            problems.append(f"the {where} spells out a count (\"{m.group(0)}\"); write counts as digits")
    return sorted(set(problems))


_KEYLEAK = re.compile(r"\b(?:B0[1-4]_[A-Z]+|[a-z]+(?:_[a-z0-9]+){1,})\b")
_STAFFING_WORDS = re.compile(r"mechanic|staff|capacity|work orders?|service bay", re.I)


def over_capacity_shops(bundle):
    return [b for b, v in (bundle.get("staffing") or {}).items() if v.get("over_capacity")]


def staffing_gap(brief, bundle):
    """True when a shop is over mechanic capacity (a red card on screen) and no action is a staffing action for one
    of those shops. Added 2026-12-05 after the screenshot review: reorders could fill all four action slots."""
    over = over_capacity_shops(bundle)
    if not over:
        return False
    return not any(a.get("branch_id") in over and _STAFFING_WORDS.search(a.get("text") or "") for a in brief.get("actions", []))


def python_staffing_action(bundle):
    """Last resort, used only if the redraft still has no staffing action: Python writes one from the staffing facts
    for the shop furthest over capacity. Every figure is copied from the bundle."""
    over = over_capacity_shops(bundle)
    if not over:
        return None
    st = bundle["staffing"]
    b = max(over, key=lambda x: (st[x]["peak_day_work_orders_p50"] or 0) - (st[x]["mechanic_capacity"] or 0))
    name = (bundle.get("branch_names") or {}).get(b, b)
    return {"text": f"Add mechanic cover at {name} for the peak day: {st[b]['peak_day_work_orders_p50']:g} work orders expected "
                    f"against a capacity of {st[b]['mechanic_capacity']:g}.",
            "branch_id": b, "cites": [f"staffing.{b}"], "written_by": "python"}


def brief_check(brief, bundle):
    """Everything Python can check about a brief besides its figures: counts (see count_check), raw ids or field
    names leaking into the prose, a headline that says nothing, and alerts the data does not contain."""
    problems = count_check(brief, bundle)
    for where, text in _brief_text(brief):
        for m in sorted(set(_KEYLEAK.findall(text))):
            problems.append(f"the {where} prints the internal name \"{m}\"; use the shop's name or plain words instead")
    said = (brief.get("commentary") if brief.get("alerts_written_by") == "python" else brief.get("headline")) or ""
    if len(said.split()) < 6:
        problems.append("the commentary says nothing about the day; write one full sentence on what matters most")
    for a in unsupported_alerts(brief, bundle):
        problems.append(f"the alert \"{a['kind']} at {a['branch_id']}\" is not in the data; remove it")
    if staffing_gap(brief, bundle):
        names = bundle.get("branch_names") or {}
        problems.append("no action is a mechanic staffing action although a shop is over mechanic capacity ("
                        + ", ".join(names.get(b, b) for b in over_capacity_shops(bundle))
                        + "); make one action mechanic staffing for that shop and group reorders if slots are short")
    return sorted(set(problems))


def unsupported_alerts(brief, bundle):
    """Alerts in the brief that no fact in the bundle supports."""
    have = {(a["branch_id"], a["kind"]) for a in bundle.get("alerts", [])}
    have |= {(a["branch_id"], "ANOMALY") for a in bundle.get("anomalies", [])}
    have |= {(e["branch_id"], "EVENT") for e in bundle.get("events", [])}
    have |= {(e["branch_id"], "EVENT") for e in bundle.get("announced_events_that_played_out_today", [])}
    return [a for a in brief.get("alerts", []) if (a.get("branch_id"), a.get("kind")) not in have]


def number_check(brief, bundle):
    """Every number the brief states must appear in the bundle (same value). Returns the list of ones that do not."""
    allowed = _numbers(bundle)
    stated = _numbers({"h": brief.get("commentary") if brief.get("alerts_written_by") == "python" else brief.get("headline"),
                       "a": [] if brief.get("alerts_written_by") == "python" else [a.get("text") for a in brief.get("alerts", [])],
                       "x": [a.get("text") for a in brief.get("actions", [])]})
    return sorted(n for n in stated if not any(abs(n - a) < 1e-6 or abs(abs(n) - abs(a)) < 1e-6 for a in allowed))
