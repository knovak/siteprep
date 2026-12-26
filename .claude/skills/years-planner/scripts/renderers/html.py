"""
Standalone HTML renderer — a single self-contained .html file that mirrors
the visual language of the original artifact. No runtime deps; works offline.

This is an alternate-format renderer for the skill. PDF is the default.
"""

from __future__ import annotations

import html
from datetime import date, timedelta
from typing import List, Optional

import os
import sys
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from events import Event, events_on_day, events_overlapping_week, split_by_type
from events import partition_spans
from palettes import Palette, assign_colors
from time_range import WeekGrid


MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun",
               "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]


def _css(size: str, palette: Palette) -> str:
    row_h = "22px" if size == "small" else "38px"
    day_font = "11px" if size == "small" else "14px"
    label_font = "10px" if size == "small" else "12px"
    event_font = "11px" if size == "small" else "14px"
    others_font = "9px" if size == "small" else "11px"
    return f"""
    * {{ box-sizing: border-box; font-family: Arial, Helvetica, sans-serif; }}
    body {{ margin: 0; padding: 20px; background: #f5f5f5; -webkit-print-color-adjust: exact; print-color-adjust: exact; }}
    .planner {{ max-width: 1400px; margin: 0 auto; background: white; border-radius: 8px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); overflow: hidden; }}
    .title {{ background: #e8e8e8; color: black; padding: 14px 20px; text-align: center; }}
    .title h2 {{ margin: 0 0 4px 0; font-size: 18px; }}
    .title p {{ margin: 0; font-size: 12px; color: #333; }}
    .header, .week {{ display: flex; border-bottom: 1px solid #ddd; height: {row_h}; }}
    .header {{ border-bottom: 2px solid #e8e8e8; }}
    .month-cell {{ flex: 0 0 56px; display:flex; align-items:center; justify-content:center; background:#f8f9fa; font-weight:bold; font-size:{label_font}; color:#2c3e50; border-right: 1px solid #ddd; }}
    .header .month-cell, .header .events-cell {{ background:#e8e8e8; color:black; }}
    .days {{ display: flex; flex: 0 0 {7*40}px; }}
    .days > div {{ flex: 1; display:flex; align-items:center; justify-content:center; border-right:1px solid #ddd; font-size:{day_font}; position: relative; font-weight: 500; background: white; }}
    .header .days > div {{ background:#f8f9fa; color:#666; font-weight:bold; font-size: {label_font}; }}
    .events-cell {{ flex:1; padding: 4px 10px; background:#f8f9fa; display:flex; flex-direction:column; justify-content:center; font-size:{event_font}; line-height: 1.2; }}
    .events-main {{ font-weight: 500; color: #2c3e50; }}
    .events-others {{ font-style: italic; font-size:{others_font}; color:#666; margin-top: 1px; }}
    .legend {{ margin: 0 auto 16px; max-width: 1400px; background: white; padding: 12px 16px; border-radius: 8px; box-shadow: 0 2px 5px rgba(0,0,0,0.1); }}
    .legend-group {{ margin-bottom: 6px; }}
    .legend-chip {{ display: inline-block; margin: 3px 8px 3px 0; padding: 4px 10px; border-radius: 4px; font-size: 12px; font-weight: 500; }}
    @media print {{ body {{ background: white; padding: 0; }} @page {{ margin: 0.5in; }} }}
    """


def _day_cell_style(events: List[Event], palette: Palette) -> str:
    bg, bd = split_by_type(events)
    parts: List[str] = []
    fg = "#fff" if palette.text_color == "white" else "#2c3e50"
    if len(bg) == 1:
        parts.append(f"background:{bg[0].color}")
        parts.append(f"color:{fg}")
        parts.append("font-weight:bold")
    elif len(bg) == 2:
        c1, c2 = bg[0].color, bg[1].color
        parts.append(f"background:linear-gradient(45deg,{c1} 48%,transparent 48%,transparent 52%,{c2} 52%)")
        parts.append(f"color:{fg}")
        parts.append("font-weight:bold")
        if palette.text_color == "white":
            parts.append("text-shadow: 1px 1px 1px rgba(0,0,0,0.7)")
    elif len(bg) > 2:
        colors = [e.color for e in bg]
        stripe = 100 / len(colors)
        stops = []
        for i, col in enumerate(colors):
            stops.append(f"{col} {i*stripe}%")
            stops.append(f"{col} {(i+1)*stripe}%")
        parts.append(f"background:linear-gradient(45deg,{','.join(stops)})")
        parts.append(f"color:{fg}")
        parts.append("font-weight:bold")

    if bd:
        first = bd[0].color
        parts.append(f"border:2px solid {first}")
        # Nested borders via box-shadow
        shadows = []
        for i, ev in enumerate(bd[1:3], start=1):
            shadows.append(f"0 0 0 {i*3}px {ev.color}")
        if shadows:
            parts.append(f"box-shadow:{','.join(shadows)}")
        if not bg:
            parts.append("color:#2c3e50; font-weight:bold")
    return ";".join(parts)


