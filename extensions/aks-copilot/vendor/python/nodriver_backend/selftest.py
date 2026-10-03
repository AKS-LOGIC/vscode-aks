#!/usr/bin/env python3
"""Pure-Python self-test for the nodriver backend (no browser required).

Run it after refreshing the vendored runtime:

    python3 vendor/python/nodriver_backend/selftest.py

It covers the parts that must stay in lockstep with the TypeScript backend —
search URL building, the decoy heuristic, and the MCP tool surface — without
launching Chrome. The browser flow itself is validated by the smoke test in
``vendor/README.md``.
"""

from __future__ import annotations

import asyncio
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from nodriver_backend.engines import build_search_url, quote_plus  # noqa: E402
from nodriver_backend.mcp import Server  # noqa: E402
from nodriver_backend.serp import extract_expression, looks_decoy  # noqa: E402


def test_urls() -> None:
    assert quote_plus("a b") == "a+b"
    assert quote_plus("a b/c?d=e&f") == "a+b%2Fc%3Fd%3De%26f"
    assert build_search_url("google", "a b") == "https://www.google.com/search?q=a+b"
    assert build_search_url("custom", "a b", "https://x.test/?q=%s") == "https://x.test/?q=a+b"
    try:
        build_search_url("custom", "a b", "")
    except ValueError:
        pass
    else:
        raise AssertionError("missing custom template must fail loudly")


def test_decoy() -> None:
    assert not looks_decoy("best ai coding agent", [])
    assert looks_decoy("best ai coding agent", [{"title": "WhatsApp", "url": "", "snippet": "chat"}])
    assert not looks_decoy(
        "best ai coding agent",
        [{"title": "Best AI coding agent", "url": "", "snippet": "a review"}],
    )


def test_extract_expression() -> None:
    expression = extract_expression("bing", 8)
    assert '"bing"' in expression
    assert expression.rstrip().endswith(")(\"bing\", 8)")
    for engine in ("google", "bing", "duckduckgo", "brave"):
        assert engine in extract_expression(engine, 1)


def test_tools() -> None:
    for module in ("mcp_search", "mcp_automation"):
        imported = __import__(f"nodriver_backend.{module}", fromlist=["build_protocol"])
        assert callable(imported.build_protocol)


def main() -> int:
    test_urls()
    test_decoy()
    test_extract_expression()
    test_tools()
    print("nodriver_backend selftest: OK")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
