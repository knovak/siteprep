#!/usr/bin/env python3
"""
years-planner CLI entry point.

Assembles the time range, events, palette, and renderer, then produces the output file.

Example:
    python3 planner.py --events ../examples/sample_events.csv --output /tmp/planner.pdf
    python3 planner.py --months 6 --palette pastel --size normal --output /tmp/half.pdf
    python3 planner.py --calendar-year 2027 --format html --output /tmp/2027.html
"""

from __future__ import annotations

import argparse
import os
import sys
from datetime import date, datetime
from typing import Optional

# Make sibling modules importable whether invoked as a script or a module.
_HERE = os.path.dirname(os.path.abspath(__file__))
if _HERE not in sys.path:
    sys.path.insert(0, _HERE)

from events import parse_events_file, parse_events_text  # noqa: E402
from palettes import get_palette, PALETTES
from spanstyles import DEFAULT_SPAN_STYLE, SPAN_STYLES, span_style_names  # noqa: E402
from styles import DEFAULT_STYLE, STYLES, style_names  # noqa: E402
from renderers import get_renderer, supported_formats  # noqa: E402
from time_range import make_range  # noqa: E402


def _parse_date_arg(raw: str) -> date:
    try:
        return datetime.strptime(raw, "%Y-%m-%d").date()
    except ValueError:
        raise argparse.ArgumentTypeError(
            f"Invalid date {raw!r}. Use YYYY-MM-DD."
        )


def _infer_format(output_path: str) -> Optional[str]:
    ext = os.path.splitext(output_path)[1].lower().lstrip(".")
    return ext if ext in supported_formats() else None


def build_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(
        prog="planner",
        description="Generate a vertical week-by-week planner spanning up to one year.",
    )
    # Range
    p.add_argument("--start", type=_parse_date_arg, default=None,
                   help="Start date (YYYY-MM-DD). Default: today.")
    g = p.add_mutually_exclusive_group()
    g.add_argument("--months", type=int, default=None,
                   help="Number of rolling months from --start (default: 12).")
    g.add_argument("--weeks", type=int, default=None,
                   help="Fixed number of weeks (1-60).")
    g.add_argument("--calendar-year", type=int, default=None,
                   help="Render Jan 1 – Dec 31 of the given year.")

    # Events
    p.add_argument("--events", type=str, default=None,
                   help="Path to a CSV/TSV events file. If '-', read from stdin.")

    # Output
    p.add_argument("--output", type=str, default=None,
                   help="Output file path. Default: years-planner-YYYYMMDD with the selected extension")
    p.add_argument("--format", type=str, choices=supported_formats(), default=None,
                   help="Output format. Default: inferred from --output extension.")

    # Styling
    p.add_argument("--style", type=str, choices=style_names(), default=DEFAULT_STYLE,
                   help="Visual style (PDF only). "
                        + "; ".join(f"{n}: {STYLES[n].summary.split('.')[0]}" for n in style_names())
                        + f". Default: {DEFAULT_STYLE}")
    p.add_argument("--span-style", type=str, choices=span_style_names(),
                   default=DEFAULT_SPAN_STYLE,
                   help="Look of the left-hand span columns (PDF only). "
                        + "; ".join(f"{n}: {SPAN_STYLES[n].summary.split('.')[0]}"
                                    for n in span_style_names())
                        + f". Default: {DEFAULT_SPAN_STYLE}")
    p.add_argument("--palette", type=str, choices=list(PALETTES.keys()), default="light")
    p.add_argument("--size", type=str, choices=["normal", "small"], default="small")
    p.add_argument("--paper", type=str, choices=["letter", "a4"], default="letter",
                   help="(PDF only)")
    p.add_argument("--orientation", type=str, choices=["portrait", "landscape"], default="landscape",
                   help="(PDF only)")
    p.add_argument("--title", type=str, default=None)

    return p


def main(argv=None) -> int:
    args = build_parser().parse_args(argv)

    # Range
    grid = make_range(
        start=args.start,
        months=args.months,
        weeks=args.weeks,
        calendar_year=args.calendar_year,
    )

    # Events
    events = []
    if args.events:
        if args.events == "-":
            events = parse_events_text(sys.stdin.read())
        else:
            events = parse_events_file(args.events)

    # Output path + format
    output = args.output
    if output is None:
        today_tag = date.today().strftime("%Y%m%d")
        output = f"years-planner-{today_tag}.{args.format or 'pdf'}"
    fmt = args.format or _infer_format(output)
    if fmt is None:
        fmt = "pdf"
        # ensure extension matches
        base, ext = os.path.splitext(output)
        if not ext:
            output = base + ".pdf"

    # Render
    palette = get_palette(args.palette)
    render = get_renderer(fmt)
    render(
        grid,
        events,
        output_path=output,
        palette=palette,
        size=args.size,
        title=args.title,
        paper=args.paper,
        orientation=args.orientation,
        style=args.style,
        span_style=args.span_style,
    )

    style_note = f", style {args.style}" if fmt == "pdf" else ""
    print(f"Wrote {output}  ({grid.num_weeks} weeks, {grid.mode_description}, "
          f"{len(events)} events{style_note})")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
