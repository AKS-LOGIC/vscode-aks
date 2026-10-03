#!/usr/bin/env python3
"""Stdio MCP server exposing ``websearch`` over the nodriver tab protocol.

This is the nodriver twin of ``dist/browser-search-mcp.js``. It is spawned by
the extension with the system Python and the vendored nodriver runtime: the TS
side sets ``AKS_NODRIVER_*`` for the browser and ``KILO_SEARCH_*`` for the
engine, so both backends share the same settings surface.
"""

from __future__ import annotations

import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from nodriver_backend.browser import TabProtocol  # noqa: E402
from nodriver_backend.engines import SEARCH_ENGINES  # noqa: E402
from nodriver_backend.mcp import Server, Tool, obj  # noqa: E402
from nodriver_backend.search import search  # noqa: E402

SERVER_NAME = "kilo-search"
VERSION = "0.1.0"

INSTRUCTIONS = (
    "Web search is provided by this server's websearch tool (kilo-search_websearch); the built-in websearch tool is disabled. "
    "Call it whenever the user asks to search the web or when up-to-date information is needed. "
    "Never use webfetch to open a search-engine results page (google.com/search, bing.com/search, duckduckgo.com/?q=, search.brave.com); those are blocked. Use websearch for every web lookup. "
    "Each search opens a scratch tab in the user's own browser and closes it afterwards, so their tabs are never touched. "
    "Pass one focused query; numResults defaults to 8 and is capped at 25. Results come back as JSON with title, url, and snippet. "
    'If the response has degraded:true or an empty result list, the search page was blocked or empty: wait briefly and retry, or try a different engine.'
)


def _flag(name: str, default: bool = False) -> bool:
    value = os.environ.get(name)
    if value is None:
        return default
    return value.strip().lower() in ("1", "true", "yes", "on")


def build_protocol() -> TabProtocol:
    return TabProtocol(
        headless=_flag("AKS_NODRIVER_HEADLESS", True),
        chrome_path=os.environ.get("AKS_NODRIVER_CHROME_PATH") or None,
        profile_dir=os.environ.get("AKS_NODRIVER_PROFILE_DIR") or None,
        sandbox=_flag("AKS_NODRIVER_SANDBOX", True),
        lang=os.environ.get("AKS_NODRIVER_LANG", "en-US"),
    )


def main() -> None:
    server = Server(SERVER_NAME, VERSION, INSTRUCTIONS)
    protocol = build_protocol()

    async def websearch(arguments: dict) -> dict:
        engine = os.environ.get("KILO_SEARCH_ENGINE", "google")
        if engine not in SEARCH_ENGINES:
            engine = "google"
        return await search(
            protocol,
            query=str(arguments.get("query", "")),
            engine=engine,
            count=arguments.get("numResults"),
            custom_url=os.environ.get("KILO_SEARCH_CUSTOM_URL") or None,
        )

    server.add(
        Tool(
            name="websearch",
            description=(
                "Search the web through the user's own Chrome/Chromium browser and return live results as JSON. "
                "Runs through the nodriver tab protocol, opens a scratch tab, and closes it afterwards."
            ),
            input_schema=obj(
                {
                    "query": {"type": "string", "description": "The search query."},
                    "numResults": {
                        "type": "number",
                        "description": "Maximum results to return (1-25, default 8).",
                    },
                },
                required=["query"],
            ),
            handler=websearch,
        )
    )
    server.run()


if __name__ == "__main__":
    main()
