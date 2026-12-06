"""Direction check on a translated note (Python, no model).

The parse step and the translate step are two separate Qwen4 calls on the same note. The parser says which way the
event pushes sales ("up" or "down"); the translator writes Chronos-3 statements such as "a temporary negative level
shift ...". On 2026-12-05 the translator wrote "positive" for a street fair that halves sales in 2 of 17 real runs,
and the forecast bent the wrong way. Nothing compared the two answers. This module does.

Rule: if the note's parsed direction is "up" or "down" and every statement that has a direction points the other
way, the translation contradicts the note. Statements with no direction (a regular cycle, say) are ignored, and a
translation that mixes both directions is accepted (a promo followed by a dip is a legitimate reading).
"""
import re


def statement_direction(st):
    """'down', 'up' or None, read from Amazon's sentence wording ("negative level shift", "positive shock")."""
    s = (st.get("sentence") or "").lower()
    neg, pos = bool(re.search(r"\bnegative\b", s)), bool(re.search(r"\bpositive\b", s))
    if neg and not pos:
        return "down"
    if pos and not neg:
        return "up"
    return None


def translated_direction(statements):
    """'up', 'down', 'mixed' or None for a list of statements."""
    dirs = {d for d in (statement_direction(s) for s in statements or []) if d}
    if not dirs:
        return None
    return dirs.pop() if len(dirs) == 1 else "mixed"


def contradicts(note_direction, statements):
    nd = (note_direction or "").strip().lower()
    if nd not in ("up", "down"):
        return False
    td = translated_direction(statements)
    return td in ("up", "down") and td != nd