def _legend_html(events: List[Event], palette: Palette) -> str:
    def row(label: str, evs: List[Event], style_fn) -> str:
        chips = " ".join(
            f'<span class="legend-chip" style="{style_fn(e)}">{html.escape(e.name)}</span>'
            for e in evs
        )
        body = chips if chips else '<span style="color:#999">None</span>'
        return f'<div class="legend-group"><strong>{label}:</strong> {body}</div>'

    fg = "#fff" if palette.text_color == "white" else "#2c3e50"
    firm = [e for e in events if e.type == "firm"]
    soft = [e for e in events if e.type == "soft"]
    others = [e for e in events if e.type == "others"]
    return (
        '<div class="legend">'
        + row("Firm", firm, lambda e: f"background:{e.color};color:{fg}")
        + row("Soft", soft, lambda e: f"background:{e.color};color:{fg}")
        + row("Others", others, lambda e: f"border:2px solid {e.color};background:white;color:#2c3e50")
        + "</div>"
    )


def render(
    week_grid: WeekGrid,
    events: List[Event],
    *,
    output_path: str,
    palette: Palette,
    size: str = "small",
    title: Optional[str] = None,
    **_ignored,
):
    # Span columns are a PDF feature; drop them rather than mis-drawing them.
    events, _spans = partition_spans(list(events))
    assign_colors(events, palette)

    _title = title or "Years Planner"
    _subtitle = (
        f"Starting {week_grid.start_date.strftime('%b %d, %Y')} — "
        f"{week_grid.mode_description} (through {week_grid.end_date.strftime('%b %d, %Y')})"
    )

    rows_html: List[str] = []
    for i, wk_start in enumerate(week_grid.weeks):
        prev = week_grid.weeks[i - 1] if i > 0 else None
        show_label = (prev is None or prev.month != wk_start.month)
        label = ""
        if show_label:
            label = MONTH_NAMES[wk_start.month - 1]
            if wk_start.month == 1:
                label = f"{label} {wk_start.year}"

        cells = []
        for d in range(7):
            current = wk_start + timedelta(days=d)
            day_events = events_on_day(events, current)
            style = _day_cell_style(day_events, palette)
            cells.append(
                f'<div style="{style}">{current.day}</div>'
            )

        wk_end = wk_start + timedelta(days=6)
        wk_events = events_overlapping_week(events, wk_start, wk_end)
        main_names = ", ".join(e.name for e in wk_events if e.type != "others")
        others_names = ", ".join(e.name for e in wk_events if e.type == "others")
        evts_html = ""
        if main_names:
            evts_html += f'<div class="events-main">{html.escape(main_names)}</div>'
        if others_names:
            evts_html += f'<div class="events-others">{html.escape(others_names)}</div>'

        rows_html.append(
            f'<div class="week"><div class="month-cell">{html.escape(label)}</div>'
            f'<div class="days">{"".join(cells)}</div>'
            f'<div class="events-cell">{evts_html}</div></div>'
        )

    header = (
        '<div class="header">'
        '<div class="month-cell">Month</div>'
        '<div class="days">'
        + "".join(f'<div>{d}</div>' for d in DAY_NAMES)
        + '</div>'
        '<div class="events-cell"><strong>Events</strong></div>'
        '</div>'
    )

    page = f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>{html.escape(_title)}</title>
<style>{_css(size, palette)}</style>
</head>
<body>
{_legend_html(events, palette)}
<div class="planner">
  <div class="title"><h2>{html.escape(_title)}</h2><p>{html.escape(_subtitle)}</p></div>
  {header}
  {"".join(rows_html)}
</div>
</body>
</html>
"""
    with open(output_path, "w", encoding="utf-8") as f:
        f.write(page)
