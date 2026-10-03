"""Search-engine URL templates — the Python twin of ``browser-search/engines.ts``."""

from __future__ import annotations

from urllib.parse import quote

SEARCH_ENGINES = ("google", "bing", "duckduckgo", "brave", "custom")

ENGINE_URLS = {
    "google": "https://www.google.com/search?q={q}",
    "bing": "https://www.bing.com/search?q={q}&mkt=en-US&setlang=en",
    "duckduckgo": "https://duckduckgo.com/?q={q}&ia=web",
    "brave": "https://search.brave.com/search?q={q}&source=web",
}


def quote_plus(query: str) -> str:
    """`encodeURIComponent` then space -> ``+``, matching engines.ts."""
    return quote(query, safe="!'()*-._~").replace("%20", "+")


def build_search_url(engine: str, query: str, custom: str | None = None) -> str:
    encoded = quote_plus(query)
    if engine == "custom":
        if not custom or "%s" not in custom:
            raise ValueError(
                "A custom search URL template containing %s is required for the custom search engine"
            )
        return custom.replace("%s", encoded)
    if engine not in ENGINE_URLS:
        raise ValueError(f"Unknown search engine: {engine}")
    return ENGINE_URLS[engine].replace("{q}", encoded)
