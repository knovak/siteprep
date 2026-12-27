"""
Named visual styles for weeks-planner.

A Style is pure data: every visual decision the PDF renderer makes that isn't
geometry-from-content lives here. Adding a style is a data-only change — drop a
new entry into STYLES and it becomes available as `--style <name>` immediately.

Styles affect the PDF renderer only. The HTML renderer ignores them.

    fit     (default) - darker rules, weeks stretched to fill a single page
    quiet             - fit, plus pale bar fills with dark same-hue labels
    legacy            - the original look, preserved verbatim
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Dict, List

DEFAULT_STYLE = "fit"

# How a bar's real start/end edge is drawn. See _bar_path in renderers/pdf.py.
# Kept here so the CLI can list the choices without importing reportlab.
CAP_KINDS = ["pill", "none", "chevron", "cap", "hairline"]
DEFAULT_CAPS = "pill"


# ---- small color utilities, shared by the renderer ----

def _rgb(h: str):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))


def _hexstr(t) -> str:
    return "#" + "".join(f"{max(0, min(255, round(v * 255))):02x}" for v in t)


def _mix(h: str, other: str, amount: float) -> str:
    a, b = _rgb(h), _rgb(other)
    return _hexstr(tuple(x + (y - x) * amount for x, y in zip(a, b)))


def tint(h: str, amount: float = 0.76) -> str:
    """Move a color toward white. 0 = unchanged, 1 = white."""
    return _mix(h, "#ffffff", amount)


def shade(h: str, amount: float = 0.42) -> str:
    """Move a color toward black. 0 = unchanged, 1 = black."""
    return _mix(h, "#000000", amount)


@dataclass(frozen=True)
class Style:
    name: str
    summary: str

    # Grid and chrome
    grid_color: str = "#dde1e7"
    grid_width: float = 0.5
    week_rule_color: str = "#5b6675"
    week_rule_width: float = 0.0          # 0 disables the between-weeks rule
    header_bg: str = "#e9edf2"
    header_fg: str = "#4a5560"
    header_grid_color: str = "#c7cdd6"    # day-name header cells rule their own border

    # Date numerals
    date_font: str = "Helvetica"
    date_size: float = 8.5
    date_color: str = "#334050"

    # Bars
    fit_to_page: bool = False             # stretch weeks to fill one page when they fit
    bar_fill: str = "solid"               # "solid" | "tint"
    bar_stroke: float = 0.0               # outline width around each bar
    bar_radius: float = 3.0

    # Bar labels
    label_font: str = "Helvetica-Bold"
    label_size: float = 7.5               # base size; scaled up by fit_to_page
    label_color: str = "white"            # "white" | "shade" (dark version of the bar hue)


STYLES: Dict[str, Style] = {
    "fit": Style(
        name="fit",
        summary="Darker rules and weeks stretched to fill the page. Bars and labels "
                "scale with the cells.",
        grid_color="#97a1b0", grid_width=0.8,
        week_rule_color="#5b6675", week_rule_width=1.2,
        header_bg="#dbe1e9", header_fg="#2b3542", header_grid_color="#97a1b0",
        date_font="Helvetica-Bold", date_color="#1f2937",
        fit_to_page=True,
    ),
    "quiet": Style(
        name="quiet",
        summary="Fit to page, with bars filled in a pale tint of their hue and labelled "
                "in a dark shade of the same colour. Highest text contrast; reads in greyscale.",
        grid_color="#97a1b0", grid_width=0.8,
        week_rule_color="#5b6675", week_rule_width=1.2,
        header_bg="#dbe1e9", header_fg="#2b3542", header_grid_color="#97a1b0",
        date_font="Helvetica-Bold", date_color="#1f2937",
        fit_to_page=True, bar_fill="tint", bar_stroke=1.2, bar_radius=2.0,
        label_color="shade",
    ),
    "legacy": Style(
        name="legacy",
        summary="The original look: light grid, no week rules, solid bars with small "
                "white labels, fixed week height.",
    ),
}


def get_style(name: str) -> Style:
    try:
        return STYLES[name]
    except KeyError:
        raise ValueError(f"Unknown style {name!r}. Valid: {', '.join(style_names())}")


def style_names() -> List[str]:
    return sorted(STYLES.keys())
