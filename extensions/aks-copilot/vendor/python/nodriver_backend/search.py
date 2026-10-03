"""Browser-backed web search over the nodriver tab protocol.

The flow mirrors ``browser-search/search.ts`` one-for-one:

1. pick or launch the system Chrome and resolve the persistent tab;
2. open a *scratch* tab (never the human's tab), navigate to the SERP;
3. try the consent wall once, then poll the live DOM for results;
4. close the scratch tab in a ``finally`` block.

Running on the real system Chrome with a warm persistent profile is the point:
the blocked-in-headless / cold-profile failure mode is what this backend exists
to avoid.
"""

from __future__ import annotations

import asyncio
from typing import Any

from .browser import TabProtocol, js
from .engines import SEARCH_ENGINES, build_search_url
from .serp import CONSENT_JS, extract_expression, looks_decoy

DEFAULT_COUNT = 8
MAX_COUNT = 25
POLL_ATTEMPTS = 18
POLL_INTERVAL_S = 0.5

DEGRADED_NOTE = (
    "no results — the SERP rendered nothing usable (soft-block or no-answer page). "
    "Wait and retry, try engine='brave' or 'bing', or narrow the query."
)

__all__ = ["SearchResponse", "search"]


class SearchResponse(dict):
    """Dict-shaped response; declared so callers can type it without a TypedDict."""


async def search(
    protocol: TabProtocol,
    *,
    query: str,
    engine: str = "google",
    count: int | None = None,
    custom_url: str | None = None,
) -> dict[str, Any]:
    query = (query or "").strip()
    if not query:
        raise ValueError("empty query")
    if engine not in SEARCH_ENGINES:
        engine = "google"
    wanted = max(1, min(int(count or DEFAULT_COUNT), MAX_COUNT))
    url = build_search_url(engine, query, custom_url)

    scratch = None
    try:
        scratch = await protocol.open_scratch(url)
    except Exception as error:
        detail = f"{type(error).__name__}: {error}"
        return {
            "query": query,
            "engine": engine,
            "count": 0,
            "results": [],
            "degraded": True,
            "note": f"could not open a scratch tab: {detail}",
        }

    try:
        failure: str | None = None
        try:
            # The target is created with the URL; give the first paint a beat
            # and dismiss a consent wall if one is present.
            await asyncio.sleep(POLL_INTERVAL_S)
            await js(scratch, CONSENT_JS)
        except Exception as error:
            failure = f"{type(error).__name__}: {error}"

        results: list[dict[str, Any]] = []
        if failure is None:
            expression = extract_expression(engine, wanted)
            for _ in range(POLL_ATTEMPTS):
                await asyncio.sleep(POLL_INTERVAL_S)
                data = await js(scratch, expression)
                if isinstance(data, list) and data:
                    results = [item for item in data if isinstance(item, dict)]
                    break

        if results and looks_decoy(query, results):
            return {
                "query": query,
                "engine": engine,
                "count": 0,
                "results": [],
                "degraded": True,
                "note": DEGRADED_NOTE,
            }
        if not results:
            note = f"{DEGRADED_NOTE} ({failure})" if failure else DEGRADED_NOTE
            return {
                "query": query,
                "engine": engine,
                "count": 0,
                "results": [],
                "degraded": True,
                "note": note,
            }
        return {"query": query, "engine": engine, "count": len(results), "results": results}
    finally:
        await protocol.close_tab(scratch)
