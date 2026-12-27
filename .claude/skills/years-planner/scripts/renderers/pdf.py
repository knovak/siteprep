"""
PDF renderer — reportlab only, no headless browser needed.

Draws a multi-page planner matching the layout of the original artifact:

    ┌──────┬───────────────────────────────────────┬───────────────────────┐
    │ Mon  │  Sun  Mon  Tue  Wed  Thu  Fri  Sat    │  Events this week     │
    ├──────┼───────────────────────────────────────┼───────────────────────┤
    │ Jan  │   1    2    3    4    5    6    7     │  ...                  │
    │      │   8    9   10   ...                   │  ...                  │
    └──────┴───────────────────────────────────────┴───────────────────────┘

Style mapping from the original artifact:
    - firm/soft events  → fill the day cell with the event's color
    - 2 filled events   → diagonal split (two triangles)
    - 3+ filled events  → horizontal stripes
    - 'others' events   → stroke a colored border around the cell; up to 3 nested

Extension seam: `COLUMN_SPECS` lists the columns. Add {"key": "notes", "width": 80, ...}
to introduce a new column, then implement its cell drawer.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, timedelta
from typing import Dict, List, Optional, Tuple

from reportlab.lib.colors import HexColor, white, black
from reportlab.lib.pagesizes import LETTER, A4, landscape, portrait
from reportlab.pdfgen import canvas as rl_canvas
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont

import sys
import os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from events import (Event, build_spans, events_on_day, events_overlapping_week,
                    partition_spans, split_by_type)
from palettes import Palette, assign_colors
from spanstyles import (DEFAULT_SPAN_STYLE, MAX_SPAN_COLUMNS, SpanStyle,
                        assign_span_colors, get_span_style, lerp_color,
                        level_color, smoothstep)
from styles import (CONDENSED_FACES, CONDENSED_FONT_DIR, DEFAULT_STYLE, Style,
                    get_style, shade, tint)
from time_range import WeekGrid


def _register_condensed():
    """Register DejaVu Sans Condensed if present; fall back to Helvetica.

    Condensed fits ~15% more characters in the events column at the same optical
    weight. reportlab embeds the face in the PDF, so output stays portable even
    though the font lives only on the machine that renders it.
    """
    try:
        for name, filename in CONDENSED_FACES.items():
            pdfmetrics.registerFont(TTFont(name, os.path.join(CONDENSED_FONT_DIR, filename)))
        return {"regular": "Cond", "bold": "Cond-Bold", "oblique": "Cond-Obl"}
    except Exception:
        return {"regular": "Helvetica", "bold": "Helvetica-Bold", "oblique": "Helvetica-Oblique"}


_CONDENSED = _register_condensed()
_HELVETICA = {"regular": "Helvetica", "bold": "Helvetica-Bold", "oblique": "Helvetica-Oblique"}


def _faces(st: Style):
    return _CONDENSED if st.font_family == "condensed" else _HELVETICA


MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun",
               "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]


# ---- Column layout spec (evolution seam) ----
@dataclass(frozen=True)
class ColumnSpec:
    key: str
    width: float  # in points; 0 means "absorb remaining"
    header: str


COLUMN_SPECS: List[ColumnSpec] = [
    ColumnSpec("month", 54, "Month"),
    ColumnSpec("days", 7 * 40, ""),       # drawn specially — 7 sub-cells
    ColumnSpec("events", 0, "Events"),
]


def _column_specs(st: Style, span_w: float = 0.0) -> List[ColumnSpec]:
    """COLUMN_SPECS with the style's day/events trade and any span columns applied.

    Span columns are fixed-width and sit left of everything else; the events
    column absorbs the remainder, so it is what gives up the space.
    """
    specs = COLUMN_SPECS
    if st.events_col_bump:
        specs = [ColumnSpec(c.key, max(c.width - st.events_col_bump, 140), c.header)
                 if c.key == "days" else c for c in specs]
    if span_w > 0:
        specs = [ColumnSpec("spans", span_w, "")] + list(specs)
    return specs


# ---- Size presets ----
@dataclass(frozen=True)
class SizeProfile:
    row_height: float
    day_font: float
    label_font: float
    event_font: float
    others_font: float  # italic row under the main event row


SIZE_PROFILES: Dict[str, SizeProfile] = {
    "small":  SizeProfile(row_height=18, day_font=8,  label_font=7,  event_font=8,  others_font=6.5),
    "normal": SizeProfile(row_height=32, day_font=12, label_font=10, event_font=11, others_font=9),
}


# ---- Layout math ----
@dataclass
class Layout:
    page_width: float
    page_height: float
    margin: float
    usable_width: float
    usable_height: float
    col_widths: Dict[str, float]
    col_x: Dict[str, float]  # left-edge x of each column
    size: SizeProfile


def _compute_layout(page_width: float, page_height: float, margin: float,
                    size: SizeProfile, st: Style, span_w: float = 0.0) -> Layout:
    usable_width = page_width - 2 * margin
    usable_height = page_height - 2 * margin
    specs = _column_specs(st, span_w)
    fixed = sum(c.width for c in specs if c.width > 0)
    remainder = max(usable_width - fixed, 120)
    widths: Dict[str, float] = {}
    for c in specs:
        widths[c.key] = c.width if c.width > 0 else remainder
    # Compute x offsets (origin at left margin)
    x = margin
    col_x: Dict[str, float] = {}
    for c in specs:
        col_x[c.key] = x
        x += widths[c.key]
    return Layout(
        page_width=page_width,
        page_height=page_height,
        margin=margin,
        usable_width=usable_width,
        usable_height=usable_height,
        col_widths=widths,
        col_x=col_x,
        size=size,
    )


# ---- Drawing helpers ----

def _hex(s: str):
    return HexColor(s)


def _draw_text_centered(c, text, x, y, width, height, font, size, color=black):
    c.setFillColor(color)
    c.setFont(font, size)
    # reportlab drawString uses baseline; center vertically by moving up (size * 0.35) from cell mid
    text_y = y + height / 2 - size * 0.35
    c.drawCentredString(x + width / 2, text_y, text)


def _draw_text_left(c, text, x, y, width, height, font, size, color=black, padding=3.0):
    c.setFillColor(color)
    c.setFont(font, size)
    text_y = y + height / 2 - size * 0.35
    # Truncate text with ellipsis if it overflows
    max_w = width - 2 * padding
    truncated = text
    while truncated and pdfmetrics.stringWidth(truncated, font, size) > max_w:
        truncated = truncated[:-1]
    if truncated != text:
        truncated = truncated.rstrip()
        while truncated and pdfmetrics.stringWidth(truncated + "…", font, size) > max_w:
            truncated = truncated[:-1]
        truncated = (truncated.rstrip() + "…") if truncated else "…"
    c.drawString(x + padding, text_y, truncated)


def _draw_day_cell(
    c: rl_canvas.Canvas,
    x: float, y: float, w: float, h: float,
    day_num: int,
    events: List[Event],
    palette: Palette,
    size: SizeProfile,
    st: Style,
):
    """
    Draw one day cell, layering in this order:
      1) Solid-color fill(s) from firm/soft events
      2) Day number text
      3) Colored border(s) from 'others' events (up to 3, nested)
      4) Thin cell stroke
    """
    bg, bd = split_by_type(events)
    text_color = black
    n = len(bg)

    if n == 0:
        c.setFillColor(white)
        c.rect(x, y, w, h, stroke=0, fill=1)
    elif n == 1:
        c.setFillColor(_hex(bg[0].color))
        c.rect(x, y, w, h, stroke=0, fill=1)
        text_color = _hex("#ffffff") if palette.text_color == "white" else black
    elif n == 2:
        # Diagonal split: two triangles
        c1, c2 = _hex(bg[0].color), _hex(bg[1].color)
        # Lower-left triangle (bottom-left)
        p1 = c.beginPath()
        p1.moveTo(x, y)
        p1.lineTo(x + w, y)
        p1.lineTo(x, y + h)
        p1.close()
        c.setFillColor(c1); c.drawPath(p1, stroke=0, fill=1)
        # Upper-right triangle
        p2 = c.beginPath()
        p2.moveTo(x + w, y)
        p2.lineTo(x + w, y + h)
        p2.lineTo(x, y + h)
        p2.close()
        c.setFillColor(c2); c.drawPath(p2, stroke=0, fill=1)
        text_color = _hex("#ffffff") if palette.text_color == "white" else black
    else:
        # 3+: horizontal stripes
        stripe_h = h / n
        for i, ev in enumerate(bg):
            c.setFillColor(_hex(ev.color))
            c.rect(x, y + i * stripe_h, w, stripe_h + 0.5, stroke=0, fill=1)
        text_color = _hex("#ffffff") if palette.text_color == "white" else black

    # Day number text
    marked = n > 0 or len(bd) > 0
    faces = _faces(st)
    weight_font = (faces["bold"] if st.bold_day_numbers else "Helvetica-Bold") if marked else "Helvetica"
    _draw_text_centered(c, str(day_num), x, y, w, h, weight_font, size.day_font, text_color)

    # 'others' (optional) marks
    if bd:
        if st.others_mode == "underline":
            # One bar hugging the bottom edge, split horizontally when several
            # optional events coincide. Unlike a nested border it survives a
            # filled cell and never crowds the day number.
            selected = bd[:3]
            bar_h = 3.2
            seg_w = (w - 1.2) / len(selected)
            for i, ev in enumerate(selected):
                c.setFillColor(_hex(ev.color))
                c.rect(x + 0.6 + i * seg_w, y + 0.7, seg_w, bar_h, stroke=0, fill=1)
        else:
            for i, ev in enumerate(bd[:3]):
                offset = i * 1.5
                c.setStrokeColor(_hex(ev.color))
                c.setLineWidth(1.2)
                c.rect(x + offset, y + offset, w - 2 * offset, h - 2 * offset, stroke=1, fill=0)

    # Thin cell separator
    c.setStrokeColor(_hex(st.grid_color))
    c.setLineWidth(st.grid_width)
    c.rect(x, y, w, h, stroke=1, fill=0)


def _draw_column_header(c: rl_canvas.Canvas, layout: Layout, st: Style, top_y: float):
    """Header row above the first data row on each page."""
    h = layout.size.row_height
    # Span columns: a blank cell, so the header rule runs the full width.
    if layout.col_widths.get("spans"):
        c.setFillColor(_hex("#e8e8e8"))
        c.rect(layout.col_x["spans"], top_y - h, layout.col_widths["spans"], h,
               stroke=0, fill=1)
    # Month header
    x = layout.col_x["month"]
    w = layout.col_widths["month"]
    c.setFillColor(_hex("#e8e8e8"))
    c.rect(x, top_y - h, w, h, stroke=0, fill=1)
    _draw_text_centered(c, "Month", x, top_y - h, w, h, "Helvetica-Bold", layout.size.label_font, black)

    # Day-name sub-headers
    day_x = layout.col_x["days"]
    day_w = layout.col_widths["days"] / 7
    for i, dn in enumerate(DAY_NAMES):
        cx = day_x + i * day_w
        c.setFillColor(_hex("#f8f9fa"))
        c.rect(cx, top_y - h, day_w, h, stroke=0, fill=1)
        c.setStrokeColor(_hex(st.grid_color))
        c.setLineWidth(st.grid_width)
        c.rect(cx, top_y - h, day_w, h, stroke=1, fill=0)
        _draw_text_centered(c, dn, cx, top_y - h, day_w, h,
                            "Helvetica-Bold", layout.size.label_font, _hex("#666666"))

    # Events header
    ex = layout.col_x["events"]
    ew = layout.col_widths["events"]
    c.setFillColor(_hex("#e8e8e8"))
    c.rect(ex, top_y - h, ew, h, stroke=0, fill=1)
    _draw_text_centered(c, "Events", ex, top_y - h, ew, h, "Helvetica-Bold", layout.size.label_font, black)

    # Border under header row
    c.setStrokeColor(_hex(st.header_rule_color))
    c.setLineWidth(0.8)
    c.line(layout.margin, top_y - h, layout.margin + layout.usable_width, top_y - h)


def _draw_title_block(c: rl_canvas.Canvas, layout: Layout, title: str, subtitle: str, top_y: float) -> float:
    """Draw the title banner and return the y-coordinate below it."""
    banner_h = 38
    x = layout.margin
    y = top_y - banner_h
    w = layout.usable_width
    c.setFillColor(_hex("#e8e8e8"))
    c.rect(x, y, w, banner_h, stroke=0, fill=1)
    c.setFillColor(black)
    c.setFont("Helvetica-Bold", 14)
    c.drawCentredString(x + w / 2, y + banner_h - 16, title)
    c.setFont("Helvetica", 9)
    c.drawCentredString(x + w / 2, y + banner_h - 30, subtitle)
    return y  # bottom of banner


def _draw_week_row(
    c: rl_canvas.Canvas,
    layout: Layout,
    y: float,
    week_start: date,
    show_month_label: bool,
    events: List[Event],
    palette: Palette,
    st: Style,
):
    h = layout.size.row_height
    faces = _faces(st)
    name_font = faces["bold"] if st.bold_event_names else faces["regular"]
    # A style may pin its own type sizes, or inherit the --size profile (legacy).
    event_size = st.event_size if st.event_size is not None else layout.size.event_font
    others_size = st.others_size if st.others_size is not None else layout.size.others_font

    # Month column
    mx = layout.col_x["month"]
    mw = layout.col_widths["month"]
    c.setFillColor(_hex("#f8f9fa"))
    c.rect(mx, y, mw, h, stroke=0, fill=1)
    if show_month_label:
        label = MONTH_NAMES[week_start.month - 1]
        # On January rows include the year so long spans remain readable.
        if week_start.month == 1:
            label = f"{label} {week_start.year}"
        _draw_text_centered(c, label, mx, y, mw, h, "Helvetica-Bold",
                            layout.size.label_font, _hex("#2c3e50"))
    c.setStrokeColor(_hex(st.grid_color))
    c.setLineWidth(st.grid_width)
    c.rect(mx, y, mw, h, stroke=1, fill=0)

    # Day cells
    dx = layout.col_x["days"]
    dw = layout.col_widths["days"] / 7
    for i in range(7):
        current = week_start + timedelta(days=i)
        day_events = events_on_day(events, current)
        _draw_day_cell(c, dx + i * dw, y, dw, h, current.day, day_events, palette, layout.size, st)

    # Events column
    ex = layout.col_x["events"]
    ew = layout.col_widths["events"]
    c.setFillColor(_hex("#f8f9fa"))
    c.rect(ex, y, ew, h, stroke=0, fill=1)

    week_end = week_start + timedelta(days=6)
    week_events = events_overlapping_week(events, week_start, week_end)
    main_names = [e.name for e in week_events if e.type != "others"]
    others_names = [e.name for e in week_events if e.type == "others"]

    # If both present, stack. Otherwise single line centred.
    main_text = ", ".join(main_names)
    others_text = ", ".join(others_names)

    # Optional events can carry their own hue instead of undifferentiated grey,
    # which ties the name back to the mark in the day cell.
    others_ink = _hex(st.others_name_color)
    if st.others_name_in_own_color:
        first_other = next((e for e in week_events if e.type == "others"), None)
        if first_other is not None:
            others_ink = _hex(shade(first_other.color, 0.35))
    others_font = faces["regular"] if st.others_name_in_own_color else faces["oblique"]

    if main_text and others_text:
        main_y = y + h / 2 + 1
        others_y = y + h / 2 - others_size - st.others_line_gap
        _draw_text_left_baseline(c, main_text, ex, main_y, ew,
                                 name_font, event_size, _hex(st.name_color))
        _draw_text_left_baseline(c, others_text, ex, others_y, ew,
                                 others_font, others_size, others_ink)
    elif main_text:
        _draw_text_left(c, main_text, ex, y, ew, h,
                        name_font, event_size, _hex(st.name_color))
    elif others_text:
        _draw_text_left(c, others_text, ex, y, ew, h,
                        others_font, others_size, others_ink)

    c.setStrokeColor(_hex(st.grid_color))
    c.setLineWidth(st.grid_width)
    c.rect(ex, y, ew, h, stroke=1, fill=0)


def _draw_text_left_baseline(c, text, x, y_baseline, width, font, size, color, padding=4.0):
    c.setFillColor(color)
    c.setFont(font, size)
    max_w = width - 2 * padding
    truncated = text
    while truncated and pdfmetrics.stringWidth(truncated, font, size) > max_w:
        truncated = truncated[:-1]
    if truncated != text:
        truncated = truncated.rstrip()
        while truncated and pdfmetrics.stringWidth(truncated + "…", font, size) > max_w:
            truncated = truncated[:-1]
        truncated = (truncated.rstrip() + "…") if truncated else "…"
    c.drawString(x + padding, y_baseline, truncated)


# ---- Seasonal bars (span columns) ----

def _vertical_label(c, text, cx, cy, font, size, color, tracking=0.0):
    """Draw `text` rotated 90 degrees (reading bottom-to-top), centred on (cx, cy)."""
    w = pdfmetrics.stringWidth(text, font, size) + tracking * max(len(text) - 1, 0)
    c.saveState()
    c.translate(cx, cy)
    c.rotate(90)
    t = c.beginText(-w / 2, -size * 0.35)
    t.setFont(font, size)
    t.setFillColor(color)
    if tracking:
        t.setCharSpace(tracking)
    t.textLine(text)
    c.drawText(t)
    c.restoreState()


def _label_width(text, font, size, tracking):
    return pdfmetrics.stringWidth(text, font, size) + tracking * max(len(text) - 1, 0)


def _fit_label(text, font, size, tracking, avail):
    """Shrink then truncate a label until it fits `avail` points of bar length."""
    s = size
    while s > 5.5 and _label_width(text, font, s, tracking) > avail:
        s -= 0.5
    if _label_width(text, font, s, tracking) <= avail:
        return text, s
    out = text
    while out and _label_width(out + "\u2026", font, s, tracking) > avail:
        out = out[:-1]
    return ((out.rstrip() + "\u2026") if out else ""), s


def _draw_span_bands(c: rl_canvas.Canvas, layout: Layout, st: Style, sst: SpanStyle,
                     spans, page_rows: List[Tuple[date, float]]):
    """Draw each seasonal bar for the week rows on this page.

    page_rows is [(week_start, y_of_row_bottom)] in draw order. Rows on a page
    are contiguous, so a bar contributes one column of paint per page.

    The fill is a gradient: `low` stretches take the pale end, `high` stretches
    the deep end, blended over `ramp_days`. Intensity is a maximum over the high
    intervals, which is what makes high win wherever the two overlap.
    """
    if not spans or not page_rows or not layout.col_widths.get("spans"):
        return
    h = layout.size.row_height
    faces = _faces(st)
    x0 = layout.col_x["spans"]
    cw = sst.col_width
    strip = 1.0

    page_start = page_rows[0][0]
    page_end = page_rows[-1][0] + timedelta(days=6)

    def y_of(d: date, end_edge: bool = False):
        """Top edge of day `d` (or its bottom edge), or None if off this page."""
        for ws, yb in page_rows:
            if ws <= d <= ws + timedelta(days=6):
                di = (d - ws).days + (1 if end_edge else 0)
                return yb + h - (di / 7.0) * h
        return None

    for i, sp in enumerate(spans[:MAX_SPAN_COLUMNS]):
        if sp.end < page_start or sp.start > page_end:
            continue
        x = x0 + i * (cw + sst.gap)
        base = sp.color
        c_low = level_color(base, sst.fill_low)
        c_high = level_color(base, sst.fill_high)
        ink = shade(base, sst.ink_shade)
        accent = shade(base, 0.30)
        highs = [(a.toordinal(), b.toordinal()) for a, b in sp.highs]
        flat = abs(sst.fill_low - sst.fill_high) < 1e-6 and sst.taper_low >= 1.0

        def intensity(dayf: float) -> float:
            if not highs:
                return 0.0
            best = 0.0
            for a, b in highs:
                if a <= dayf <= b + 1:
                    return 1.0
                dist = (a - dayf) if dayf < a else (dayf - (b + 1))
                if sst.ramp_days > 0:
                    best = max(best, smoothstep(1.0 - dist / sst.ramp_days))
            return best

        # --- extent on this page, and the paint itself ---
        y_top = y_bot = None
        starts_here = ends_here = False
        for ws, yb in page_rows:
            we = ws + timedelta(days=6)
            if sp.end < ws or sp.start > we:
                continue
            top, bot = yb + h, yb
            if sp.start >= ws:
                top = yb + h - ((sp.start - ws).days / 7.0) * h
                starts_here = True
            if sp.end <= we:
                bot = yb + h - (((sp.end - ws).days + 1) / 7.0) * h
                ends_here = True
            y_top = top if y_top is None else max(y_top, top)
            y_bot = bot if y_bot is None else min(y_bot, bot)

            if flat and sst.radius:
                continue  # drawn in one rounded pass below
            yy = bot
            while yy < top - 1e-6:
                seg = min(strip, top - yy)
                frac = (yb + h - (yy + seg / 2)) / h          # 0 at row top, 1 at bottom
                t = intensity(ws.toordinal() + frac * 7.0)
                bw = cw * (sst.taper_low + (1 - sst.taper_low) * t)
                c.setFillColor(_hex(lerp_color(c_low, c_high, t)))
                c.rect(x + (cw - bw) / 2, yy, bw, seg + 0.35, stroke=0, fill=1)
                yy += seg

        if y_top is None or (y_top - y_bot) < 1:
            continue
        bh = y_top - y_bot

        if flat and sst.radius:
            c.setFillColor(_hex(c_low))
            c.setStrokeColor(_hex(accent))
            c.setLineWidth(sst.outline or 0.0)
            c.roundRect(x, y_bot, cw, bh, min(sst.radius, cw / 2),
                        stroke=1 if sst.outline else 0, fill=1)
        elif sst.outline:
            c.setStrokeColor(_hex(accent))
            c.setLineWidth(sst.outline)
            c.rect(x, y_bot, cw, bh, stroke=1, fill=0)

        if sst.spine:
            c.setFillColor(_hex(accent))
            c.rect(x + cw - sst.spine, y_bot, sst.spine, bh, stroke=0, fill=1)

        if sst.caps:
            c.setFillColor(_hex(accent))
            if starts_here:
                c.rect(x, y_top - sst.caps, cw, sst.caps, stroke=0, fill=1)
            if ends_here:
                c.rect(x, y_bot, cw, sst.caps, stroke=0, fill=1)

        # --- high-season core on this page: rules, dates, label anchor ---
        core_top = core_bot = None
        for a, b in sp.highs:
            if b < page_start or a > page_end or (a, b) == (sp.start, sp.end):
                continue
            ct = y_of(max(a, page_start))
            cb = y_of(min(b, page_end), end_edge=True)
            if ct is None or cb is None:
                continue
            core_top = ct if core_top is None else max(core_top, ct)
            core_bot = cb if core_bot is None else min(core_bot, cb)
            if sst.ticks:
                c.setFillColor(_hex(accent))
                if a >= page_start:
                    c.rect(x, ct - sst.ticks, cw, sst.ticks, stroke=0, fill=1)
                if b <= page_end:
                    c.rect(x, cb, cw, sst.ticks, stroke=0, fill=1)
            if sst.show_dates == "core":
                # Just inside the low stretch, so the date labels the rule
                # without landing on the deepest part of the bar. Skipped where
                # the season's edge is also the bar's edge — nothing to mark.
                d_size = 5.6
                fine = _hex(shade(base, 0.62))
                if a >= page_start and a > sp.start:
                    lbl = a.strftime("%-m/%-d")
                    _vertical_label(c, lbl, x + cw / 2,
                                    ct + 3 + pdfmetrics.stringWidth(lbl, faces["regular"], d_size) / 2,
                                    faces["regular"], d_size, fine)
                if b <= page_end and b < sp.end:
                    lbl = b.strftime("%-m/%-d")
                    _vertical_label(c, lbl, x + cw / 2,
                                    cb - 3 - pdfmetrics.stringWidth(lbl, faces["regular"], d_size) / 2,
                                    faces["regular"], d_size, fine)

        # --- dates at the ends of the whole extent ---
        pad = sst.caps + 3 if sst.caps else 3
        room_for_dates = bh - 2 * pad > 60
        if sst.show_dates == "extent" and room_for_dates:
            d_size = 5.6
            fine = _hex(shade(base, 0.62))
            if starts_here:
                lbl = sp.start.strftime("%-m/%-d")
                _vertical_label(c, lbl, x + cw / 2,
                                y_top - pad - pdfmetrics.stringWidth(lbl, faces["regular"], d_size) / 2,
                                faces["regular"], d_size, fine)
            if ends_here:
                lbl = sp.end.strftime("%-m/%-d")
                _vertical_label(c, lbl, x + cw / 2,
                                y_bot + pad + pdfmetrics.stringWidth(lbl, faces["regular"], d_size) / 2,
                                faces["regular"], d_size, fine)
            pad += 16

        # --- the description ---
        a_top, a_bot = y_top, y_bot
        if sst.label_anchor == "core" and core_top is not None and (core_top - core_bot) > 24:
            a_top, a_bot = core_top, core_bot
        font = faces["bold"]
        avail = max((a_top - a_bot) - 2 * pad - 4, 0)
        text, size = _fit_label(sp.name, font, sst.label_size, sst.label_tracking, avail)
        if not text:
            continue
        text_len = _label_width(text, font, size, sst.label_tracking)
        cy = (a_top - pad - text_len / 2) if sst.label == "top" else (a_top + a_bot) / 2
        if sst.label_chip:
            chip_w = cw - 2.5
            c.setFillColor(_hex(shade(base, 0.42)))
            c.roundRect(x + (cw - chip_w) / 2 - sst.spine / 2, cy - text_len / 2 - 4,
                        chip_w, text_len + 8, 2.5, stroke=0, fill=1)
            _vertical_label(c, text, x + (cw - sst.spine) / 2, cy, font, size,
                            white, sst.label_tracking)
        else:
            _vertical_label(c, text, x + cw / 2, cy, font, size, _hex(ink),
                            sst.label_tracking)


# ---- Public entry point ----

def render(
    week_grid: WeekGrid,
    events,
    *,
    output_path: str,
    palette: Palette,
    size: str = "small",
    title: Optional[str] = None,
    paper: str = "letter",
    orientation: str = "landscape",
    style: str = DEFAULT_STYLE,
    span_style: str = DEFAULT_SPAN_STYLE,
    **_ignored,
):
    st = get_style(style)
    sst = get_span_style(span_style)

    # Size profile
    size_profile = SIZE_PROFILES.get(size)
    if size_profile is None:
        raise ValueError(f"Unknown size {size!r}. Valid: {list(SIZE_PROFILES.keys())}")

    page_size = {"letter": LETTER, "a4": A4}.get(paper.lower())
    if page_size is None:
        raise ValueError(f"Unknown paper {paper!r}. Valid: letter, a4")
    page_size = landscape(page_size) if orientation == "landscape" else portrait(page_size)

    # Seasonal bars live in their own columns, never in the week grid. Bars
    # that fall entirely outside the rendered range are dropped *before* the
    # column cap, so an out-of-window season can't occupy a slot a visible one
    # needs.
    events, span_rows = partition_spans(list(events))
    grid_first = week_grid.weeks[0] if week_grid.weeks else week_grid.start_date
    grid_last = (week_grid.weeks[-1] + timedelta(days=6)) if week_grid.weeks else week_grid.end_date
    spans = [sp for sp in build_spans(span_rows)
             if not (sp.end < grid_first or sp.start > grid_last)]
    dropped_spans = max(len(spans) - MAX_SPAN_COLUMNS, 0)
    spans = assign_span_colors(spans[:MAX_SPAN_COLUMNS])
    span_w = (len(spans) * (sst.col_width + sst.gap) + sst.pad_right) if spans else 0.0

    # Assign colors to events (mutates to add .color)
    assign_colors(events, palette)

    page_w, page_h = page_size
    margin = 30
    layout = _compute_layout(page_w, page_h, margin, size_profile, st, span_w=span_w)

    if dropped_spans:
        print(f"warning: {dropped_spans} seasonal bar(s) beyond the {MAX_SPAN_COLUMNS}-column "
              f"limit were not drawn", file=sys.stderr)

    c = rl_canvas.Canvas(output_path, pagesize=page_size)
    c.setTitle(title or "Years Planner")

    # Effective title
    _title = title or "Years Planner"
    _subtitle = (
        f"Starting {week_grid.start_date.strftime('%b %d, %Y')} — "
        f"{week_grid.mode_description} (through {week_grid.end_date.strftime('%b %d, %Y')})"
    )

    # Paginate
    week_idx = 0
    page_num = 1
    while week_idx < len(week_grid.weeks):
        # Header/title (title only on page 1; column header on every page)
        if page_num == 1:
            top = page_h - margin
            bottom_of_title = _draw_title_block(c, layout, _title, _subtitle, top)
            header_top = bottom_of_title
        else:
            header_top = page_h - margin

        _draw_column_header(c, layout, st, header_top)
        row_top = header_top - size_profile.row_height

        # Draw as many week rows as fit above bottom margin
        page_rows: List[Tuple[date, float]] = []
        while week_idx < len(week_grid.weeks) and row_top - size_profile.row_height >= margin:
            y = row_top - size_profile.row_height
            week_start = week_grid.weeks[week_idx]
            prev = week_grid.weeks[week_idx - 1] if week_idx > 0 else None
            show_month_label = (prev is None or prev.month != week_start.month)
            _draw_week_row(c, layout, y, week_start, show_month_label, events, palette, st)
            page_rows.append((week_start, y))
            row_top = y
            week_idx += 1

        _draw_span_bands(c, layout, st, sst, spans, page_rows)

        # Footer: page numbers
        c.setFillColor(_hex("#888888"))
        c.setFont("Helvetica", 8)
        c.drawRightString(page_w - margin, margin / 2 + 2,
                          f"Page {page_num}")
        c.showPage()
        page_num += 1

    c.save()
