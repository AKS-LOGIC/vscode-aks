import { AUTOCOMPLETE_MODELS, DEFAULT_AUTOCOMPLETE_MODEL } from "@aks-copilot/gateway/autocomplete"

/**
 * Extension-local autocomplete model resolution.
 *
 * The gateway module only understands its curated model list and silently
 * snaps anything else to the aks_copilot default. Users may configure any
 * `provider/model` pair (e.g. `devpass/codestral`), so these wrappers accept
 * arbitrary pairs and synthesize a FIM definition for unknown ones instead of
 * falling back to aks_copilot. The aks_copilot default is only used when nothing is set.
 */

export interface AutocompleteModelDef {
  /** Stable combined value for internal comparisons. */
  readonly id: string
  /** Model value stored in settings and sent to the autocomplete API. */
  readonly modelID: string
  /** Human-readable label shown in settings. */
  readonly label: string
  /** Provider value stored in settings and used by the selector group. */
  readonly providerID: string
  /** Provider display name for status bar / telemetry. */
  readonly provider: string
  /** Full model ID sent upstream by the autocomplete route. */
  readonly requestModel: string
  /** Provider key to use for direct BYOK. Empty means the configured provider. */
  readonly directProvider?: string
  /** Request temperature. */
  readonly temperature: number
  /** Route through the Next Edit pipeline instead of FIM. */
  readonly kind?: "edit" | "fim"
  /** Stable combined ID of the FIM model used where Next Edit is unsupported. */
  readonly fimModelID?: string
}

export { AUTOCOMPLETE_MODELS, DEFAULT_AUTOCOMPLETE_MODEL }

const KILO = "kilo"

const aliases: Record<string, string> = {
  "inception/mercury-edit": "inception/mercury-edit-2",
}

function known(provider: string, model: string): AutocompleteModelDef | undefined {
  return AUTOCOMPLETE_MODELS.find((item) => item.providerID === provider && item.modelID === model)
}

function providerName(providerID: string): string {
  if (providerID === KILO) return "aks_copilot Gateway"
  const match = AUTOCOMPLETE_MODELS.find((item) => item.providerID === providerID)
  return match?.provider ?? providerID
}

/** Synthesized FIM definition for an arbitrary provider/model pair. */
function custom(provider: string | undefined, model: string): AutocompleteModelDef {
  const providerID = provider && provider.length > 0 ? provider : KILO
  return {
    id: `${providerID}/${model}`,
    modelID: model,
    label: model,
    providerID,
    provider: providerName(providerID),
    requestModel: model,
    temperature: 0.2,
    kind: "fim",
  }
}

/**
 * Resolve the configured autocomplete model.
 *
 * - Nothing set → the aks_copilot default.
 * - A pair that matches a curated model → that model.
 * - Any other explicit pair → a synthesized FIM definition. Never silently
 *   falls back to the aks_copilot default once the user has set a provider/model.
 */
export function getAutocompleteModel(provider?: string, model?: string): AutocompleteModelDef {
  if (!provider && !model) return DEFAULT_AUTOCOMPLETE_MODEL
  const modelID = model ? (aliases[model] ?? model) : undefined
  if (!modelID) return DEFAULT_AUTOCOMPLETE_MODEL
  if (provider) {
    const match = known(provider, modelID)
    return match ?? custom(provider, modelID)
  }
  const bare = AUTOCOMPLETE_MODELS.find((item) => item.modelID === modelID)
  return bare ?? custom(undefined, modelID)
}

/**
 * Resolve a model by its combined id (`provider/model`). Unknown ids are
 * parsed into a synthesized definition rather than snapping to the default.
 */
export function getAutocompleteModelById(id: string): AutocompleteModelDef {
  const match = AUTOCOMPLETE_MODELS.find((item) => item.id === id)
  if (match) return match
  const slash = id.indexOf("/")
  if (slash > 0 && slash < id.length - 1) {
    return custom(id.slice(0, slash), id.slice(slash + 1))
  }
  return DEFAULT_AUTOCOMPLETE_MODEL
}

/** True when the pair is one of the curated autocomplete models. */
export function isKnownAutocompleteModel(provider?: string, model?: string): boolean {
  if (!provider || !model) return false
  return AUTOCOMPLETE_MODELS.some((item) => item.providerID === provider && item.modelID === model)
}

export function validAutocompleteProvider(value: unknown): boolean {
  return typeof value === "string" && value.trim().length > 0
}

export function validAutocompleteModel(value: unknown): boolean {
  return typeof value === "string" && value.trim().length > 0
}