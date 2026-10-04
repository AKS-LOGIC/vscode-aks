export const CUSTOM_PROVIDER_PACKAGES = ["@ai-sdk/openai-compatible", "@ai-sdk/openai", "@ai-sdk/anthropic"] as const
export type CustomProviderPackage = (typeof CUSTOM_PROVIDER_PACKAGES)[number]
export const CUSTOM_PROVIDER_PACKAGE: CustomProviderPackage = "@ai-sdk/openai-compatible"
export const PROVIDER_ID_PATTERN = /^[a-z0-9][a-z0-9-_]*$/

// The two providers this fork ships, in display order. `llmgateway` is the
// engine's own provider (displayed as "DevPass (LLM Gateway)"); `commandcode`
// is extension-defined.
export const PROVIDER_PRIORITY = ["llmgateway", "commandcode"] as const

/** Engine providers this fork surfaces; everything else the engine reports is hidden. */
export const MANAGED_ENGINE_PROVIDERS = ["llmgateway"] as const

export function isCustomProviderPackage(value: unknown): value is CustomProviderPackage {
  return CUSTOM_PROVIDER_PACKAGES.includes(value as CustomProviderPackage)
}

// Legacy aliases for the deprecated webview model selector, which still imports
// these names. The fork ships no gateway provider, so they resolve to the
// extension's own vendor and never match a Kilo provider.
export const KILO_PROVIDER_ID = "aks-copilot"
export const KILO_AUTO = { providerID: KILO_PROVIDER_ID, modelID: "aks-copilot-auto/free" } as const

export function createKiloFallbackProvider() {
  return {
    id: KILO_PROVIDER_ID,
    name: "aks-copilot",
    source: "custom" as const,
    env: [] as string[],
    metadata: { icon: "synthetic", priority: 0 },
    models: {},
  }
}

export function parseModelString(raw: string | undefined | null) {
  if (!raw) return null
  const slash = raw.indexOf("/")
  if (slash <= 0 || slash >= raw.length - 1) return null
  return { providerID: raw.slice(0, slash), modelID: raw.slice(slash + 1) }
}

/**
 * First connected provider's default model, used when no model is configured.
 * Returns null when nothing is connected so callers can surface a clear
 * "no provider connected" state instead of silently selecting aks_copilot Auto.
 */
export function connectedDefaultSelection(
  connected: readonly string[],
  defaults: Record<string, string | undefined>,
): { providerID: string; modelID: string } | null {
  for (const id of connected) {
    const model = defaults[id]
    if (model) return { providerID: id, modelID: model }
  }
  return null
}

export function providerOrderIndex(providerID: string, order = PROVIDER_PRIORITY) {
  const index = order.indexOf(providerID.toLowerCase() as (typeof PROVIDER_PRIORITY)[number])
  return index >= 0 ? index : order.length
}

/**
 * Every vendor the extension declares in
 * contributes.languageModelChatProviders.
 *
 * package.json is strict JSON and cannot carry comments, so the active set is
 * mirrored here. An undeclared vendor cannot be registered at all: the
 * workbench throws on register.
 */
export const ALL_MODEL_VENDORS = ["aks-copilot", "llmgateway", "commandcode"] as const
