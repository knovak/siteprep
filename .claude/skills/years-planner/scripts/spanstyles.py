"""
Seasonal bars: slim vertical bands to the LEFT of the Month column, one per
long-running block of time (a ski season, a trip). Rows are weeks, so the
vertical axis is time and a bar is just a rectangle from its first week to its
last. The description is set rotated 90 degrees so it fits the narrow bar.

A bar carries an *intensity* as well as an extent. Rows typed `low` give the
bar its full reach; rows typed `high` mark the core of the season inside it.
The fill is darker over the high stretch and dimmer over the low, blended
across a ramp so the change reads as a gradient rather than a seam. Where high
and low overlap, high wins — it is painted as a maximum, not a sum.

Colors are pastel and low-chroma on purpose: the label sits *inside* the bar,
so even the darkest stretch has to stay light enough for dark ink to read.

Evolution seam: a new look is a new entry in SPAN_STYLES (pure data).
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Dict, List

# Pastel, fairly neutral. Cycled in order, so the first two bars are always the
# rose / sage pair from the sketch.
SPAN_COLORS: List[str] = [
    "#f0cdd4",  # dusty rose
    "#cfe0cd",  # sage
    "#d3dcee",  # periwinkle
    "#efe3c8",  # sand
    "#ddd3e7",  # lilac
    "#cee1e5",  # mist
    "#f4d9b8",  # apricot
    "#c8e6dd",  # mint
]

MAX_SPAN_COLUMNS = 8


# -------------------- colour helpers --------------------

def _rgb(h: str):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))


def _hexstr(t) -> str:
    return "#" + "".join(f"{max(0, min(255, round(v * 255))):02x}" for v in t)


def level_color(base: str, level: float) -> str:
    """A lightness level of `base`: >0 mixes toward white, <0 toward black."""
    target = "#ffffff" if level >= 0 else "#000000"
    a, b = _rgb(base), _rgb(target)
    amt = abs(level)
    return _hexstr(tuple(x + (y - x) * amt for x, y in zip(a, b)))


def lerp_color(a: str, b: str, t: float) -> str:
    ra, rb = _rgb(a), _rgb(b)
    t = max(0.0, min(1.0, t))
    return _hexstr(tuple(x + (y - x) * t for x, y in zip(ra, rb)))


def smoothstep(t: float) -> float:
    t = max(0.0, min(1.0, t))
    return t * t * (3 - 2 * t)


# -------------------- styles --------------------

@dataclass(frozen=True)
class SpanStyle:
    name: str
    summary: str
    col_width: float = 19.0      # points per bar
    gap: float = 2.0             # blank paper between adjacent bars
    pad_right: float = 3.0       # blank paper before the Month column

    # Fill. A "level" is passed to level_color(): >0 lighter, <0 darker.
    fill_low: float = 0.74       # lightness over the low season
    fill_high: float = -0.05     # lightness over the high season
    ramp_days: float = 18.0      # blend length between the two; 0 = hard step

    # Shape
    taper_low: float = 1.0       # bar width over the low season, as a fraction
    outline: float = 0.0         # stroke width around the bar
    radius: float = 0.0          # corner radius
    spine: float = 0.0           # saturated bar on the inner edge
    caps: float = 0.0            # saturated bar across each end of the extent
    ticks: float = 0.0           # accent rule where the high season starts/ends

    # Label
    label: str = "center"        # "center" | "top"
    label_anchor: str = "extent"  # "extent" (whole bar) | "core" (high season)
    label_chip: bool = False     # label reversed out of a solid chip
    label_size: float = 9.0
    label_tracking: float = 1.2
    ink_shade: float = 0.78      # how far the label ink is darkened. High on
                                 # purpose: the description is set over a pastel
                                 # fill, and a mid-tone ink that reads on screen
                                 # goes muddy on a laser print.
    show_dates: str = ""         # "" | "extent" | "core"


SPAN_STYLES: Dict[str, SpanStyle] = {
    # ---- seasonal (high / low) ----
    "season": SpanStyle(
        name="season",
        summary="One continuous bar, dim over the low season and deep over the "
                "high, blended across three weeks. Label centred on the whole bar.",
        ramp_days=18, label_anchor="extent",
    ),
    "core": SpanStyle(
        name="core",
        summary="Same gradient, but the label sits in the high season where the "
                "colour is deepest, so the word marks the heart of the season.",
        ramp_days=18, label_anchor="core",
    ),
    "taper": SpanStyle(
        name="taper",
        summary="The bar narrows as the season fades, so strength reads as width "
                "as well as tint. Label in the high season.",
        ramp_days=18, taper_low=0.5, label_anchor="core",
    ),
    "plateau": SpanStyle(
        name="plateau",
        summary="Short five-day blends, so the high season reads as a distinct "
                "block with soft edges, ruled off at its exact first and last day.",
        fill_low=0.72, fill_high=-0.12, ramp_days=5, ticks=1.3,
        label_anchor="extent",
    ),

    # ---- pre-seasonal looks, kept: they ignore high/low and fill evenly ----
    "rail": SpanStyle(
        name="rail",
        summary="Flat pastel bar, no seasonal shading. The original solid look.",
        fill_low=0.0, fill_high=0.0, ramp_days=0, label_size=9,
    ),
    "capped": SpanStyle(
        name="capped",
        summary="Flat bar with a saturated cap across each end and the dates in "
                "fine type. No seasonal shading.",
        col_width=21, fill_low=0.25, fill_high=0.25, ramp_days=0, caps=2.8,
        label_size=8.5, label_tracking=1.0, show_dates="extent",
    ),
    "spine": SpanStyle(
        name="spine",
        summary="Pale wash with a saturated spine on the inner edge and the label "
                "in a chip at the top. No seasonal shading.",
        col_width=20, fill_low=0.55, fill_high=0.55, ramp_days=0, spine=3.4,
        label="top", label_chip=True, label_size=8, label_tracking=0.6,
    ),
    "outline": SpanStyle(
        name="outline",
        summary="Faint even tint inside a rounded outline. No seasonal shading.",
        fill_low=0.72, fill_high=0.72, ramp_days=0, outline=1.1, radius=5,
    ),
}

DEFAULT_SPAN_STYLE = "plateau"


def get_span_style(name: str) -> SpanStyle:
    try:
        return SPAN_STYLES[name]
    except KeyError:
        raise ValueError(f"Unknown span style {name!r}. Valid: {', '.join(sorted(SPAN_STYLES))}")


def span_style_names() -> List[str]:
    return sorted(SPAN_STYLES.keys())


def assign_span_colors(spans):
    """Attach .color to each seasonal bar, cycling SPAN_COLORS."""
    for i, s in enumerate(spans):
        s.color = SPAN_COLORS[i % len(SPAN_COLORS)]
    return spans
