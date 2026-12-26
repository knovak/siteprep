"""
Named color palettes, mirroring the original artifact.

A palette assigns colors to `firm` and `soft` event types (filled backgrounds)
and `others` (colored borders). Adding a new palette is a data-only change.

Evolution seam: drop a new entry into PALETTES. No renderer changes required
as long as the shape matches `Palette`.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Dict, List


@dataclass(frozen=True)
class Palette:
    firm: List[str]
    soft: List[str]
    others: List[str]
    text_color: str    # "white" or "black" — for contrast on filled cells


PALETTES: Dict[str, Palette] = {
    "standard": Palette(
        firm=["#3498db", "#27ae60", "#8e44ad", "#2980b9", "#16a085"],
        soft=["#f39c12", "#e67e22", "#f1c40f", "#d35400", "#e91e63", "#f06292"],
        others=["#e74c3c", "#9b59b6", "#f39c12", "#1abc9c", "#34495e"],
        text_color="white",
    ),
    "light": Palette(
        firm=["#74b9ff", "#55a3ff", "#a29bfe", "#6c5ce7", "#00b894"],
        soft=["#fdcb6e", "#e17055", "#ffeaa7", "#fd79a8", "#ff7675", "#fab1a0"],
        others=["#e84393", "#6c5ce7", "#fdcb6e", "#00b894", "#2d3436"],
        text_color="white",
    ),
    "pastel": Palette(
        firm=["#cce7ff", "#c8e6c9", "#e1bee7", "#bbdefb", "#b2dfdb"],
        soft=["#fff3c4", "#ffe0b2", "#fff59d", "#ffcdd2", "#f8bbd9", "#ffccbc"],
        others=["#ff6b6b", "#4ecdc4", "#45b7d1", "#f9ca24", "#6c5ce7"],
        text_color="black",
    ),
}


def get_palette(name: str) -> Palette:
    try:
        return PALETTES[name]
    except KeyError:
        valid = ", ".join(PALETTES.keys())
        raise ValueError(f"Unknown palette {name!r}. Valid: {valid}")


def assign_colors(events, palette: Palette):
    """
    Assign a color to each event by rotating through the palette per type.
    Mutates events by adding a `.color` attribute (dynamic). This mirrors the
    assignment logic of the original artifact.
    """
    idx = {"firm": 0, "soft": 0, "others": 0}
    for e in events:
        bucket = getattr(palette, e.type)  # list of hex strings
        color = bucket[idx[e.type] % len(bucket)]
        idx[e.type] += 1
        # attach as attribute
        setattr(e, "color", color)
    return events
