import { t } from "../i18n"
import type { AutocompleteRoute } from "./custom-route"

/**
 * Short suffix describing how a model is routed, appended to the status bar
 * text. Route names (FIM, Next Edit) are protocol labels, not prose.
 */
export function routeSuffix(route: AutocompleteRoute | undefined): string {
  if (route === "fim") return " (FIM)"
  if (route === "next-edit") return " (Next Edit)"
  if (route === "chat") return " (chat)"
  if (route === "unsupported") return " (not supported)"
  return ""
}

/**
 * Format a session cost value to a human-readable string.
 * - $0 → translated zero string
 * - $0.001 → translated "less than a cent"
 * - $0.12 → "$0.12"
 */
export function humanFormatSessionCost(cost: number): string {
  if (cost === 0) {
    return t("aks-copilot:autocomplete.statusBar.cost.zero")
  }
  if (cost > 0 && cost < 0.01) {
    return t("aks-copilot:autocomplete.statusBar.cost.lessThanCent")
  }
  return `$${cost.toFixed(2)}`
}

/**
 * Format a Unix timestamp (ms) as a locale time string.
 */
export function formatTime(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString()
}
