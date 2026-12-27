"""
PDF renderer for weeks-planner.

Draws a 7-column calendar grid (Sun..Sat) with bars overlaid across days:
    - date number in the top-left of each day cell
    - month name on the cell that holds the 1st of a month
    - each Segment drawn as a bar from mid(start day) to mid(end day)
      (with bar_gap/2 trimmed off at the real event start/end), its real
      start/end edges shaped by `caps` (default: pill)
    - label drawn inside the widest segment; truncated with an ellipsis if too narrow

Every visual decision comes from a Style (see styles.py) so alternative looks are
data, not code. `--style legacy` reproduces the original output exactly.

No external deps beyond reportlab.
"""

from __future__ import annotations

import os
import sys
from dataclasses import dataclass, replace
from datetime import date, timedelta
from typing import Optional

from reportlab.lib.colors import HexColor, black, white
from reportlab.lib.pagesizes import A4, LETTER, landscape, portrait
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfgen import canvas as rl_canvas

# Package-parent on path so we can import events/layout/colors/styles as flat modules.
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from colors import Palette  # noqa: E402
from layout import Layout, Segment  # noqa: E402
from styles import CAP_KINDS, DEFAULT_CAPS, DEFAULT_STYLE, Style, get_style, shade, tint  # noqa: E402


DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
MONTH_NAMES = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
]

# Base geometry, before any style scaling.
TITLE_H = 30.0
HEADER_H = 18.0
DATE_STRIP_H = 14.0
BAR_ROW_H = 15.0
BAR_HEIGHT = 12.0


@dataclass
class _Geom:
    page_w: float
    page_h: float
    margin: float
    usable_w: float
    usable_h: float
    day_col_w: float

    title_h: float
    header_h: float
    date_strip_h: float
    bar_row_h: float
    bar_height: float
    bar_gap: float
    row_count: int
    week_h: float
    label_size: float


def _compute_geom(page_w, page_h, margin, row_count, bar_gap, st: Style, n_weeks: int) -> _Geom:
    usable_w = page_w - 2 * margin
    usable_h = page_h - 2 * margin

    date_strip_h, bar_row_h, bar_height = DATE_STRIP_H, BAR_ROW_H, BAR_HEIGHT
    label_size = st.label_size

    if st.fit_to_page and n_weeks:
        # Only stretch when the whole range already fits on page 1 — a multi-page
        # calendar keeps natural sizing so pages stay consistent with each other.
        avail = usable_h - st_title_h(st) - HEADER_H
        natural = date_strip_h + row_count * bar_row_h
        if n_weeks * natural <= avail:
            target = avail / n_weeks
            k = min(target / natural, 2.6)
            date_strip_h *= min(k, 1.6)
            bar_row_h = (target - date_strip_h) / row_count
            bar_height = max(9.0, bar_row_h - max(3.0, 3.0 * min(k, 2.0)))
            label_size = min(13.5, max(7.5, 7.5 * (bar_height / BAR_HEIGHT) ** 0.85))

    return _Geom(
        page_w=page_w,
        page_h=page_h,
        margin=margin,
        usable_w=usable_w,
        usable_h=usable_h,
        day_col_w=usable_w / 7,
        title_h=TITLE_H,
        header_h=HEADER_H,
        date_strip_h=date_strip_h,
        bar_row_h=bar_row_h,
        bar_height=bar_height,
        bar_gap=bar_gap,
        row_count=row_count,
        week_h=date_strip_h + row_count * bar_row_h,
        label_size=label_size,
    )


def st_title_h(st: Style) -> float:
    """Vertical space the title banner claims on page 1."""
    return TITLE_H


def _hex(s: str):
    return HexColor(s)


def _draw_title_bar(c, g: _Geom, st: Style, title: str, subtitle: str, top_y: float) -> float:
    x = g.margin
    y = top_y - g.title_h
    w = g.usable_w
    c.setFillColor(_hex("#f0f2f5"))
    c.rect(x, y, w, g.title_h, stroke=0, fill=1)
    c.setFillColor(_hex("#1f2d3d"))
    c.setFont("Helvetica-Bold", 13)
    c.drawCentredString(x + w / 2, y + g.title_h - 13, title)
    c.setFillColor(_hex("#667083"))
    c.setFont("Helvetica", 8.5)
    c.drawCentredString(x + w / 2, y + g.title_h - 24, subtitle)
    return y  # bottom of title banner


