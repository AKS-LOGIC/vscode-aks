/**
 * Provider availability/auth fetch and stored-key resolution.
 */
import type { aks_copilot_client } from "@aks-copilot/sdk/v2"
import { KILO_PROVIDER_ID } from "../shared/provider-model"
import { record, type AuthState, type StoredProviderKey } from "./helpers"

/** Fetch provider availability and authentication state without exposing stored credentials. */
export async function fetchProviderData(client: aks_copilot_client, dir: string) {
  const authRequest =
    typeof client.provider.auth === "function"
      ? client.provider
          .auth({ directory: dir }, { throwOnError: true })
          .then((r: { data?: unknown }) => r.data ?? {})
          .catch(() => ({}))
      : Promise.resolve({})

  const [{ data: response }, authMethods] = await Promise.all([
    client.provider.list({ directory: dir }, { throwOnError: true }),
    authRequest,
  ])
  const authStates: Record<string, AuthState> = {}
  const storedKeys: Record<string, StoredProviderKey> = {}
  const all = response.all.map((item: unknown) => {
    const raw = item as Record<string, unknown>
    if (typeof raw.id === "string" && typeof raw.key === "string" && raw.key) {
      authStates[raw.id] = "api"
      // Retain the key on the extension side so model fetches for an existing
      // provider can authenticate without the webview ever seeing the secret
      // (#10139). Only providers with a configured baseURL are retained — the
      // fetch handler requires a URL match before applying a stored key.
      const options = record(raw.options) ? raw.options : undefined
      const baseURL = options && typeof options.baseURL === "string" ? options.baseURL : undefined
      if (baseURL) storedKeys[raw.id] = { key: raw.key, baseURL }
    }
    if (!("key" in raw)) return item
    const next = { ...raw }
    delete next.key
    return next as (typeof response.all)[number]
  })
  return {
    response: { ...response, all },
    authMethods,
    authStates,
    storedKeys,
    organizationId: undefined,
    ready: true,
  }
}

/**
 * Resolve the stored API key for a model fetch on an existing provider.
 * The key is only applied when the requested URL matches the provider's
 * configured baseURL, so a stored secret can never be redirected to a
 * different host (e.g. after the user edits the URL field).
 */
export function resolveStoredKey(
  storedKeys: Record<string, StoredProviderKey>,
  providerID: unknown,
  url: string,
): string | undefined {
  if (typeof providerID !== "string" || !providerID) return undefined
  const stored = storedKeys[providerID]
  if (!stored) return undefined
  const normalize = (value: string) => value.trim().replace(/\/+$/, "")
  return normalize(stored.baseURL) === normalize(url) ? stored.key : undefined
}
