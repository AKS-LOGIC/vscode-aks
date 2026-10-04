export const KILO_PROVIDER_ID = "kilo"
export const KILO_AUTO = { providerID: KILO_PROVIDER_ID, modelID: "aks-copilot-auto/free" } as const
export const CUSTOM_PROVIDER_PACKAGES = ["@ai-sdk/openai-compatible", "@ai-sdk/openai", "@ai-sdk/anthropic"] as const
export type CustomProviderPackage = (typeof CUSTOM_PROVIDER_PACKAGES)[number]
export const CUSTOM_PROVIDER_PACKAGE: CustomProviderPackage = "@ai-sdk/openai-compatible"
export const PROVIDER_ID_PATTERN = /^[a-z0-9][a-z0-9-_]*$/

// Legacy/static fallback for provider objects created before backend metadata is available.
export const PROVIDER_PRIORITY = [
  KILO_PROVIDER_ID,
  "anthropic",
  "deepseek",
  "openai",
  "google",
  "openrouter",
  "vercel",
  "devpass",
] as const

export function isCustomProviderPackage(value: unknown): value is CustomProviderPackage {
  return CUSTOM_PROVIDER_PACKAGES.includes(value as CustomProviderPackage)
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

export function createKiloFallbackProvider() {
  return {
    id: KILO_PROVIDER_ID,
    name: "aks_copilot Gateway",
    source: "custom" as const,
    env: ["KILO_API_KEY"],
    metadata: {
      noteKey: "settings.providers.note.kilo",
      icon: KILO_PROVIDER_ID,
      priority: 0,
    },
    models: {},
  }
}

/**
 * Every vendor the extension has ever declared in
 * contributes.languageModelChatProviders.
 *
 * package.json is strict JSON and cannot carry comments, so when the active set
 * is narrowed the remainder is parked here. Restore entries into
 * contributes.languageModelChatProviders to re-enable a vendor. An undeclared
 * vendor cannot be registered at all: the workbench throws on register.
 */
export const ALL_MODEL_VENDORS = [
  "aks-copilot", "devpass", "commandcode", "deepseek", "alibaba", "amazon-bedrock",
  "anthropic", "azure", "cerebras", "cloudflare-ai-gateway", "cloudflare-workers-ai",
  "cohere", "deepinfra", "dynamic", "gateway", "github-copilot", "gitlab", "google",
  "google-vertex", "groq", "kilo", "llmgateway", "mistral", "nvidia", "openai",
  "openai-compatible", "opencode", "openrouter", "perplexity", "sap-ai-core",
  "snowflake-cortex", "togetherai", "venice", "vercel", "xai", "zenmux",
] as const
