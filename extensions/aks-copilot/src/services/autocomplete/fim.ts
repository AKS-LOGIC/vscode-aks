import { ResponseMetaData } from "./types"
import type { aks_copilot_connection_service } from "../cli-backend"
import {
  getAutocompleteModel,
  getAutocompleteModelById,
  isKnownAutocompleteModel,
  type AutocompleteModelDef,
} from "../../shared/autocomplete-models"
import { generateChatFim } from "./chat-fim"
import { getRouteState, markRouteSupported, markRouteUnsupported } from "./custom-route"
import { resolveAutocompleteCredentials } from "./provider-credentials"

const FIM_MAX_TOKENS = 256

export function fimModel(provider?: string, model?: string) {
  const info = getAutocompleteModel(provider, model)
  if (info.kind !== "edit" || !info.fimModelID) return info
  return getAutocompleteModelById(info.fimModelID)
}

/**
 * Backend FIM (fill-in-the-middle) via the SDK's `kilo.fim()` SSE endpoint,
 * which handles auth and streaming for the curated gateway models.
 *
 * SSE-level errors are captured so they propagate to the caller. The SDK's SSE
 * client catches HTTP errors (402, 401, 429, 5xx) internally and silently ends
 * the stream; without this, errors never reach ErrorBackoff.
 */
async function generateBackendFim(
  connectionService: aks_copilot_connection_service,
  info: AutocompleteModelDef,
  prefix: string,
  suffix: string,
  onChunk: (text: string) => void,
  signal?: AbortSignal,
): Promise<ResponseMetaData> {
  const client = await connectionService.getClientAsync()
  let cost = 0
  let inputTokens = 0
  let outputTokens = 0
  let sseError: Error | undefined

  console.info(`[FIM] request provider=${info.providerID} model=${info.requestModel} url=/kilo/fim`)

  const { stream } = await client.kilo.fim(
    {
      prefix,
      suffix,
      provider: info.providerID,
      model: info.modelID,
      maxTokens: FIM_MAX_TOKENS,
      temperature: info.temperature,
    },
    {
      signal,
      sseMaxRetryAttempts: 1,
      onSseError: (error) => {
        sseError = error instanceof Error ? error : new Error(String(error))
      },
    },
  )

  for await (const chunk of stream) {
    const choice = chunk.choices?.[0]
    const content = choice?.delta?.content ?? choice?.text
    if (content) onChunk(content)
    if (chunk.usage) {
      inputTokens = chunk.usage.prompt_tokens ?? 0
      outputTokens = chunk.usage.completion_tokens ?? 0
    }
    if (chunk.cost !== undefined) cost = chunk.cost
  }

  if (sseError) throw sseError

  return {
    cost,
    inputTokens,
    outputTokens,
    cacheWriteTokens: 0,
    cacheReadTokens: 0,
  }
}

/**
 * Chat-completion-based FIM for custom pairs whose provider exposes only
 * `/chat/completions` (for example LLM Gateway / DevPass coding plans).
 */
async function generateChatFallback(
  connectionService: aks_copilot_connection_service,
  info: AutocompleteModelDef,
  prefix: string,
  suffix: string,
  onChunk: (text: string) => void,
  signal?: AbortSignal,
): Promise<ResponseMetaData> {
  const credentials = await resolveAutocompleteCredentials(connectionService, info.providerID)
  if (!credentials) {
    markRouteUnsupported(info.providerID, info.modelID)
    throw new Error(
      `Autocomplete provider "${info.providerID}" has no base URL and API key; ` +
        `connect it or pick a different autocomplete model.`,
    )
  }
  console.info(`[FIM] request provider=${info.providerID} model=${info.modelID} url=${credentials.baseURL}/chat/completions`)
  const usage = await generateChatFim({
    baseURL: credentials.baseURL,
    apiKey: credentials.apiKey,
    model: info.modelID,
    prefix,
    suffix,
    temperature: info.temperature,
    maxTokens: FIM_MAX_TOKENS,
    onChunk,
    signal,
  })
  markRouteSupported(info.providerID, info.modelID, "chat")
  return usage
}

/**
 * Generate a FIM completion for the configured model.
 *
 * Curated gateway models use the backend FIM endpoint. Custom pairs first probe
 * the backend FIM endpoint and, when it is unavailable (DevPass coding plans
 * have no `/completions`), fall back to a chat-completion prompt. The chosen
 * route is cached for the status bar.
 */
export async function generateFim(
  connectionService: aks_copilot_connection_service,
  modelId: string,
  prefix: string,
  suffix: string,
  onChunk: (text: string) => void,
  signal?: AbortSignal,
): Promise<ResponseMetaData> {
  const info = getAutocompleteModelById(modelId)
  if (isKnownAutocompleteModel(info.providerID, info.modelID)) {
    return generateBackendFim(connectionService, info, prefix, suffix, onChunk, signal)
  }

  const route = getRouteState(info.providerID, info.modelID)
  if (route === "unsupported") {
    throw new Error(`Autocomplete provider "${info.providerID}" is not supported`)
  }
  if (route === "chat") {
    return generateChatFallback(connectionService, info, prefix, suffix, onChunk, signal)
  }

  try {
    const usage = await generateBackendFim(connectionService, info, prefix, suffix, onChunk, signal)
    markRouteSupported(info.providerID, info.modelID, "fim")
    return usage
  } catch (error) {
    console.info(`[FIM] backend route unavailable for ${info.providerID}/${info.modelID}; using chat completions`)
    return generateChatFallback(connectionService, info, prefix, suffix, onChunk, signal)
  }
}

/**
 * Check if the CLI backend is connected. The CLI manages credentials internally,
 * so a connected state means we can issue FIM requests.
 */
export function hasValidCredentials(connectionService: aks_copilot_connection_service): boolean {
  return connectionService.getConnectionState() === "connected"
}
