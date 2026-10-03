/**
 * Best-effort route probing for autocomplete models that are not part of the
 * curated gateway list (for example `devpass/codestral`).
 *
 * The FIM and Next Edit endpoints are backend-owned, so the extension cannot
 * add a new provider route. For a custom pair we optimistically attempt the
 * existing FIM endpoint and cache whether it worked; when it cannot serve the
 * pair the extension falls back to a chat-completion FIM prompt and marks the
 * route "chat". A failed probe with no usable credentials is surfaced in the
 * status bar instead of retrying on every keystroke.
 */

export type AutocompleteRoute = "unknown" | "fim" | "next-edit" | "chat" | "unsupported"

const cache = new Map<string, AutocompleteRoute>()

function key(provider: string, model: string): string {
  return `${provider}/${model}`
}

export function getRouteState(provider?: string, model?: string): AutocompleteRoute {
  if (!provider || !model) return "unknown"
  return cache.get(key(provider, model)) ?? "unknown"
}

export function markRouteSupported(provider: string, model: string, route: "fim" | "next-edit" | "chat"): void {
  cache.set(key(provider, model), route)
}

export function markRouteUnsupported(provider: string, model: string): void {
  cache.set(key(provider, model), "unsupported")
}

/** Clear cached probe results (used when settings change or in tests). */
export function resetRouteCache(): void {
  cache.clear()
}