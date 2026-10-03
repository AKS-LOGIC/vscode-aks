import { AUTOCOMPLETE_MODELS, getAutocompleteModel } from "../../../../src/shared/autocomplete-models"
import type { EnrichedModel } from "../../context/provider"

/**
 * Resolve the (provider, model) pair to the dropdown's value. Returns
 * `null` when neither is set so the selector renders the "Not set" (clear)
 * state via `allowClear`. The runtime resolves unset values to
 * `DEFAULT_AUTOCOMPLETE_MODEL` separately.
 *
 * An explicit pair is returned verbatim — including custom pairs that are
 * not in `AUTOCOMPLETE_SELECTOR_MODELS` — so the selector renders the user's
 * own value instead of snapping to a known model.
 */
export function getAutocompleteSelection(provider?: string, modelID?: string) {
  if (!provider && !modelID) return null
  if (provider && modelID) return { providerID: provider, modelID }
  const model = getAutocompleteModel(provider, modelID)
  return { providerID: model.providerID, modelID: model.modelID }
}

/** True when the pair is one of the curated autocomplete models. */
export function isKnownAutocompleteSelection(provider?: string, modelID?: string): boolean {
  if (!provider || !modelID) return false
  return AUTOCOMPLETE_MODELS.some((item) => item.providerID === provider && item.modelID === modelID)
}

export const AUTOCOMPLETE_SELECTOR_MODELS: EnrichedModel[] = AUTOCOMPLETE_MODELS.map((m) => ({
  id: m.modelID,
  name: m.label,
  providerID: m.providerID,
  providerName: m.provider,
}))
