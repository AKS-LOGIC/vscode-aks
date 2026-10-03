/**
 * Untrusted model-selection validation and default-selection resolution.
 */
import {
  connectedDefaultSelection,
  KILO_AUTO,
  KILO_PROVIDER_ID,
  parseModelString,
} from "../shared/provider-model"
import { isModelSelection } from "./helpers"

/** Validate and sanitize recent model selections from untrusted sources. */
export function validateRecents(raw: unknown): Array<{ providerID: string; modelID: string }> {
  if (!Array.isArray(raw)) return []
  return raw
    .filter(isModelSelection)
    .slice(0, 5)
    .map((r) => ({ providerID: r.providerID, modelID: r.modelID }))
}

/** Validate and sanitize favorite model selections from untrusted sources. */
export function validateFavorites(raw: unknown): Array<{ providerID: string; modelID: string }> {
  if (!Array.isArray(raw)) return []
  return raw.filter(isModelSelection).map((r) => ({ providerID: r.providerID, modelID: r.modelID }))
}

/** Validate and sanitize per-mode model selections from untrusted sources. */
export function validateModelSelections(raw: unknown): Record<string, { providerID: string; modelID: string }> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {}
  const result: Record<string, { providerID: string; modelID: string }> = {}
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    if (isModelSelection(val)) {
      result[key] = { providerID: val.providerID, modelID: val.modelID }
    }
  }
  return result
}

export function computeDefaultSelection(
  cachedConfig: { config?: { model?: string } } | null,
  vscodePID: string,
  vscodeMID: string,
  connected: readonly string[] = [],
  defaults: Record<string, string | undefined> = {},
): { providerID: string; modelID: string } | null {
  const configured = parseModelString(cachedConfig?.config?.model)
  if (configured) return configured
  // The VS Code settings carry schema defaults of kilo/aks-copilot-auto/free. Treat
  // that pair as "not chosen" so a connected provider's default wins instead
  // of silently selecting aks_copilot Auto.
  const isAuto = vscodePID === KILO_PROVIDER_ID && vscodeMID === KILO_AUTO.modelID
  if (vscodePID && vscodeMID && !isAuto) return { providerID: vscodePID, modelID: vscodeMID }
  return connectedDefaultSelection(connected, defaults)
}
