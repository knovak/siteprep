"""
CLI entry point for the weeks-planner skill.

    python3 scripts/planner.py --events events.tsv --output weeks.pdf

See SKILL.md / README.md for the full reference. All heavy lifting lives in
sibling modules:

    events.py   - parsing
    colors.py   - palettes + first-two-words color grouping
    layout.py   - week grid, row assignment, bar segmentation
    renderers/  - pdf, html
"""

from __future__ import annotations

import argparse
import os
import sys
from datetime import date, datetime, timedelta
from typing import Optional

# Make sibling modules importable when invoked as a script.
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from colors import assign_colors, get_palette, PALETTES  # noqa: E402
from events import parse_events_file, parse_events_text  # noqa: E402
from layout import build as build_layout  # noqa: E402
from renderers import get_renderer, supported_formats  # noqa: E402
from styles import CAP_KINDS, DEFAULT_CAPS, DEFAULT_STYLE, STYLES, style_names  # noqa: E402


def _parse_iso(s: str) -> Optional[date]:
    if not s:
        return None
    return datetime.strptime(s, "%Y-%m-%d").date()


def _parse_cutoff(s: Optional[str]) -> Optional[date]:
    """'today' / 'tomorrow' / 'YYYY-MM-DD' -> date."""
    if not s:
        return None
    key = s.strip().lower()
    if key == "today":
        return date.today()
    if key == "tomorrow":
        return date.today() + timedelta(days=1)
    return _parse_iso(s)


def _infer_format(path: str, override: Optional[str]) -> str:
    if override:
        return override
    ext = os.path.splitext(path)[1].lstrip(".").lower()
    if ext in supported_formats():
        return ext
    return "pdf"


def _default_output_name(fmt: str) -> str:
    return f"weeks-planner-{date.today().strftime('%Y%m%d')}.{fmt}"


def main(argv=None):
    ap = argparse.ArgumentParser(
        description="Render a traditional 7-days-wide calendar with colored bars across days "
                    "for each event in the input table."
    )
    ap.add_argument("--events", help="Path to events file (- for stdin)")
    ap.add_argument("--output", help="Output file path (default: weeks-planner-YYYYMMDD with the selected extension)")
    ap.add_argument("--format", choices=supported_formats(), help="Force output format")

    ap.add_argument("--from-date", dest="from_date",
                    help="Cutoff: YYYY-MM-DD, 'today' or 'tomorrow'. Events that END before this "
                         "date are dropped and the calendar starts on this date's week.")
    ap.add_argument("--start", type=_parse_iso, help="Force start date YYYY-MM-DD (rounded back to Sunday)")
    ap.add_argument("--end", type=_parse_iso, help="Force end date YYYY-MM-DD (rounded forward to Saturday)")
    ap.add_argument("--pad-weeks", type=int, default=0, help="Blank weeks of padding on each side")

    ap.add_argument("--min-rows", type=int, default=3, help="Minimum bar rows per week")
    ap.add_argument("--max-rows", type=int, default=None, help="Cap on bar rows per week")
    ap.add_argument("--packing", choices=["tight", "loose"], default="tight",
                    help="tight (default): back-to-back events share a bar row, since "
                         "their bars meet mid-cell on the shared day and never overlap. "
                         "loose: any shared day pushes the later event to its own row.")
    ap.add_argument("--bar-gap", type=float, default=3.0, help="Gap between adjacent bars (PDF points / HTML ~px)")

    ap.add_argument("--style", choices=style_names(), default=DEFAULT_STYLE,
                    help="Visual style (PDF only). "
                         + "; ".join(f"{n}: {STYLES[n].summary.split('.')[0]}" for n in style_names())
                         + f". Default: {DEFAULT_STYLE}")
    ap.add_argument("--caps", choices=CAP_KINDS, default=DEFAULT_CAPS,
                    help="How a bar's real start/end edge is drawn (PDF only). "
                         "pill: semicircular ends (default) — keeps back-to-back bars "
                         "tellable apart under tight packing. none: the original rounded "
                         "corners. chevron: pointed end, notched start. cap: a darker "
                         "block at each end. hairline: a pale rule just inside each end. "
                         "An edge that continues into the next week is never capped.")
    ap.add_argument("--palette", choices=sorted(PALETTES.keys()), default="bright", help="Color palette")
    ap.add_argument("--paper", choices=["letter", "a4"], default="letter", help="PDF paper size")
    ap.add_argument("--orientation", choices=["portrait", "landscape"], default="portrait", help="PDF orientation")
    ap.add_argument("--title", help="Page title")

    args = ap.parse_args(argv)

    # Load events
    if args.events == "-":
        text = sys.stdin.read()
        events = parse_events_text(text)
    elif args.events:
        events = parse_events_file(args.events)
    else:
        events = []

    # Cutoff — drop everything already finished, and pin the calendar's start.
    cutoff = _parse_cutoff(args.from_date)
    if cutoff is not None:
        events = [e for e in events if e.end >= cutoff]
        if args.start is None:
            args.start = cutoff

    # Colors first — layout captures event.color into each Segment.
    palette = get_palette(args.palette)
    assign_colors(events, palette)

    # Build layout (weeks, rows, segments)
    layout = build_layout(
        events,
        start_override=args.start,
        end_override=args.end,
        pad_weeks=args.pad_weeks,
        min_rows=args.min_rows,
        max_rows=args.max_rows,
        packing=args.packing,
    )

    # Render
    if args.output is None:
        args.output = _default_output_name(args.format or "pdf")
    fmt = _infer_format(args.output, args.format)
    renderer = get_renderer(fmt)
    renderer(
        layout,
        output_path=args.output,
        palette=palette,
        title=args.title,
        bar_gap=args.bar_gap,
        paper=args.paper,
        orientation=args.orientation,
        style=args.style,
        caps=args.caps,
    )

    style_note = f", style {args.style}" if fmt == "pdf" else ""
    print(f"Wrote {args.output} ({fmt}, {len(layout.weeks)} weeks, {len(events)} events, "
          f"{layout.row_count} rows/week{style_note})")


if __name__ == "__main__":
    main()
