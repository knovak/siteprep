"""
Renderer registry. Adding a new output format = add a file here and list it below.

Each renderer module must expose:
    render(week_grid, events, *, output_path, palette, size, title, **format_specific_options)
"""

from __future__ import annotations

from importlib import import_module
from typing import Callable, Dict

_REGISTRY: Dict[str, str] = {
    # format-name: module-path (relative to this package)
    "pdf": "renderers.pdf",
    "html": "renderers.html",
}


def get_renderer(format_name: str) -> Callable:
    if format_name not in _REGISTRY:
        valid = ", ".join(_REGISTRY.keys())
        raise ValueError(f"Unknown format {format_name!r}. Supported: {valid}")
    module = import_module(_REGISTRY[format_name])
    return module.render


def supported_formats():
    return list(_REGISTRY.keys())
