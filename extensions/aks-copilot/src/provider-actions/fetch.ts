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
          .then((r) => r.data ?? {})
          .catch(() => ({}))
      : Promise.resolve({})
  const kiloRequest = client.kilo
    .authStatus({ directory: dir }, { throwOnError: true })
    .then((r) => r.data)
    .catch(() => undefined)

  const [{ data: response }, authMethods, kiloAuth] = await Promise.all([
    client.provider.list({ directory: dir }, { throwOnError: true }),
    authRequest,
    kiloRequest,
  ])
  const authStates: Record<string, AuthState> = {}
  const storedKeys: Record<string, StoredProviderKey> = {}
  const all = response.all.map((item) => {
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
  delete authStates[KILO_PROVIDER_ID]
  if (kiloAuth?.authenticated && kiloAuth.type) authStates[KILO_PROVIDER_ID] = kiloAuth.type
  const organizationId = kiloAuth ? (kiloAuth.organizationId ?? null) : undefined
  const defaults = { ...response.default }
  if (organizationId) {
    const models = all.find((item) => item.id === KILO_PROVIDER_ID)?.models ?? {}
    const recommended = response.default[KILO_PROVIDER_ID]
    const model = recommended && Object.hasOwn(models, recommended) ? recommended : Object.keys(models).at(0)
    if (model) defaults[KILO_PROVIDER_ID] = model
    if (!model) delete defaults[KILO_PROVIDER_ID]
  }
  if (!kiloAuth) delete defaults[KILO_PROVIDER_ID]
  return {
    response: {
      ...response,
      all: kiloAuth ? all : all.filter((item) => item.id !== KILO_PROVIDER_ID),
      connected: kiloAuth ? response.connected : response.connected.filter((id) => id !== KILO_PROVIDER_ID),
      default: defaults,
    },
    authMethods,
    authStates,
    storedKeys,
    organizationId,
    ready: !!kiloAuth,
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
