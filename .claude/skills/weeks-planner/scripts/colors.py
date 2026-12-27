"""
Color grouping and palettes for weeks-planner bars.

Related events — those sharing the same first two whitespace-separated words
(case-insensitive) — get the same color. This is a "nice to have" feature the
user asked for: trips by the same travelers should look visually alike so a
chain like "Ana/Ben in Porto" → "Ana/Ben in Braga" → "Ana/Ben in Faro"
reads as one journey at a glance.

Evolution seam: change `group_key` to adjust what "related" means
(e.g. first three words, first token only, a manual tag column).
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from typing import Dict, Iterable, List, Optional

from events import Event


# -------------------- grouping --------------------

def group_key(description: str) -> str:
    """
    Normalize a description to a group key. Lowercase, collapse whitespace,
    keep the first two tokens. Single-word descriptions use that one word.

    Examples:
        "Ana/Ben in Porto"                -> "ana/ben in"
        "Ana/Ben in Braga"                -> "ana/ben in"
        "Cleo/Dev in Lapland"             -> "cleo/dev in"
        "Dev/Cleo in Oslo"                -> "dev/cleo in"   (different!)
        "Warsaw"                          -> "warsaw"
        "London?"                         -> "london?"
    """
    tokens = description.strip().lower().split()
    if not tokens:
        return ""
    return " ".join(tokens[:2])


# -------------------- palettes --------------------

@dataclass(frozen=True)
class Palette:
    name: str
    # Ordered list of bar fill colors. Text on top of these is white.
    colors: List[str]
    text_color: str = "#ffffff"


PALETTES: Dict[str, Palette] = {
    # Bright, clearly distinct hues — the default. Tuned so adjacent entries
    # in the list differ enough that accidental neighbors still look different.
    "bright": Palette(
        name="bright",
        colors=[
            "#3498db",  # blue
            "#e67e22",  # orange
            "#27ae60",  # green
            "#8e44ad",  # purple
            "#e74c3c",  # red
            "#16a085",  # teal
            "#f39c12",  # amber
            "#2c3e50",  # slate
            "#d35400",  # dark orange
            "#2980b9",  # deeper blue
            "#c0392b",  # deeper red
            "#1abc9c",  # mint
            "#9b59b6",  # lavender-purple
            "#7f8c8d",  # steel grey
        ],
    ),
    "muted": Palette(
        name="muted",
        colors=[
            "#4a6fa5", "#b5651d", "#6a994e", "#6b5b95",
            "#a94442", "#4f8a8b", "#c7882c", "#4d4d4d",
            "#8c5e58", "#5d737e", "#7a5980", "#566e3d",
        ],
    ),
    "warm": Palette(
        name="warm",
        colors=[
            "#e76f51", "#f4a261", "#e9c46a", "#b5651d",
            "#c0392b", "#d4a373", "#ad7a99", "#cc5500",
            "#a0522d", "#bf4342",
        ],
    ),
    "cool": Palette(
        name="cool",
        colors=[
            "#3498db", "#27ae60", "#16a085", "#2980b9",
            "#8e44ad", "#1abc9c", "#34495e", "#2c7873",
            "#5d737e", "#4a6fa5", "#6a994e",
        ],
    ),
}


# -------------------- color specs (the optional 'colors' column) --------------------
#
# An event row may carry a 4th column naming the colors it may use — a free-form
# list like "blue green", "orange/red", "purple, brown", or literal hex values.
# Each named color expands to a small ramp of shades; the ramps are interleaved
# so consecutive groups sharing a spec alternate hues ("blue green" gives
# blue, green, blue, green, … in progressively different shades) and stay
# tellable apart when they land in the same week.
#
# All shades are dark enough to carry white label text.

COLOR_SHADES: Dict[str, List[str]] = {
    "blue":   ["#2471a3", "#5499c7", "#1f618d", "#7fb3d5"],
    "green":  ["#27ae60", "#117a65", "#52be80", "#196f3d"],
    "teal":   ["#16a085", "#45b39d", "#0e6251", "#73c6b6"],
    "orange": ["#e67e22", "#d35400", "#f39c12", "#ba4a00"],
    "red":    ["#e74c3c", "#c0392b", "#922b21", "#cb4335"],
    "purple": ["#7d3c98", "#5b2c6f", "#9b59b6", "#633974"],
    "brown":  ["#8e5b2f", "#6e4b3a", "#a04b1e", "#b9770e"],
    "grey":   ["#5d6d7e", "#34495e", "#797d7f", "#909497"],
    "pink":   ["#c2185b", "#ad1457", "#d81b60", "#880e4f"],
    "yellow": ["#c8a415", "#b7950b", "#d4ac0d", "#9a7d0a"],
    "navy":   ["#1a5276", "#154360", "#21618c", "#2e86c1"],
    "olive":  ["#6a994e", "#4f772d", "#7f9c3f", "#3d5a26"],
}

# Spellings that map onto a base color name.
COLOR_ALIASES: Dict[str, str] = {
    "blues": "blue", "greens": "green", "reds": "red", "oranges": "orange",
    "purples": "purple", "browns": "brown", "gray": "grey", "greys": "grey",
    "grays": "grey", "violet": "purple", "lavender": "purple", "magenta": "pink",
    "cyan": "teal", "turquoise": "teal", "aqua": "teal", "amber": "orange",
    "maroon": "red", "crimson": "red", "tan": "brown", "gold": "yellow",
    # Family shorthands kept for older event files.
    "cool": "blue teal", "warm": "orange red",
}

# Words to drop when reading a spec ("blue and green", "purple or brown").
_SPEC_NOISE = {"and", "or", "colors", "color", "colours", "colour"}

_HEX_RE = re.compile(r"^#?[0-9a-fA-F]{6}$")


def parse_color_spec(spec: str) -> List[str]:
    """
    Turn a free-form colors cell into an ordered ramp of hex colors.

        "blue green"    -> blue1, green1, blue2, green2, …
        "orange-red"    -> orange1, red1, orange2, red2, …
        "#ff0000, blue" -> #ff0000, blue1, blue2, …

    Returns [] if nothing in the spec is recognisable, so the caller can fall
    back to the default palette.
    """
    if not spec:
        return []
    tokens = [t for t in re.split(r"[\s,/|+&–—-]+", spec.strip().lower()) if t]
    ramps: List[List[str]] = []
    for tok in tokens:
        if tok in _SPEC_NOISE:
            continue
        if _HEX_RE.match(tok):
            ramps.append(["#" + tok.lstrip("#")])
            continue
        name = tok if tok in COLOR_SHADES else COLOR_ALIASES.get(tok, "")
        if not name:
            continue
        for part in name.split():  # aliases may expand to several base colors
            if part in COLOR_SHADES:
                ramps.append(list(COLOR_SHADES[part]))
    if not ramps:
        return []

    # Interleave: one shade from each named color, then the next shade, …
    out: List[str] = []
    depth = max(len(r) for r in ramps)
    for i in range(depth):
        for r in ramps:
            if i < len(r):
                out.append(r[i])
    return out


def get_palette(name: str) -> Palette:
    try:
        return PALETTES[name]
    except KeyError:
        valid = ", ".join(PALETTES)
        raise ValueError(f"Unknown palette {name!r}. Valid: {valid}")


# -------------------- assignment --------------------

def assign_colors(events: Iterable[Event], palette: Palette) -> Dict[str, str]:
    """
    Attach a `.color` and `.group_key` to each event, and return the
    group_key → color map (useful for a legend, if a future renderer wants one).

    Groups are ordered by first-appearance in the events sequence, so the
    assignment is deterministic for a given input order.
    """
    mapping: Dict[str, str] = {}
    next_idx = 0
    spec_ramps: Dict[str, List[str]] = {}
    spec_cursor: Dict[str, int] = {}
    for ev in events:
        key = group_key(ev.name)
        ev.group_key = key
        if key not in mapping:
            spec = " ".join(str(getattr(ev, "tag", "")).strip().lower().split())
            if spec not in spec_ramps:
                spec_ramps[spec] = parse_color_spec(spec)
            ramp = spec_ramps[spec]
            if ramp:
                i = spec_cursor.get(spec, 0)
                mapping[key] = ramp[i % len(ramp)]
                spec_cursor[spec] = i + 1
            else:
                mapping[key] = palette.colors[next_idx % len(palette.colors)]
                next_idx += 1
        ev.color = mapping[key]
    return mapping
