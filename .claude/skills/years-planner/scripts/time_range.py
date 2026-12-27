"""
Time-range computation.

Given a starting point and a "mode" (rolling months, fixed weeks, calendar year),
produce the list of week-start dates (Sundays) that the planner grid will contain.

Evolution seam: new range modes are added by extending `make_range`.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, timedelta
from typing import List, Optional


# The grid is Sunday-first to match the original artifact.
GRID_WEEK_START = 6  # Python weekday: Monday=0 ... Sunday=6


def _sunday_on_or_before(d: date) -> date:
    """Return the Sunday on or before `d`."""
    # d.weekday(): Mon=0..Sun=6. We want offset so that Sunday -> 0 days back.
    offset = (d.weekday() + 1) % 7
    return d - timedelta(days=offset)


def _add_months(d: date, months: int) -> date:
    """Add `months` calendar months to `d`, clamping day at month end."""
    total = d.month - 1 + months
    year = d.year + total // 12
    month = total % 12 + 1
    # Clamp day
    if month == 12:
        next_month_first = date(year + 1, 1, 1)
    else:
        next_month_first = date(year, month + 1, 1)
    last_day_of_month = (next_month_first - timedelta(days=1)).day
    day = min(d.day, last_day_of_month)
    return date(year, month, day)


@dataclass(frozen=True)
class WeekGrid:
    """The result of a range calculation: a list of Sunday dates to render."""
    weeks: List[date]
    start_date: date     # the user's logical start date (not necessarily Sunday)
    end_date: date       # the last day covered (inclusive)
    mode_description: str  # human-readable label, e.g. "rolling 12 months"

    @property
    def num_weeks(self) -> int:
        return len(self.weeks)


def make_range(
    *,
    start: Optional[date] = None,
    months: Optional[int] = None,
    weeks: Optional[int] = None,
    calendar_year: Optional[int] = None,
) -> WeekGrid:
    """
    Build a week grid.

    Exactly one of {months, weeks, calendar_year} should drive the span. If
    multiple are supplied, precedence is: calendar_year > weeks > months.
    If none are supplied, defaults to months=12.

    start: the logical start date. Defaults to today. The grid itself begins
           on the Sunday on or before this date.
    """
    today = date.today()

    if calendar_year is not None:
        start_date = date(calendar_year, 1, 1)
        end_date = date(calendar_year, 12, 31)
        mode_description = f"calendar year {calendar_year}"
    elif weeks is not None:
        start_date = start or today
        if weeks < 1 or weeks > 60:
            raise ValueError("weeks must be between 1 and 60")
        grid_start = _sunday_on_or_before(start_date)
        end_date = grid_start + timedelta(days=weeks * 7 - 1)
        mode_description = f"{weeks}-week span"
    else:
        start_date = start or today
        m = months if months is not None else 12
        if m < 1 or m > 24:
            raise ValueError("months must be between 1 and 24")
        end_date = _add_months(start_date, m) - timedelta(days=1)
        mode_description = f"rolling {m} months"

    grid_start = _sunday_on_or_before(start_date)

    # Number of weeks needed to cover [grid_start, end_date]
    days_span = (end_date - grid_start).days + 1
    num_weeks = (days_span + 6) // 7  # ceil division

    weeks_list = [grid_start + timedelta(days=7 * i) for i in range(num_weeks)]

    return WeekGrid(
        weeks=weeks_list,
        start_date=start_date,
        end_date=end_date,
        mode_description=mode_description,
    )
