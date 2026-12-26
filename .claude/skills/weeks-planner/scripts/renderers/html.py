"""
HTML renderer for weeks-planner. Writes a single self-contained .html file
with no external assets, styled via inline CSS. Mirrors the PDF visually:

    - 7 columns (Sun..Sat)
    - Date numbers in each cell
    - Month name on the 1st-of-month cells
    - Bars drawn as positioned divs over each week row, with pill ends on a
      real event start/end and square ends where the bar continues into the
      next week (mirrors the PDF renderer's default `caps`)
"""

from __future__ import annotations

import html
import os
import sys
from datetime import timedelta
from typing import Optional

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from colors import Palette  # noqa: E402
from layout import Layout  # noqa: E402


DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
MONTH_NAMES = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
]

_BAR_ROW_PX = 22
_DATE_STRIP_PX = 22
_BAR_HEIGHT_PX = 18


def _css(row_count: int, bar_gap_pct: float) -> str:
    """
    row_count: number of bar rows per week (determines week height)
    bar_gap_pct: gap expressed as a percentage of a day column (so it scales)
    """
    week_h = _DATE_STRIP_PX + row_count * _BAR_ROW_PX
    return f"""
    * {{ box-sizing: border-box; }}
    html, body {{
      margin: 0;
      padding: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
      background: #f4f6f9;
      color: #1f2d3d;
    }}
    .wrap {{
      max-width: 1100px;
      margin: 24px auto;
      padding: 0 24px 40px;
    }}
    .title {{
      background: #e9edf2;
      border-radius: 6px 6px 0 0;
      padding: 14px 20px;
      border-bottom: 1px solid #c7cdd6;
    }}
    .title h1 {{ margin: 0; font-size: 18px; }}
    .title .sub {{ color: #667083; font-size: 12px; margin-top: 3px; }}

    .cal {{
      border: 1px solid #c7cdd6;
      border-top: 0;
      border-radius: 0 0 6px 6px;
      background: white;
      overflow: hidden;
    }}

    .day-header, .week {{
      display: grid;
      grid-template-columns: repeat(7, 1fr);
    }}
    .day-header {{
      background: #e9edf2;
      border-bottom: 1px solid #c7cdd6;
    }}
    .day-header .dn {{
      padding: 6px 0;
      text-align: center;
      font-weight: 700;
      font-size: 11px;
      color: #4a5560;
      border-right: 1px solid #c7cdd6;
    }}
    .day-header .dn:last-child {{ border-right: 0; }}

    .week {{
      position: relative;
      height: {week_h}px;
      border-bottom: 1px solid #dde1e7;
    }}
    .week:last-child {{ border-bottom: 0; }}

    .day {{
      border-right: 1px solid #dde1e7;
      padding: 4px 5px 0;
      font-size: 11px;
      color: #334050;
      position: relative;
    }}
    .day:last-child {{ border-right: 0; }}
    .day.first-of-month {{ font-weight: 700; }}

    .bars {{
      position: absolute;
      left: 0; right: 0;
      top: {_DATE_STRIP_PX}px;
      bottom: 0;
      pointer-events: none;
    }}
    .bar {{
      position: absolute;
      height: {_BAR_HEIGHT_PX}px;
      border-radius: 4px;
      --cap: {_BAR_HEIGHT_PX / 2}px;
      padding: 0 6px;
      display: flex;
      align-items: center;
      font-size: 10.5px;
      font-weight: 600;
      color: #ffffff;
      overflow: hidden;
      white-space: nowrap;
      text-overflow: ellipsis;
    }}
    /* Pill the real start/end edges only; a week-continuation edge stays
       square so a multi-week bar reads as one thing across the break. */
    .bar.cap-l {{ border-top-left-radius: var(--cap); border-bottom-left-radius: var(--cap); padding-left: 11px; }}
    .bar.cap-r {{ border-top-right-radius: var(--cap); border-bottom-right-radius: var(--cap); padding-right: 11px; }}
    .bar.flat-l {{ border-top-left-radius: 0; border-bottom-left-radius: 0; }}
    .bar.flat-r {{ border-top-right-radius: 0; border-bottom-right-radius: 0; }}
    """


