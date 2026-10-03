"""AKS-copilot nodriver backend.

A small, dependency-light wrapper around the vendored `nodriver` package
(``vendor/python/nodriver``) that powers the nodriver web-search tab protocol
and the nodriver browser-automation MCP server.

The package is intentionally importable with nothing but the Python standard
library plus the vendored runtime: the entry points put ``vendor/python`` on
``sys.path`` so ``nodriver`` and its vendored dependencies resolve.

Spawning model: each MCP server process owns its browser for the lifetime of
the process. The browser is launched lazily on the first tool call and stopped
when the process exits, which is exactly the lifetime the CLI backend gives a
registered MCP server. No separate daemon is required.
"""

from __future__ import annotations

__all__ = ["__version__"]

__version__ = "0.1.0"