def _draw_day_header(c, g: _Geom, st: Style, top_y: float) -> float:
    y = top_y - g.header_h
    for i, name in enumerate(DAY_NAMES):
        cx = g.margin + i * g.day_col_w
        c.setFillColor(_hex(st.header_bg))
        c.rect(cx, y, g.day_col_w, g.header_h, stroke=0, fill=1)
        c.setStrokeColor(_hex(st.header_grid_color))
        c.setLineWidth(st.grid_width)
        c.rect(cx, y, g.day_col_w, g.header_h, stroke=1, fill=0)
        c.setFillColor(_hex(st.header_fg))
        c.setFont("Helvetica-Bold", 9)
        c.drawCentredString(cx + g.day_col_w / 2, y + g.header_h - 11, name)
    return y  # bottom of header


def _truncate_to_width(text: str, font: str, size: float, max_w: float) -> str:
    if pdfmetrics.stringWidth(text, font, size) <= max_w:
        return text
    s = text
    while s and pdfmetrics.stringWidth(s + "…", font, size) > max_w:
        s = s[:-1]
    return (s.rstrip() + "…") if s else ""


def _draw_week_row(
    c: rl_canvas.Canvas,
    g: _Geom,
    st: Style,
    y_top: float,
    week_start: date,
    segments,
    palette: Palette,
    show_month_on_first_cell: bool = False,
    caps: str = DEFAULT_CAPS,
):
    """Draw one week's row. `y_top` is the top of the week row; we fill downward."""
    y_bottom = y_top - g.week_h

    for i in range(7):
        d = week_start + timedelta(days=i)
        cx = g.margin + i * g.day_col_w

        c.setFillColor(white)
        c.rect(cx, y_bottom, g.day_col_w, g.week_h, stroke=0, fill=1)
        c.setStrokeColor(_hex(st.grid_color))
        c.setLineWidth(st.grid_width)
        c.rect(cx, y_bottom, g.day_col_w, g.week_h, stroke=1, fill=0)

        is_first_of_month = (d.day == 1)
        is_first_of_week = (i == 0)
        is_first_of_page = (i == 0 and show_month_on_first_cell)
        if is_first_of_month or is_first_of_page or is_first_of_week:
            label = f"{MONTH_NAMES[d.month - 1]} {d.day}"
        else:
            label = str(d.day)

        c.setFillColor(_hex(st.date_color))
        c.setFont("Helvetica-Bold" if is_first_of_month else st.date_font, st.date_size)
        c.drawString(cx + 4, y_top - st.date_size - 1.5, label)

    if st.week_rule_width:
        c.setStrokeColor(_hex(st.week_rule_color))
        c.setLineWidth(st.week_rule_width)
        c.line(g.margin, y_bottom, g.margin + g.usable_w, y_bottom)

    for seg in segments:
        _draw_segment(c, g, st, y_top, seg, caps=caps)



# ---------------- bar end caps ----------------
# Each bar end is drawn one of several ways. Only REAL event start/end edges get
# a cap; an edge that continues into the next week stays square so the bar reads
# as one thing across the week break.
#
#   none     square-ish rounded corners (current look)
#   pill     semicircular ends
#   chevron  right end points, left end notched to match
#   cap      current shape plus a darker block at each real end
#   hairline current shape plus a pale rule just inside each real end

def _bar_path(c, x0, x1, y, h, left_kind, right_kind, radius):
    # Every end treatment is clamped to half the bar's WIDTH as well as half its
    # height. Without that, a bar narrower than it is tall (a short event on a
    # stretched single-week page) turns its two semicircles into overlapping
    # lobes instead of a stadium.
    w = max(x1 - x0, 0.1)
    r = min(radius, h / 2, w / 2)
    half = min(h / 2, w / 2)
    yb, yt = y, y + h
    cy = y + h / 2
    e_chev = min(h / 2 * 0.9, w * 0.4)

    p = c.beginPath()

    # --- start at the left end, bottom, then run right along the bottom ---
    if left_kind == "pill":
        p.moveTo(x0 + half, yb)
    elif left_kind == "chevron":
        p.moveTo(x0, yb)
    elif left_kind == "square":
        p.moveTo(x0, yb)
    else:  # rounded corners
        p.moveTo(x0 + r, yb)

    # --- right end ---
    if right_kind == "pill":
        p.lineTo(x1 - half, yb)
        p.arcTo(x1 - 2 * half, yb, x1, yt, -90, 180)
    elif right_kind == "chevron":
        p.lineTo(x1 - e_chev, yb)
        p.lineTo(x1, cy)
        p.lineTo(x1 - e_chev, yt)
    elif right_kind == "square":
        p.lineTo(x1, yb)
        p.lineTo(x1, yt)
    else:
        p.lineTo(x1 - r, yb)
        p.arcTo(x1 - 2 * r, yb, x1, yb + 2 * r, -90, 90)
        p.lineTo(x1, yt - r)
        p.arcTo(x1 - 2 * r, yt - 2 * r, x1, yt, 0, 90)

    # --- left end (coming back along the top) ---
    if left_kind == "pill":
        p.lineTo(x0 + half, yt)
        p.arcTo(x0, yb, x0 + 2 * half, yt, 90, 180)
    elif left_kind == "chevron":
        p.lineTo(x0 + e_chev, yt)
        p.lineTo(x0, yt)
        p.lineTo(x0 + e_chev, cy)
        p.lineTo(x0, yb)
    elif left_kind == "square":
        p.lineTo(x0, yt)
        p.lineTo(x0, yb)
    else:
        p.lineTo(x0 + r, yt)
        p.arcTo(x0, yt - 2 * r, x0 + 2 * r, yt, 90, 90)
        p.lineTo(x0, yb + r)
        p.arcTo(x0, yb, x0 + 2 * r, yb + 2 * r, 180, 90)

    p.close()
    return p


