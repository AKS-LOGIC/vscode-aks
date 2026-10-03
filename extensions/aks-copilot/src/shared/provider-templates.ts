import type { CustomProviderPackage } from "./provider-model"

/**
 * Presets for the custom-provider flow. Each template pre-fills the custom
 * provider dialog with a package, base URL, and env var convention. Model maps
 * ship empty and are populated at runtime from the provider's /models endpoint.
 */
export interface ProviderTemplate {
  id: string
  name: string
  npm: CustomProviderPackage
  baseURL: string
  env: string[]
  models: Record<string, { name: string }>
}

export const DEVPASS_PROVIDER_ID = "devpass"

export const PROVIDER_TEMPLATES = {
  [DEVPASS_PROVIDER_ID]: {
    id: DEVPASS_PROVIDER_ID,
    name: "DevPass",
    npm: "@ai-sdk/openai-compatible",
    baseURL: "https://api.llmgateway.io/v1",
    env: ["DEVPASS_API_KEY"],
    models: {},
  },
} as const satisfies Record<string, ProviderTemplate>

export function getProviderTemplate(id: string | undefined): ProviderTemplate | undefined {
  if (!id) return undefined
  return (PROVIDER_TEMPLATES as Record<string, ProviderTemplate>)[id]
}