"""
Event parsing.

Input: a CSV or TSV list of events, one per line, with 2-4 fields:
    Name, start_date [, end_date] [, type]

Output: a list of Event objects with normalized start/end dates and type.

Evolution seams:
- Add a new date format: extend `_parse_date`.
- Add a new event type: extend `TYPE_ALIASES`; renderers pick styling from the type.
- Load from a different source (iCal, Google Calendar): add a new parser that
  still returns Event objects — the rest of the pipeline doesn't care.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date
from typing import Iterable, List, Optional, Tuple


# Canonical type names. Add new types here; renderers key off these.
KNOWN_TYPES = ("firm", "soft", "others", "span", "high", "low")
# Types that leave the week grid and become a seasonal bar in the left margin.
SPAN_TYPES = ("span", "high", "low")
TYPE_ALIASES = {
    "firm": "firm", "hard": "firm", "confirmed": "firm",
    "soft": "soft", "tentative": "soft", "maybe": "soft",
    "others": "others", "other": "others", "note": "others", "milestone": "others",
    # Seasonal bars: drawn as slim vertical bands left of the Month column
    # rather than inside the week grid, so they never touch a day cell. Rows
    # sharing a description are one bar: 'low' rows give it its reach, 'high'
    # rows mark the core of the season inside it, and a bare 'span' row is a
    # bar with no seasonal shading.
    "span": "span", "spans": "span", "band": "span", "season": "span",
    "high": "high", "high season": "high", "peak": "high",
    "low": "low", "low season": "low", "shoulder": "low",
}


@dataclass
class Event:
    name: str
    start: date
    end: date        # inclusive
    type: str        # one of KNOWN_TYPES


# -------------------- date parsing --------------------

def _parse_date(raw: str, *, reference_today: Optional[date] = None) -> Optional[date]:
    """
    Parse a date string in any of:
        M/D           (year inferred: future within 10 months, else current year)
        M/D/YY
        M/D/YYYY
        YYYY-MM-DD    (ISO, with or without leading zeros)

    Returns None on invalid input (caller raises a contextual error).
    """
    raw = raw.strip()
    if not raw:
        return None

    today = reference_today or date.today()

    # ISO: YYYY-MM-DD
    if "-" in raw and raw.count("-") == 2:
        parts = raw.split("-")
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
                candidate = date(current_year, m, d) if _valid_ymd(current_year, m, d) else None
                if candidate and candidate >= today:
                    y = current_year
                else:
                    y = current_year + 1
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


# -------------------- event parsing --------------------

def _normalize_type(raw: str) -> str:
    key = raw.strip().lower()
    return TYPE_ALIASES.get(key, "others")


def _split_line(line: str) -> List[str]:
    """Auto-detect delimiter: tab if present, else comma."""
    delim = "\t" if "\t" in line else ","
    return [p.strip() for p in line.split(delim)]


def parse_events_text(text: str, *, reference_today: Optional[date] = None) -> List[Event]:
    """Parse raw text (e.g. pasted CSV/TSV). Raises ValueError with a line number on malformed input."""
    events: List[Event] = []
    for lineno, raw_line in enumerate(text.splitlines(), start=1):
        line = raw_line.strip()
        if not line or line.startswith("#"):
            continue
        parts = _split_line(line)
        if len(parts) < 2 or len(parts) > 4:
            raise ValueError(
                f"Line {lineno}: expected 2-4 fields (Name, start [, end] [, type]). Got: {line!r}"
            )

        name = parts[0]
        start_str = parts[1]
        end_str: Optional[str]
        type_str: str

        if len(parts) == 2:
            end_str, type_str = None, "others"
        elif len(parts) == 3:
            # Third field is either end-date or type. Prefer date if it parses.
            probe = _parse_date(parts[2], reference_today=reference_today)
            if probe is not None:
                end_str, type_str = parts[2], "others"
            else:
                end_str, type_str = None, parts[2]
        else:  # 4 parts
            end_str, type_str = parts[2], parts[3]

        start_d = _parse_date(start_str, reference_today=reference_today)
        if start_d is None:
            raise ValueError(
                f"Line {lineno}: could not parse start date {start_str!r}. "
                f"Use M/D, M/D/YY, M/D/YYYY, or YYYY-MM-DD."
            )
        if end_str is None:
            end_d = start_d
        else:
            end_d = _parse_date(end_str, reference_today=reference_today)
            if end_d is None:
                raise ValueError(
                    f"Line {lineno}: could not parse end date {end_str!r}."
                )
        if end_d < start_d:
            raise ValueError(
                f"Line {lineno}: end date {end_d.isoformat()} is before start {start_d.isoformat()}."
            )

        events.append(
            Event(name=name, start=start_d, end=end_d, type=_normalize_type(type_str))
        )
    return events


def parse_events_file(path: str, *, reference_today: Optional[date] = None) -> List[Event]:
    """Read a CSV/TSV file and return parsed events."""
    with open(path, "r", encoding="utf-8") as f:
        return parse_events_text(f.read(), reference_today=reference_today)


# -------------------- helpers for renderers --------------------

def events_overlapping_week(events: Iterable[Event], week_start: date, week_end: date) -> List[Event]:
    """Return events that touch any day in [week_start, week_end]."""
    return [e for e in events if not (e.end < week_start or e.start > week_end)]


def events_on_day(events: Iterable[Event], day: date) -> List[Event]:
    return [e for e in events if e.start <= day <= e.end]


@dataclass
class Span:
    """One seasonal bar: an outer extent plus zero or more high-season cores."""
    name: str
    start: date
    end: date                       # inclusive
    highs: List[Tuple[date, date]]  # inclusive, may be empty
    color: str = ""                 # filled in by the renderer

    @property
    def uniform(self) -> bool:
        """True when the whole bar is one intensity (no low stretch to fade to)."""
        return len(self.highs) == 1 and self.highs[0] == (self.start, self.end)


def partition_spans(events) -> Tuple[List["Event"], List["Event"]]:
    """Split events into (grid_events, span_rows). Span rows get their own columns."""
    grid, spans = [], []
    for e in events:
        (spans if e.type in SPAN_TYPES else grid).append(e)
    return grid, spans


def build_spans(span_rows) -> List[Span]:
    """Group span rows by description into seasonal bars, in first-seen order.

    A bar's extent is the union of all its rows; its high seasons come from the
    'high' rows, plus any bare 'span' row (which means "no seasonal shading, all
    one intensity"). A bar with no high rows at all is drawn evenly at the low
    level. Where high and low overlap, high wins.
    """
    order: List[str] = []
    by_key: dict = {}
    for e in span_rows:
        key = e.name.strip().lower()
        if key not in by_key:
            order.append(key)
            by_key[key] = Span(name=e.name.strip(), start=e.start, end=e.end, highs=[])
        sp = by_key[key]
        sp.start = min(sp.start, e.start)
        sp.end = max(sp.end, e.end)
        if e.type in ("high", "span"):
            sp.highs.append((e.start, e.end))
    for key in order:
        by_key[key].highs.sort()
    return [by_key[k] for k in order]


def split_by_type(events: Iterable[Event]) -> Tuple[List[Event], List[Event]]:
    """Return (background_events, border_events) where border = type 'others'."""
    bg, bd = [], []
    for e in events:
        if e.type == "others":
            bd.append(e)
        else:
            bg.append(e)
    return bg, bd