def _label_inset(kind, h):
    if kind == "pill":
        # Text sits near the centerline. Tall fitted bars must leave room
        # for the label even when a single day is narrower than the bar height.
        return min(h * 0.42, 5.0)
    if kind == "chevron":
        return min(h * 0.9, 8.0) * 0.7
    if kind in ("cap", "hairline"):
        return 4.0
    return 0.0


def _draw_segment(c: rl_canvas.Canvas, g: _Geom, st: Style, y_top: float, seg: Segment, caps: str = DEFAULT_CAPS):
    left_cell_x = g.margin + seg.day_start * g.day_col_w
    right_cell_x = g.margin + seg.day_end * g.day_col_w  # left edge of end day cell
    left_cell_center = left_cell_x + g.day_col_w / 2
    right_cell_center = right_cell_x + g.day_col_w / 2

    # A one-day event fills its whole day cell rather than collapsing to a
    # zero-width mid-to-mid bar.
    single_day = seg.is_event_start and seg.is_event_end and seg.day_start == seg.day_end

    if single_day:
        x_left = left_cell_x + g.bar_gap / 2
        x_right = right_cell_x + g.day_col_w - g.bar_gap / 2
    else:
        if seg.is_event_start:
            x_left = left_cell_center + g.bar_gap / 2
        else:
            x_left = left_cell_x  # continues from previous week

        if seg.is_event_end:
            x_right = right_cell_center - g.bar_gap / 2
        else:
            x_right = right_cell_x + g.day_col_w  # continues into next week

    if x_right <= x_left:
        x_right = x_left + 1

    # row 0 is topmost row inside the week (just under the date strip).
    row_top = y_top - g.date_strip_h - seg.row * g.bar_row_h
    bar_pad = (g.bar_row_h - g.bar_height) / 2
    bar_y = row_top - g.bar_row_h + bar_pad
    bar_h = g.bar_height

    base = seg.event_color
    fill = tint(base) if st.bar_fill == "tint" else base
    radius = min(st.bar_radius, bar_h / 2)

    # Cap kind per end: only a REAL event edge is capped; a week-continuation
    # edge stays square so the bar reads as continuing.
    shape = caps if caps in ("pill", "chevron") else "round"
    left_kind = shape if seg.is_event_start else "square"
    right_kind = shape if seg.is_event_end else "square"
    if single_day:
        left_kind = right_kind = shape

    path = _bar_path(c, x_left, x_right, bar_y, bar_h, left_kind, right_kind, radius)

    c.setFillColor(_hex(fill))
    if st.bar_stroke:
        c.setStrokeColor(_hex(shade(base, 0.30)))
        c.setLineWidth(st.bar_stroke)
        c.drawPath(path, stroke=1, fill=1)
    else:
        c.setStrokeColor(_hex(fill))
        c.drawPath(path, stroke=0, fill=1)

    # Decorated ends draw inside the bar shape.
    if caps in ("cap", "hairline") and (seg.is_event_start or seg.is_event_end):
        c.saveState()
        c.clipPath(path, stroke=0, fill=0)
        if caps == "cap":
            cw = 3.2
            c.setFillColor(_hex(shade(base, 0.42)))
            if seg.is_event_start:
                c.rect(x_left, bar_y, cw, bar_h, stroke=0, fill=1)
            if seg.is_event_end:
                c.rect(x_right - cw, bar_y, cw, bar_h, stroke=0, fill=1)
        else:
            cw = 1.6
            c.setFillColor(_hex("#ffffff"))
            if seg.is_event_start:
                c.rect(x_left, bar_y, cw, bar_h, stroke=0, fill=1)
            if seg.is_event_end:
                c.rect(x_right - cw, bar_y, cw, bar_h, stroke=0, fill=1)
        c.restoreState()

    if not seg.is_label_segment:
        return

    font = st.label_font
    font_size = g.label_size
    inset = _label_inset(caps, bar_h) if seg.is_event_start else 0.0
    available = x_right - x_left - 6 - inset
    if seg.is_event_end:
        available -= _label_inset(caps, bar_h)
    if st.fit_to_page:
        width = pdfmetrics.stringWidth(seg.event_name, font, font_size)
        if width > available and width > 0:
            font_size = max(7.5, font_size * available / width)
    text = _truncate_to_width(seg.event_name, font, font_size, available + 0.001)
    if not text:
        return
    ink = _hex(shade(base, 0.58)) if st.label_color == "shade" else white
    c.setFillColor(ink)
    c.setFont(font, font_size)
    c.drawString(x_left + 3 + inset, bar_y + bar_h / 2 - font_size * 0.35, text)


