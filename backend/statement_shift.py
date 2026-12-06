"""Carry a translated note forward to the next day without calling the LLM again.

Amazon's statements place an event by counting steps from the start of the forecast window, both in the
`episodes` field and inside the sentence the model reads ("occurring at 3 steps into the forecast window").
When the simulated day advances and the note has not changed, the event has not moved on the calendar: every
position is simply one step closer. This module moves the positions (field and sentence together) with plain
arithmetic, so the same statements, with the same stated size, are used on every day the note is active.

A statement is dropped once its event is entirely in the past. If a sentence contains a position this module
does not recognise, `shift` returns None for the whole note and the caller translates it afresh instead.
"""
import copy
import datetime as dt
import re

POS = re.compile(r"(\d+) (steps?) (into|before) the forecast window")
OTHER_POSITION = re.compile(r"\d+ steps? (?:after|from|ahead|prior|earlier|later)")


def _render(pos):
    n = abs(pos)
    return f"{n} step{'' if n == 1 else 's'} {'into' if pos >= 0 else 'before'} the forecast window"


def _positions(sentence):
    return [int(m.group(1)) * (1 if m.group(3) == "into" else -1) for m in POS.finditer(sentence)]


def shift_statement(st, days):
    """One statement moved `days` steps closer. Returns the new statement, "past" if its event is over, or None
    if it cannot be moved safely."""
    s = copy.deepcopy(st)
    if not s.get("episodes"):
        return s if not _positions(s["sentence"]) else None          # not located: nothing to move
    if OTHER_POSITION.search(s["sentence"]):
        return None
    eps = [[a - days, b - days] for a, b in s["episodes"]]
    if all(b < 0 for _, b in eps):
        return "past"
    before = _positions(s["sentence"])
    if not before:
        return None                                                    # located, but the sentence states no position we know
    s["sentence"] = POS.sub(lambda m: _render(int(m.group(1)) * (1 if m.group(3) == "into" else -1) - days), s["sentence"])
    after = _positions(s["sentence"])
    if len(after) != len(before) or any(x - days != y for x, y in zip(before, after)):
        return None                                                    # the rewrite did not land where the arithmetic says
    if eps[0][0] not in after and not (eps[0][0] < 0 and -eps[0][0] in [abs(x) for x in after]):
        return None                                                    # sentence and episode field disagree about the start
    s["episodes"] = eps
    if s.get("lows"):
        s["lows"] = [x - days for x in s["lows"]]
    return s


def shift(item, new_cutoff):
    """item = {"cutoff": iso, "statements": [...]} as stored; new_cutoff = ISO date of the new last history day.
    Returns (new_item, info) or (None, reason)."""
    old = dt.date.fromisoformat(item["cutoff"][:10])
    days = (dt.date.fromisoformat(new_cutoff[:10]) - old).days
    if days < 0:
        return None, "cached translation is from a later day"
    out, dropped = [], 0
    for st in item["statements"]:
        r = st if days == 0 else shift_statement(st, days)
        if r is None:
            return None, f"cannot shift: {st['sentence'][:80]}"
        if r == "past":
            dropped += 1
            continue
        out.append(r)
    cut = dt.datetime.combine(dt.date.fromisoformat(new_cutoff[:10]), dt.time()).isoformat()
    return {"cutoff": cut, "statements": out}, {"shift_days": days, "statements_past_and_dropped": dropped,
                                               "translated_on": old.isoformat()}
