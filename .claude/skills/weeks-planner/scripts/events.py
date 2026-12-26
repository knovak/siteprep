"""
Tolerant event parser for weeks-planner.

Input: free-form lines where each row describes one event with a description
plus two dates. The parser accepts messy real-world formats a user might paste
from a spreadsheet or notebook, without forcing them to clean it up first.

Accepted row shapes (tried in order until one works):

  1. Tab-delimited:        "Cleo/Dev in Lapland\t5/24/26\t5/31/26"
     or                    "Ana/Ben in Porto 5/30/26\t5/31/26"   (desc has spaces)
  2. Comma-delimited:      "Cleo/Dev, 5/24/26, 5/31/26"
  3. Whitespace + tail:    "Warsaw 5/21 5/24"
                           "London? 6/14 6/16"
                           — last two whitespace-separated tokens are the dates;
                           everything before them is the description.
  4. Hyphen range:         "Lakeside Home Exchange 5/30-6/6"
                           or inside any field — "5/30-6/6" splits into 5/30 and 6/6.

Dates accepted: M/D, M/D/YY, M/D/YYYY, YYYY-MM-DD.
Lines starting with # are comments; blank lines skipped.

Output: list of Event(name, start, end) with start <= end.
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from datetime import date
from typing import List, Optional, Tuple


@dataclass
class Event:
    name: str
    start: date
    end: date  # inclusive
    # Optional 4th column: a free-form tag. Used by colors.assign_colors to
    # pick a color FAMILY (e.g. "blue-green", "orange-red", "purple-brown").
    tag: str = ""
    # Filled in later by colors.assign_colors
    color: str = ""
    group_key: str = ""

    @property
    def days(self) -> int:
        return (self.end - self.start).days + 1


# -------------------- date parsing --------------------

_DATE_TOKEN_RE = re.compile(r"^\d{1,4}[/\-]\d{1,2}([/\-]\d{1,4})?$")


def _parse_date(raw: str, *, reference_today: Optional[date] = None) -> Optional[date]:
    """Parse a single date token. Returns None on invalid input."""
    raw = raw.strip()
    if not raw:
        return None

    today = reference_today or date.today()

    # ISO: YYYY-MM-DD (only if 4-digit leading part)
    if "-" in raw and not raw.startswith("-"):
        parts = raw.split("-")
        if len(parts) == 3 and len(parts[0]) == 4:
            try:
                y, m, d = int(parts[0]), int(parts[1]), int(parts[2])
                return date(y, m, d)
            except ValueError:
                return None

    # Slash: M/D, M/D/YY, M/D/YYYY
    if "/" in raw:
        parts = raw.split("/")
        if len(parts) not in (2, 3):
            return None
        try:
            m = int(parts[0])
            d = int(parts[1])
        except ValueError:
            return None
        if not (1 <= m <= 12 and 1 <= d <= 31):
            return None

        if len(parts) == 3:
            try:
                y = int(parts[2])
            except ValueError:
                return None
            if y < 100:
                y += 2000
        else:
            # Infer year: favor the next occurrence within 10 months
            current_year = today.year
            months_ahead = (m - today.month) % 12
            if months_ahead <= 10:
                y = current_year if _valid_ymd(current_year, m, d) and date(current_year, m, d) >= today else current_year + 1
            else:
                y = current_year

        try:
            return date(y, m, d)
        except ValueError:
            return None

    return None


def _valid_ymd(y: int, m: int, d: int) -> bool:
    try:
        date(y, m, d)
        return True
    except ValueError:
        return False


def _split_range(token: str) -> Optional[Tuple[str, str]]:
    """
    If `token` looks like a M/D-M/D or M/D-M/D/YY range, return the two sub-tokens.
    We only split on '-' when both sides look like dates, so we don't mangle
    things like "re-scan" inside a description.
    """
    if "-" not in token:
        return None
    parts = token.split("-")
    if len(parts) != 2:
        return None
    a, b = parts[0].strip(), parts[1].strip()
    if "/" not in a or "/" not in b:
        return None
    if not _DATE_TOKEN_RE.match(a) or not _DATE_TOKEN_RE.match(b):
        return None
    return a, b


# -------------------- row tokenization --------------------

def _tokenize_row(line: str) -> List[str]:
    """
    Split a row into fields using the most structured delimiter available.

    Priority:
      1. If the row contains a tab character, split on tabs. Strip each field.
         (This lets descriptions contain commas and still parse cleanly.)
      2. Else if any comma is present AND the number of comma fields is at
         least 3, split on commas.
      3. Else split on whitespace — but in this case we know the description
         may contain spaces, so the caller treats the last two tokens as the
         dates.
    """
    if "\t" in line:
        # Keep empty fields out of the way — a blank END column is legitimate
        # (it means "one-day event"), and the date scanner reads positionally.
        return [p.strip() for p in line.split("\t") if p.strip() != ""]

    if "," in line:
        fields = [p.strip() for p in line.split(",") if p.strip() != ""]
        if len(fields) >= 3:
            return fields

    # Whitespace fallback — keep all tokens; caller will find the dates at the end.
    return line.split()


def _extract_dates_from_tail(tokens: List[str], *, reference_today: Optional[date] = None) -> Tuple[str, Optional[str], Optional[str]]:
    """
    Given a whitespace-tokenized row, return (description, start_str, end_str).

    Strategy:
      - Walk from the right, collecting tokens that parse as a date (or as a
        M/D-M/D range).
      - Stop when we have 2 dates (or 1 date + a range).
      - Everything to the left of the consumed tokens is joined back with
        spaces and becomes the description.

    If fewer than two dates can be found, returns (desc, None, None).
    """
    dates: List[str] = []
    consumed = 0
    for tok in reversed(tokens):
        rng = _split_range(tok)
        if rng is not None:
            dates = [rng[0], rng[1]] + dates
            consumed += 1
            break  # a range supplies both dates at once
        if _parse_date(tok, reference_today=reference_today) is not None:
            dates.insert(0, tok)
            consumed += 1
            if len(dates) == 2:
                break
        else:
            break  # first non-date token from the right stops the scan

    if len(dates) < 1:
        return " ".join(tokens), None, None
    if len(dates) == 1:
        return " ".join(tokens[:-consumed]), dates[0], None
    return " ".join(tokens[: len(tokens) - consumed]), dates[0], dates[1]


# -------------------- parse a row --------------------

def _strip_trailing_tag(tokens: List[str], *, reference_today: Optional[date] = None) -> Tuple[List[str], str]:
    """
    If the row ends with a non-date field that follows a date field, treat that
    trailing field as a TAG (color family, event type, …) and remove it from
    the tokens the date scanner sees.

        "retreat  9/2  9/6  orange-red"  -> (["retreat","9/2","9/6"], "orange-red")
        "Robin away\t9/29/26\t10/13/26\tothers" -> (..., "others")
    """
    def _is_date(tok: str) -> bool:
        tok = tok.strip()
        return _parse_date(tok, reference_today=reference_today) is not None or _split_range(tok) is not None

    last_date_i = -1
    for i, tok in enumerate(tokens):
        if _is_date(tok):
            last_date_i = i
    # Need a description before the dates and at least one field after them.
    if last_date_i < 1 or last_date_i == len(tokens) - 1:
        return tokens, ""
    tag = " ".join(t.strip() for t in tokens[last_date_i + 1:] if t.strip())
    return tokens[: last_date_i + 1], tag


def _parse_row(line: str, *, reference_today: Optional[date] = None) -> Optional[Event]:
    """Strip an optional trailing tag column, then parse the rest of the row."""
    tokens = _tokenize_row(line)
    if not tokens:
        return None

    tokens, tag = _strip_trailing_tag(tokens, reference_today=reference_today)
    if tag:
        # Downstream branches inspect `line` for delimiters; rebuild it without
        # the tag so the tab/comma structured branches still count fields right.
        structured = ("\t" in line) or ("," in line and len(line.split(",")) >= 3)
        line = ("\t" if structured else " ").join(tokens)

    ev = _parse_row_core(line, reference_today=reference_today)
    if ev is not None:
        ev.tag = tag
    return ev


def _parse_row_core(line: str, *, reference_today: Optional[date] = None) -> Optional[Event]:
    tokens = _tokenize_row(line)

    if not tokens:
        return None

    # If we got structured fields (tab/comma, 3+), treat parts as name + dates.
    if ("\t" in line or ("," in line and len([p for p in line.split(",")]) >= 3)) and len(tokens) >= 3:
        # Description is first field. Start and end come from the LAST two fields,
        # because some rows have extra trailing fields we don't care about (like a
        # "type" column from the sibling year-planner).
        name = tokens[0].strip()
        start_str = tokens[-2] if len(tokens) >= 3 else tokens[1]
        end_str = tokens[-1]

        # But the 2nd field might itself contain a space-suffixed date when
        # a row was partly tab-separated and partly space-separated, e.g.
        # "Ana/Ben in Porto 5/30/26\t5/31/26" → tokens = ["Ana/Ben in Porto 5/30/26", "5/31/26"]
        # In that case len(tokens) == 2, caught below.
        if _parse_date(start_str, reference_today=reference_today) is None:
            # Maybe the start date lives inside tokens[0]. Fall through to the
            # whitespace branch using the entire original line.
            pass
        else:
            # Handle "range in one field" case: if end_str equals start_str but
            # start_str contains a range like "5/30-6/6", split it.
            rng = _split_range(start_str) if start_str == end_str else None
            if rng is not None:
                start_str, end_str = rng
            return _build_event(name, start_str, end_str, line, reference_today=reference_today)

    # Two-field structured case ("Name\t...") — several sub-cases:
    if ("\t" in line) and len(tokens) == 2:
        # (a) Second field itself contains whitespace-separated dates,
        #     e.g. "Dev/Cleo in Oslo\t 5/31 6/1". Split by whitespace and
        #     look for the last two date tokens.
        second_tokens = tokens[1].split()
        if len(second_tokens) >= 2:
            name2, s2, e2 = _extract_dates_from_tail(second_tokens, reference_today=reference_today)
            if s2 is not None and e2 is not None and not name2.strip():
                return _build_event(tokens[0], s2, e2, line, reference_today=reference_today)

        # (b) First field ends with a date — then the real description is
        #     everything before the date, start is that trailing date, end is tokens[1].
        name_parts = tokens[0].split()
        if len(name_parts) >= 2:
            tail = name_parts[-1]
            rng = _split_range(tail)
            if rng is not None:
                name = " ".join(name_parts[:-1])
                return _build_event(name, rng[0], rng[1], line, reference_today=reference_today)
            if _parse_date(tail, reference_today=reference_today) is not None:
                name = " ".join(name_parts[:-1])
                return _build_event(name, tail, tokens[1], line, reference_today=reference_today)

        # (c) Second field is a single M/D-M/D range like "5/30-6/6".
        rng = _split_range(tokens[1])
        if rng is not None:
            return _build_event(tokens[0], rng[0], rng[1], line, reference_today=reference_today)

        # (d) Otherwise: one-day event (start == end).
        return _build_event(tokens[0], tokens[1], tokens[1], line, reference_today=reference_today)

    # Whitespace fallback — dates at the tail.
    name, start_str, end_str = _extract_dates_from_tail(tokens, reference_today=reference_today)
    if start_str is None:
        raise ValueError(f"Could not find a start date in row: {line!r}")
    if end_str is None:
        # Also check for a range in start_str
        rng = _split_range(start_str)
        if rng is not None:
            start_str, end_str = rng
        else:
            end_str = start_str  # single-day event
    return _build_event(name, start_str, end_str, line, reference_today=reference_today)


def _build_event(name: str, start_str: str, end_str: str, orig_line: str, *, reference_today: Optional[date] = None) -> Event:
    start_d = _parse_date(start_str, reference_today=reference_today)
    end_d = _parse_date(end_str, reference_today=reference_today)
    if start_d is None:
        raise ValueError(f"Could not parse start date {start_str!r} in row: {orig_line!r}")
    if end_d is None:
        raise ValueError(f"Could not parse end date {end_str!r} in row: {orig_line!r}")
    if end_d < start_d:
        raise ValueError(
            f"End date {end_d.isoformat()} is before start {start_d.isoformat()} in row: {orig_line!r}"
        )
    return Event(name=name.strip(), start=start_d, end=end_d)


# -------------------- public entry points --------------------

def parse_events_text(text: str, *, reference_today: Optional[date] = None) -> List[Event]:
    events: List[Event] = []
    for raw_line in text.splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#"):
            continue
        ev = _parse_row(line, reference_today=reference_today)
        if ev is not None:
            events.append(ev)
    return events


def parse_events_file(path: str, *, reference_today: Optional[date] = None) -> List[Event]:
    with open(path, "r", encoding="utf-8") as f:
        return parse_events_text(f.read(), reference_today=reference_today)
