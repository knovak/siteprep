"""
Named visual styles for years-planner.

A Style is pure data: every visual decision the PDF renderer makes that isn't
geometry-from-content lives here. Adding a style is a data-only change — drop a
new entry into STYLES and it becomes available as `--style <name>` immediately.

Styles affect the PDF renderer only. The HTML renderer ignores them.

    legible   (default) - underline marks for 'others', wider events column,
                          larger condensed type, optional events named in colour
    underline           - underline marks, condensed bold names, darker grid
    legacy              - the original look, preserved verbatim

The central problem these solve: the original draws an 'others' event as a
nested border *inside* the day cell. A border competes with the cell's own
stroke and vanishes entirely once the cell carries a firm/soft fill. Both new
styles move the mark to a region of its own — a bar hugging the bottom edge,
split horizontally when several optional events coincide.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Dict, List, Optional

DEFAULT_STYLE = "legible"

# Condensed faces buy roughly 15% more characters per inch at the same optical
# weight, which is what a one-line events column needs. Resolved at import time
# by the renderer, which falls back to Helvetica when the files are absent.
CONDENSED_FONT_DIR = "/usr/share/fonts/truetype/dejavu"
CONDENSED_FACES = {
    "Cond": "DejaVuSansCondensed.ttf",
    "Cond-Bold": "DejaVuSansCondensed-Bold.ttf",
    "Cond-Obl": "DejaVuSansCondensed-Oblique.ttf",
}


def _rgb(h: str):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))


def _hexstr(t) -> str:
    return "#" + "".join(f"{max(0, min(255, round(v * 255))):02x}" for v in t)


def _mix(h: str, other: str, amount: float) -> str:
    a, b = _rgb(h), _rgb(other)
    return _hexstr(tuple(x + (y - x) * amount for x, y in zip(a, b)))


def tint(h: str, amount: float = 0.80) -> str:
    return _mix(h, "#ffffff", amount)


def shade(h: str, amount: float = 0.40) -> str:
    return _mix(h, "#000000", amount)


@dataclass(frozen=True)
class Style:
    name: str
    summary: str

    # How an 'others' (optional) event marks its day cell.
    others_mode: str = "border"           # "border" (legacy) | "underline"

    # Typography. "condensed" resolves to DejaVu Sans Condensed when available.
    font_family: str = "helvetica"        # "helvetica" | "condensed"
    # None means "inherit from the --size profile", which is what legacy does.
    event_size: Optional[float] = None
    others_size: Optional[float] = None
    others_line_gap: float = 1.0          # baseline gap for the stacked second line
    name_color: str = "#2c3e50"
    others_name_color: str = "#666666"
    others_name_in_own_color: bool = False
    bold_event_names: bool = False
    bold_day_numbers: bool = False

    # Grid
    grid_color: str = "#dddddd"
    grid_width: float = 0.4
    header_rule_color: str = "#cccccc"

    # Column widths: points taken from the 7 day columns and given to Events.
    events_col_bump: float = 0.0


STYLES: Dict[str, Style] = {
    "legible": Style(
        name="legible",
        summary="Underline marks for optional events, a wider events column, larger "
                "condensed type, and optional events named in their own colour.",
        others_mode="underline",
        font_family="condensed",
        event_size=9.5, others_size=8.5, others_line_gap=0.5,
        name_color="#0f172a", others_name_in_own_color=True,
        bold_event_names=True, bold_day_numbers=True,
        grid_color="#a5adb8", grid_width=0.7, header_rule_color="#8d959e",
        events_col_bump=52,
    ),
    "underline": Style(
        name="underline",
        summary="Underline marks for optional events, with condensed bold names and a "
                "darker grid. Column widths unchanged from legacy.",
        others_mode="underline",
        font_family="condensed",
        event_size=8.5, others_size=7.5, others_line_gap=0.5,
        name_color="#16212e",
        bold_event_names=True, bold_day_numbers=True,
        grid_color="#b3bac2", grid_width=0.6, header_rule_color="#8d959e",
    ),
    "legacy": Style(
        name="legacy",
        summary="The original look: nested colour borders for optional events, "
                "Helvetica names, light grid.",
    ),
}


def get_style(name: str) -> Style:
    try:
        return STYLES[name]
    except KeyError:
        raise ValueError(f"Unknown style {name!r}. Valid: {', '.join(style_names())}")


def style_names() -> List[str]:
    return sorted(STYLES.keys())
