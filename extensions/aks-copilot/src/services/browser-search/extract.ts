import type { SearchEngine } from "./engines"

export interface SerpResult {
  title: string
  url: string
  snippet: string
}

/**
 * Live-DOM SERP extractor, ported from the reference `_BROWSER_SERP` scripts.
 *
 * It is a single self-contained function so it can be serialized straight into
 * `page.evaluate` — the per-engine helpers are nested so the whole closure ships
 * with `extractSerp.toString()`. It reads the rendered DOM (not pre-hydration
 * HTML) because SERPs inject results with JS after load.
 *
 * Tests run this exact function against captured SERP fixtures via happy-dom;
 * the extractor is never mocked.
 */
export function extractSerp(input: { engine: SearchEngine; count: number }): SerpResult[] {
  const cap = Math.max(input.count, 8)
  const seen = new Set<string>()
  const out: SerpResult[] = []
  const read = (element: Element | null): string => {
    const text = element ? (element as HTMLElement).innerText || element.textContent : ""
    return (text || "").replace(/\s+/g, " ").trim()
  }
  const add = (title: string, url: string, snippet: string): void => {
    const href = (url || "").trim()
    if (!href.startsWith("http") || seen.has(href)) return
    seen.add(href)
    out.push({ title: (title || "").trim(), url: href, snippet: (snippet || "").trim() })
  }
  // Bing still renders /ck/a redirect anchors in the browser SERP. Decode them
  // back to the real URL, matching the reference's surviving helper.
  const decodeBing = (href: string): string => {
    const value = (href || "").replace(/&amp;/g, "&")
    if (value.indexOf("/ck/a") === -1) return value
    try {
      const query = value.split("?")[1] || ""
      const entry = query.split("&").find((part) => part.split("=")[0] === "u")
      const raw = entry ? decodeURIComponent(entry.split("=").slice(1).join("=")) : ""
      if (raw.indexOf("a1") !== 0) return value
      const base64 = raw.slice(2).replace(/-/g, "+").replace(/_/g, "/")
      const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4)
      const bytes = Uint8Array.from(atob(padded), (char) => char.charCodeAt(0))
      return new TextDecoder().decode(bytes)
    } catch {
      return value
    }
  }
  const google = (): void => {
    for (const anchor of document.querySelectorAll("#search a[href], #rso a[href]")) {
      const heading = anchor.querySelector("h3")
      const href = (anchor as HTMLAnchorElement).href || ""
      if (!heading || !href.startsWith("http") || /google\.|\/search\?/.test(href)) continue
      add(read(heading), href, "")
      if (out.length >= cap) break
    }
  }
  const bing = (): void => {
    for (const item of document.querySelectorAll("#b_results > li.b_algo")) {
      const anchor = item.querySelector("h2 a")
      if (!anchor) continue
      const paragraph = item.querySelector(".b_caption p") || item.querySelector("p")
      add(read(anchor), decodeBing((anchor as HTMLAnchorElement).href), read(paragraph).slice(0, 300))
      if (out.length >= cap) break
    }
  }
  const duckduckgo = (): void => {
    for (const item of document.querySelectorAll('article[data-testid="result"]')) {
      const anchor = item.querySelector('a[data-testid="result-title-a"]')
      if (!anchor) continue
      const snippet = item.querySelector('[data-result="snippet"]')
      add(read(anchor), (anchor as HTMLAnchorElement).href, read(snippet).slice(0, 300))
      if (out.length >= cap) break
    }
  }
  const brave = (): void => {
    for (const item of document.querySelectorAll('.snippet[data-type="web"]')) {
      const anchor = item.querySelector('a[href^="http"]')
      if (!anchor) continue
      const name = read(item.querySelector(".title")) || read(anchor)
      const description = item.querySelector(".snippet-description")
      const snippet = description ? read(description) : read(item).replace(name, "").trim()
      add(name, (anchor as HTMLAnchorElement).href, snippet.slice(0, 300))
      if (out.length >= cap) break
    }
  }

  const extract =
    input.engine === "bing"
      ? bing
      : input.engine === "duckduckgo"
        ? duckduckgo
        : input.engine === "brave"
          ? brave
          : google
  extract()
  return out.slice(0, input.count)
}

const STOPWORDS = new Set([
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
])

/**
 * True when a SERP result set looks like a soft-block decoy: results exist but
 * share almost no meaningful keyword with the query (e.g. "best AI coding
 * agent" returning WhatsApp). Rejects silent garbage instead of returning it.
 */
export function looksDecoy(query: string, results: SerpResult[]): boolean {
  if (!results.length) return false
  const words = (query.toLowerCase().match(/[a-z0-9]{3,}/g) ?? []).filter((word) => !STOPWORDS.has(word))
  if (words.length < 2) return false
  const hits = results.filter((result) => {
    const blob = `${result.title} ${result.snippet} ${result.url}`.toLowerCase()
    return words.some((word) => blob.includes(word))
  }).length
  return hits < Math.max(1, results.length * 0.34)
}
