"""
Week grid + bar row assignment + week-segment split.

The renderer doesn't need to know about overlaps or week boundaries. It asks
this module for a `Layout`, which exposes:

    layout.weeks           -> list[date]   (Sunday dates, one per grid row)
    layout.row_count       -> int          (bar rows per week; uniform)
    layout.segments_for_week(week_start)
                           -> list[Segment]

Each Segment knows its row index within its week, the two day indices (0..6)
it spans, whether it contains the event's real start/end (so the renderer can
add the half-cell offset + bar_gap), and whether it's the event's first
segment (so the renderer writes the label once).

Evolution seam: `assign_rows` is greedy and fair. Swap it out for a
priority-aware or manually-pinned version without touching the renderer.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import date, timedelta
from typing import Dict, List, Optional, Tuple

from events import Event


# -------------------- week math --------------------

def _sunday_on_or_before(d: date) -> date:
    # Python's weekday(): Monday=0 ... Sunday=6. We want Sunday=0 offsets.
    days_since_sunday = (d.weekday() + 1) % 7
    return d - timedelta(days=days_since_sunday)


def _range_to_weeks(earliest: date, latest: date) -> List[date]:
    """All Sunday dates covering [earliest, latest], inclusive of the weeks at both ends."""
    first_sunday = _sunday_on_or_before(earliest)
    last_sunday = _sunday_on_or_before(latest)
    weeks: List[date] = []
    cur = first_sunday
    while cur <= last_sunday:
        weeks.append(cur)
        cur += timedelta(days=7)
    return weeks


# -------------------- segment + layout dataclasses --------------------

@dataclass(frozen=True)
class Segment:
    event_index: int          # position in the original events list
    event_name: str
    event_color: str
    row: int                  # bar row (0-indexed from the top of the week row)
    day_start: int            # 0..6 within the week (Sun..Sat)
    day_end: int              # 0..6 within the week (inclusive)
    is_event_start: bool      # True if this segment contains the event's real start
    is_event_end: bool        # True if this segment contains the event's real end
    is_label_segment: bool    # True on the one segment that should carry the text label
                              # (chosen as the widest segment of the event, so a
                              #  narrow leading half-cell doesn't hoard the title)


@dataclass
class Layout:
    weeks: List[date]
    row_count: int
    events: List[Event]
    _segments_by_week: Dict[date, List[Segment]] = field(default_factory=dict)

    def segments_for_week(self, week_start: date) -> List[Segment]:
        return self._segments_by_week.get(week_start, [])


# -------------------- row assignment --------------------


def _span_half_days(ev) -> Tuple[int, int]:
    """
    An event's drawn extent, in half-day units, matching what the renderer paints:
      - a multi-day bar runs mid(start day) -> mid(end day)
      - a single-day bar fills its whole cell
    Used by tight packing so back-to-back events (one ends the day the next
    begins) can share a row without their bars touching.
    """
    s = ev.start.toordinal()
    e = ev.end.toordinal()
    if s == e:
        return (2 * s, 2 * s + 2)
    return (2 * s + 1, 2 * e + 1)


def assign_rows(events: List[Event], *, max_rows: Optional[int] = None,
                packing: str = "tight") -> Dict[int, int]:
    """
    Assign a row index to each event so overlapping events never collide on
    the same row. Greedy: walk events sorted by (start asc, duration desc),
    and put each on the lowest row whose current occupants don't intersect.

    `packing` decides what "intersect" means:
      tight (default) - compare the extents the renderer actually paints, in
                        half-days, so a trip that ends the day the next begins
                        shares its row; their bars meet mid-cell and never
                        overlap.
      loose           - compare whole days, so any shared day forces a new row.

    Returns index-in-events -> row.

    When `max_rows` is set and the next available row would exceed it, the
    event is pinned to `max_rows - 1`. The renderer can count occupants on
    the last row and show "+N more".
    """
    order = sorted(
        range(len(events)),
        key=lambda i: (events[i].start, -(events[i].end - events[i].start).days),
    )

    tight = (packing == "tight")

    # Per-row list of spans already placed there.
    rows_occupancy: List[List[Tuple]] = []
    assignment: Dict[int, int] = {}

    for idx in order:
        ev = events[idx]
        if tight:
            a, b = _span_half_days(ev)
        chosen: Optional[int] = None
        for r, occ in enumerate(rows_occupancy):
            if max_rows is not None and r >= max_rows:
                break
            if tight:
                # Half-open extents: touching endpoints (one bar ends where the
                # next begins) do not conflict.
                conflict = any(not (b <= s or a >= e) for (s, e) in occ)
            else:
                conflict = any(not (ev.end < s or ev.start > e) for (s, e) in occ)
            if not conflict:
                chosen = r
                break
        if chosen is None:
            if max_rows is not None and len(rows_occupancy) >= max_rows:
                chosen = max_rows - 1  # overflow onto the last allowed row
            else:
                chosen = len(rows_occupancy)
                rows_occupancy.append([])
        rows_occupancy[chosen].append((a, b) if tight else (ev.start, ev.end))
        assignment[idx] = chosen

    return assignment


# -------------------- build --------------------

def build(
    events: List[Event],
    *,
    start_override: Optional[date] = None,
    end_override: Optional[date] = None,
    pad_weeks: int = 0,
    min_rows: int = 3,
    max_rows: Optional[int] = None,
    packing: str = "tight",
) -> Layout:
    if not events:
        today = date.today()
        weeks = _range_to_weeks(today, today)
        return Layout(
            weeks=weeks,
            row_count=max(min_rows, 1),
            events=[],
            _segments_by_week={w: [] for w in weeks},
        )

    earliest = start_override if start_override is not None else min(e.start for e in events)
    latest = end_override if end_override is not None else max(e.end for e in events)
    if latest < earliest:
        raise ValueError(f"Range collapses: earliest={earliest} > latest={latest}")

    weeks = _range_to_weeks(earliest, latest)
    if pad_weeks > 0:
        head = [weeks[0] - timedelta(days=7 * i) for i in range(pad_weeks, 0, -1)]
        tail = [weeks[-1] + timedelta(days=7 * i) for i in range(1, pad_weeks + 1)]
        weeks = head + weeks + tail

    assignment = assign_rows(events, max_rows=max_rows, packing=packing)
    highest_row = max(assignment.values()) if assignment else -1
    row_count = max(min_rows, highest_row + 1)

    segments_by_week: Dict[date, List[Segment]] = {w: [] for w in weeks}
    for i, ev in enumerate(events):
        row = assignment[i]

        # First pass: collect the raw segments as (week_start, day_start, day_end, is_start, is_end).
        raw_segments = []
        for week_start in weeks:
            week_end = week_start + timedelta(days=6)
            if ev.end < week_start or ev.start > week_end:
                continue
            seg_start = max(ev.start, week_start)
            seg_end = min(ev.end, week_end)
            raw_segments.append((
                week_start,
                (seg_start - week_start).days,
                (seg_end - week_start).days,
                seg_start == ev.start,
                seg_end == ev.end,
            ))

        # Score each segment's label-worthiness and pick the best. Middle
        # segments (full week) beat leading/trailing half-cells. Ties broken
        # by leftmost position so labels appear early.
        def _segment_width(seg):
            _, ds, de, is_s, is_e = seg
            # Effective drawn width in "half-cells":
            #   a full day = 2 half-cells
            #   cut on the left (is_event_start=False → full cell? Actually full cell when continuation)
            #   half-cells lost at each real start/end edge
            cells = (de - ds + 1) * 2  # total half-cells
            if is_s:
                cells -= 1  # loses left half of first cell
            if is_e:
                cells -= 1  # loses right half of last cell
            return cells

        best_idx = 0
        best_score = -1
        for idx, seg in enumerate(raw_segments):
            w = _segment_width(seg)
            if w > best_score:
                best_score = w
                best_idx = idx

        for idx, (week_start, ds, de, is_s, is_e) in enumerate(raw_segments):
            segments_by_week[week_start].append(
                Segment(
                    event_index=i,
                    event_name=ev.name,
                    event_color=ev.color,
                    row=row,
                    day_start=ds,
                    day_end=de,
                    is_event_start=is_s,
                    is_event_end=is_e,
                    is_label_segment=(idx == best_idx),
                )
            )

    return Layout(
        weeks=weeks,
        row_count=row_count,
        events=events,
        _segments_by_week=segments_by_week,
    )
