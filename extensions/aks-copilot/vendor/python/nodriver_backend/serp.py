"""Live-DOM SERP extractor, the Python twin of ``src/services/browser-search/extract.ts``.

The JS below is a direct port of the TypeScript ``extractSerp`` function. It is
kept as a string so it can be handed to Chrome through the tab protocol exactly
like the CDP backend hands the same function to ``Runtime.evaluate``. Keeping
the two in lockstep matters: the selectors and the Bing ``/ck/a`` decoder were
both debugged against real SERPs, and a divergence would make one backend find
results the other silently misses.
"""

from __future__ import annotations

from typing import Any

# Mirrors extract.ts: the reference caps the DOM scan at >= 8 and the caller
# slices back down to the requested count.
EXTRACT_JS = r"""
(function (engine, requested) {
  var cap = Math.max(requested, 8);
  var seen = {};
  var out = [];
  function read(el) {
    var text = el ? (el.innerText || el.textContent) : "";
    return (text || "").replace(/\s+/g, " ").trim();
  }
  function add(title, url, snippet) {
    var href = (url || "").trim();
    if (href.indexOf("http") !== 0 || seen[href]) return;
    seen[href] = 1;
    out.push({ title: (title || "").trim(), url: href, snippet: (snippet || "").trim() });
  }
  function decodeBing(href) {
    var value = (href || "").replace(/&amp;/g, "&");
    if (value.indexOf("/ck/a") === -1) return value;
    try {
      var query = value.split("?")[1] || "";
      var parts = query.split("&");
      var entry = null;
      for (var i = 0; i < parts.length; i++) {
        if (parts[i].split("=")[0] === "u") { entry = parts[i]; break; }
      }
      var raw = entry ? decodeURIComponent(entry.split("=").slice(1).join("=")) : "";
      if (raw.indexOf("a1") !== 0) return value;
      var base64 = raw.slice(2).replace(/-/g, "+").replace(/_/g, "/");
      var padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
      var bytes = Uint8Array.from(atob(padded), function (c) { return c.charCodeAt(0); });
      return new TextDecoder().decode(bytes);
    } catch (e) {
      return value;
    }
  }
  function google() {
    var anchors = document.querySelectorAll("#search a[href], #rso a[href]");
    for (var i = 0; i < anchors.length; i++) {
      var anchor = anchors[i];
      var heading = anchor.querySelector("h3");
      var href = anchor.href || "";
      if (!heading || href.indexOf("http") !== 0 || /google\.|\/search\?/.test(href)) continue;
      add(read(heading), href, "");
      if (out.length >= cap) break;
    }
  }
  function bing() {
    var items = document.querySelectorAll("#b_results > li.b_algo");
    for (var i = 0; i < items.length; i++) {
      var item = items[i];
      var anchor = item.querySelector("h2 a");
      if (!anchor) continue;
      var paragraph = item.querySelector(".b_caption p") || item.querySelector("p");
      add(read(anchor), decodeBing(anchor.href), read(paragraph).slice(0, 300));
      if (out.length >= cap) break;
    }
  }
  function duckduckgo() {
    var items = document.querySelectorAll('article[data-testid="result"]');
    for (var i = 0; i < items.length; i++) {
      var item = items[i];
      var anchor = item.querySelector('a[data-testid="result-title-a"]');
      if (!anchor) continue;
      var snippet = item.querySelector('[data-result="snippet"]');
      add(read(anchor), anchor.href, read(snippet).slice(0, 300));
      if (out.length >= cap) break;
    }
  }
  function brave() {
    var items = document.querySelectorAll('.snippet[data-type="web"]');
    for (var i = 0; i < items.length; i++) {
      var item = items[i];
      var anchor = item.querySelector('a[href^="http"]');
      if (!anchor) continue;
      var name = read(item.querySelector(".title")) || read(anchor);
      var description = item.querySelector(".snippet-description");
      var snippet = description ? read(description) : read(item).replace(name, "").trim();
      add(name, anchor.href, snippet.slice(0, 300));
      if (out.length >= cap) break;
    }
  }
  var extract =
    engine === "bing" ? bing :
    engine === "duckduckgo" ? duckduckgo :
    engine === "brave" ? brave : google;
  extract();
  return out.slice(0, requested);
})(__ENGINE__, __REQUESTED__)
"""

# Minimal consent handler: accept a "Before you continue" wall if present.
CONSENT_JS = r"""
(function () {
  var pattern = /before you continue|accept all|i agree|agree to all|accept the use of cookies/i;
  var candidates = Array.prototype.slice.call(
    document.querySelectorAll("button, input[type=submit], a")
  );
  for (var i = 0; i < candidates.length; i++) {
    var el = candidates[i];
    if (pattern.test(el.innerText || el.textContent || "")) {
      el.click();
      return true;
    }
  }
  return false;
})()
"""

STOPWORDS = frozenset(
    [
        "the",
        "a",
        "an",
        "and",
        "or",
        "of",
        "to",
        "in",
        "for",
        "on",
        "is",
        "are",
        "best",
        "top",
        "how",
        "what",
        "why",
        "vs",
        "with",
        "review",
        "reviews",
        "guide",
        "worth",
        "it",
        "your",
        "you",
    ]
)


def extract_expression(engine: str, count: int) -> str:
    return EXTRACT_JS.replace("__ENGINE__", _js_string(engine)).replace("__REQUESTED__", str(int(count)))


def _js_string(value: str) -> str:
    import json

    return json.dumps(value)


def looks_decoy(query: str, results: list[dict[str, Any]]) -> bool:
    """True when results exist but share almost no keyword with the query.

    Ported from ``looksDecoy`` in extract.ts: rejects a silent soft-block that
    returns WhatsApp links for a "best AI coding agent" query instead of
    reporting a clean empty result.
    """
    if not results:
        return False
    import re

    words = [w for w in re.findall(r"[a-z0-9]{3,}", query.lower()) if w not in STOPWORDS]
    if len(words) < 2:
        return False
    hits = 0
    for result in results:
        blob = f"{result.get('title', '')} {result.get('snippet', '')} {result.get('url', '')}".lower()
        if any(word in blob for word in words):
            hits += 1
    return hits < max(1, len(results) * 0.34)