def render(
    layout: Layout,
    *,
    output_path: str,
    palette: Palette,
    title: Optional[str] = None,
    bar_gap: float = 3.0,
    paper: str = "letter",
    orientation: str = "portrait",
    style: str = DEFAULT_STYLE,
    caps: str = DEFAULT_CAPS,
    **_ignored,
):
    st = get_style(style)

    page_size = {"letter": LETTER, "a4": A4}.get(paper.lower())
    if page_size is None:
        raise ValueError(f"Unknown paper {paper!r}. Valid: letter, a4")
    page_size = landscape(page_size) if orientation == "landscape" else portrait(page_size)

    page_w, page_h = page_size
    margin = 36

    g = _compute_geom(page_w, page_h, margin, layout.row_count, bar_gap, st, len(layout.weeks))

    c = rl_canvas.Canvas(output_path, pagesize=page_size)
    c.setTitle(title or "Weeks Planner")

    if layout.weeks:
        start = layout.weeks[0]
        end = layout.weeks[-1] + timedelta(days=6)
        subtitle = (
            f"{MONTH_NAMES[start.month - 1]} {start.day}, {start.year} – "
            f"{MONTH_NAMES[end.month - 1]} {end.day}, {end.year}"
        )
    else:
        subtitle = ""
    _title = title or "Weeks Planner"

    week_idx = 0
    first_row = 0
    page_num = 1
    while week_idx < len(layout.weeks):
        top = page_h - margin

        if page_num == 1:
            top = _draw_title_bar(c, g, st, _title, subtitle, top)

        top = _draw_day_header(c, g, st, top)

        first_on_page = True
        while week_idx < len(layout.weeks):
            # Move a normal week intact. If a week exceeds a fresh page,
            # repeat its dates and continue with the remaining rows.
            capacity = int((top - margin + 0.75 - g.date_strip_h) // g.bar_row_h)
            if not first_on_page and capacity < g.row_count:
                break
            if capacity < 1:
                raise ValueError("Paper too small for one planner row")
            week_start = layout.weeks[week_idx]
            segs = layout.segments_for_week(week_start)
            rows = g.row_count
            if rows > capacity or first_row:
                # The global row count may come from a different busy week.
                rows = max((seg.row + 1 for seg in segs), default=1)
            end_row = min(first_row + capacity, rows)
            count = end_row - first_row
            page_geom = replace(g, row_count=count, week_h=g.date_strip_h + count * g.bar_row_h)
            visible = [replace(seg, row=seg.row - first_row) for seg in segs
                       if first_row <= seg.row < end_row]
            _draw_week_row(c, page_geom, st, top, week_start, visible, palette,
                           show_month_on_first_cell=first_on_page, caps=caps)
            top -= page_geom.week_h
            if end_row < rows:
                first_row = end_row
                break
            first_row = 0
            week_idx += 1
            first_on_page = False

        c.setFillColor(_hex("#98a2b3"))
        c.setFont("Helvetica", 7.5)
        c.drawRightString(page_w - margin, margin / 2 + 2, f"Page {page_num}")

        c.showPage()
        page_num += 1

    c.save()
