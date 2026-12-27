"""
Renderer dispatch. Add a new format by dropping a module in this folder that
exposes `render(layout, *, output_path, palette, title, bar_gap, **kwargs)` and
registering it in `_REGISTRY`.
"""

from __future__ import annotations

from typing import Callable, Dict

# Import on first use so missing optional deps (e.g. reportlab) don't crash
# the CLI when someone only wants HTML.


def _get_pdf():
    from . import pdf  # noqa: WPS433 (local import by design)
    return pdf.render


def _get_html():
    from . import html  # noqa: WPS433
    return html.render


_REGISTRY: Dict[str, Callable] = {
    "pdf": _get_pdf,
    "html": _get_html,
}


def get_renderer(fmt: str) -> Callable:
    try:
        return _REGISTRY[fmt]()
    except KeyError:
        valid = ", ".join(_REGISTRY)
        raise ValueError(f"Unknown output format {fmt!r}. Valid: {valid}")


def supported_formats():
    return tuple(_REGISTRY.keys())
