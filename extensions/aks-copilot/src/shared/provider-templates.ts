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
export const COMMANDCODE_PROVIDER_ID = "commandcode"

export const PROVIDER_TEMPLATES = {
  [DEVPASS_PROVIDER_ID]: {
    id: DEVPASS_PROVIDER_ID,
    name: "DevPass",
    npm: "@ai-sdk/openai-compatible",
    baseURL: "https://api.llmgateway.io/v1",
    env: ["DEVPASS_API_KEY"],
    models: {},
  },
  /**
   * Command Code (https://commandcode.ai) — an agent CLI that also serves ~50
   * models through an OpenAI-compatible Provider API. Its own docs describe
   * `/provider/v1/chat/completions` as following the OpenAI Chat Completions
   * schema, so the openai-compatible package works unchanged. Auth is a bearer
   * token (`CMD_API_KEY`), also accepted as `x-api-key` on the Anthropic route.
   *
   * Models ship empty and are fetched from `/provider/v1/models` at runtime.
   */
  [COMMANDCODE_PROVIDER_ID]: {
    id: COMMANDCODE_PROVIDER_ID,
    name: "Command Code",
    npm: "@ai-sdk/openai-compatible",
    baseURL: "https://api.commandcode.ai/provider/v1",
    env: ["CMD_API_KEY"],
    models: {},
  },
} as const satisfies Record<string, ProviderTemplate>

export function getProviderTemplate(id: string | undefined): ProviderTemplate | undefined {
  if (!id) return undefined
  return (PROVIDER_TEMPLATES as Record<string, ProviderTemplate>)[id]
}