import * as vscode from "vscode"
import type { aks_copilot_connection_service } from "../cli-backend"

/**
 * Resolve the base URL and API key for a provider so the chat-based FIM
 * fallback can call the provider directly from the extension host.
 *
 * The CLI hides keys from webviews but serves them to the extension host in
 * `provider.list`, and the key is only used against the provider's own
 * configured base URL. Results are cached briefly; call
 * `resetAutocompleteCredentials()` when auth or provider config changes.
 */
export interface AutocompleteCredentials {
  providerID: string
  baseURL: string
  apiKey: string
}

const TTL_MS = 60_000
const cache = new Map<string, { value: AutocompleteCredentials | undefined; at: number }>()

export function resetAutocompleteCredentials(): void {
  cache.clear()
}

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value)
}

function workspaceDir(): string | undefined {
  return vscode.workspace.workspaceFolders?.[0]?.uri.fsPath
}

export async function resolveAutocompleteCredentials(
  connectionService: aks_copilot_connection_service,
  providerID: string,
): Promise<AutocompleteCredentials | undefined> {
  const now = Date.now()
  const hit = cache.get(providerID)
  if (hit && now - hit.at < TTL_MS) return hit.value
  let value: AutocompleteCredentials | undefined
  try {
    const client = await connectionService.getClientAsync()
    const dir = workspaceDir()
    const { data } = await client.provider.list(dir ? { directory: dir } : {}, { throwOnError: true })
    const all: unknown[] = data && Array.isArray(data.all) ? data.all : []
    for (const entry of all) {
      if (!record(entry) || entry.id !== providerID) continue
      const key = typeof entry.key === "string" && entry.key ? entry.key : undefined
      const options = record(entry.options) ? entry.options : undefined
      const baseURL = options && typeof options.baseURL === "string" ? options.baseURL : undefined
      if (key && baseURL && /^https?:\/\//i.test(baseURL)) value = { providerID, baseURL, apiKey: key }
      break
    }
  } catch (error) {
    console.warn("[aks-copilot New] autocomplete: could not resolve provider credentials:", error)
  }
  cache.set(providerID, { value, at: now })
  return value
}