def _bar_left_right_pct(seg, bar_gap_pct: float):
    """Return (left%, right%) of the bar within the week (0..100)."""
    col_w = 100.0 / 7
    left_cell_left = seg.day_start * col_w
    right_cell_left = seg.day_end * col_w
    left_center = left_cell_left + col_w / 2
    right_center = right_cell_left + col_w / 2

    # One-day events fill the whole day cell instead of collapsing to a
    # zero-width mid-to-mid bar.
    if seg.is_event_start and seg.is_event_end and seg.day_start == seg.day_end:
        return left_cell_left + bar_gap_pct / 2, right_cell_left + col_w - bar_gap_pct / 2

    if seg.is_event_start:
        left_pct = left_center + bar_gap_pct / 2
    else:
        left_pct = left_cell_left

    if seg.is_event_end:
        right_pct = right_center - bar_gap_pct / 2
    else:
        right_pct = right_cell_left + col_w
    return left_pct, right_pct


def render(
    layout: Layout,
    *,
    output_path: str,
    palette: Palette,
    title: Optional[str] = None,
    bar_gap: float = 3.0,
    **_ignored,
):
    # bar_gap in points → approximate percent of a day column.
    # With 1100px max width and 7 cols ≈ 157px/col. We don't have exact pt→px
    # conversion; treat bar_gap as "px-ish" percent (3px / 157px ≈ 1.9%).
    # Good enough for the visual hint.
    bar_gap_pct = max(0.6, bar_gap * 0.7)

    parts = []
    parts.append("<!doctype html>")
    parts.append("<html lang='en'><head><meta charset='utf-8'>")
    parts.append(f"<title>{html.escape(title or 'Weeks Planner')}</title>")
    parts.append("<style>")
    parts.append(_css(layout.row_count, bar_gap_pct))
    parts.append("</style>")
    parts.append("</head><body><div class='wrap'>")

    # Title
    if layout.weeks:
        s = layout.weeks[0]
        e = layout.weeks[-1] + timedelta(days=6)
        subtitle = (
            f"{MONTH_NAMES[s.month - 1]} {s.day}, {s.year} – "
            f"{MONTH_NAMES[e.month - 1]} {e.day}, {e.year}"
        )
    else:
        subtitle = ""

    parts.append("<div class='title'>")
    parts.append(f"<h1>{html.escape(title or 'Weeks Planner')}</h1>")
    if subtitle:
        parts.append(f"<div class='sub'>{html.escape(subtitle)}</div>")
    parts.append("</div>")

    # Calendar
    parts.append("<div class='cal'>")

    # Day header
    parts.append("<div class='day-header'>")
    for d in DAY_NAMES:
        parts.append(f"<div class='dn'>{d}</div>")
    parts.append("</div>")

    # Each week
    for week_start in layout.weeks:
        parts.append("<div class='week'>")
        # 7 day cells — include the month name on day 1 of each month AND on
        # the first cell of each week so every row has a close-by anchor.
        for i in range(7):
            d = week_start + timedelta(days=i)
            first_of_month = (d.day == 1)
            first_of_week = (i == 0)
            if first_of_month or first_of_week:
                label = f"{MONTH_NAMES[d.month - 1]} {d.day}"
            else:
                label = str(d.day)
            cls = "day first-of-month" if first_of_month else "day"
            parts.append(f"<div class='{cls}'>{html.escape(label)}</div>")
        # Bars overlay
        parts.append("<div class='bars'>")
        for seg in layout.segments_for_week(week_start):
            left_pct, right_pct = _bar_left_right_pct(seg, bar_gap_pct)
            width_pct = right_pct - left_pct
            top_px = seg.row * _BAR_ROW_PX + (_BAR_ROW_PX - _BAR_HEIGHT_PX) / 2
            style = (
                f"left:{left_pct:.3f}%;width:{width_pct:.3f}%;"
                f"top:{top_px:.1f}px;background:{seg.event_color};"
            )
            if seg.is_label_segment:
                label = html.escape(seg.event_name)
            else:
                label = ""
            cls = "bar"
            cls += " cap-l" if seg.is_event_start else " flat-l"
            cls += " cap-r" if seg.is_event_end else " flat-r"
            parts.append(
                f"<div class='{cls}' style='{style}' title='{html.escape(seg.event_name)}'>{label}</div>"
            )
        parts.append("</div>")  # .bars
        parts.append("</div>")  # .week

    parts.append("</div>")  # .cal
    parts.append("</div></body></html>")

    with open(output_path, "w", encoding="utf-8") as f:
        f.write("\n".join(parts))
