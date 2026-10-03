export type SearchEngine = "google" | "bing" | "duckduckgo" | "brave" | "custom"

export const SEARCH_ENGINES: SearchEngine[] = ["google", "bing", "duckduckgo", "brave", "custom"]

/**
 * SERP templates ported from the reference (`_BROWSER_SERP`). Google uses a
 * bare query param and no extra `hl`/`num`/`gbv`/`udm` params — the reference
 * adds none, and testing did not show a need.
 */
export const ENGINE_URLS: Record<Exclude<SearchEngine, "custom">, string> = {
  google: "https://www.google.com/search?q={q}",
  bing: "https://www.bing.com/search?q={q}&mkt=en-US&setlang=en",
  duckduckgo: "https://duckduckgo.com/?q={q}&ia=web",
  brave: "https://search.brave.com/search?q={q}&source=web",
}

/** `quote_plus` semantics (space → `+`), matching the reference. */
export function quotePlus(query: string): string {
  return encodeURIComponent(query).replace(/%20/g, "+")
}

/**
 * Build a SERP URL for an engine. Built-in engines use `{q}`; a custom engine
 * must provide a `%s` template. A missing or placeholder-less custom template
 * fails loudly instead of silently searching the wrong URL.
 */
export function buildSearchUrl(engine: SearchEngine, query: string, custom?: string): string {
  const encoded = quotePlus(query)
  if (engine === "custom") {
    if (!custom || !custom.includes("%s")) {
      throw new Error("A custom search URL template containing %s is required for the custom search engine")
    }
    return custom.replace("%s", encoded)
  }
  return ENGINE_URLS[engine].replace("{q}", encoded)
}
