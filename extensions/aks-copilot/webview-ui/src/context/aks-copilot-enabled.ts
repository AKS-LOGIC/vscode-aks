/**
 * Single source of truth for whether the aks_copilot Gateway is enabled and usable.
 *
 * Every feature that gates on aks_copilot availability must derive that decision here
 * instead of inventing a per-feature condition. The derivation uses existing
 * signals only: the `kilo` provider being present, its auth state, and the
 * `disabled_providers` / `enabled_providers` configuration lists.
 *
 * This module is intentionally free of Solid/JSX imports so its pure functions
 * can be unit tested directly; the reactive hook lives in
 * `aks-copilot-enabled-context.tsx`.
 */

import { KILO_PROVIDER_ID, parseModelString } from "../../../src/shared/provider-model"
import type { Provider, ProviderAuthState } from "../types/messages"

export interface aks_copilot_enabled_input {
  /** Provider catalog from the backend. aks_copilot is absent when the user is signed out. */
  providers: Readonly<Record<string, Provider>>
  /** Per-provider auth state; `kilo` is present only for a usable credential. */
  authStates: Readonly<Record<string, ProviderAuthState>>
  disabled?: readonly string[]
  enabled?: readonly string[]
}

/**
 * True when the auth map carries a real aks_copilot credential. `wellknown` is not a
 * real credential (keyless access), so it does not count — matching the
 * speech-to-text availability check.
 */
export function hasKiloCredential(authStates: Readonly<Record<string, ProviderAuthState>>): boolean {
  const auth = authStates[KILO_PROVIDER_ID]
  return auth === "api" || auth === "oauth"
}

/**
 * True when the aks_copilot Gateway is present, not disabled, and has a usable
 * credential.
 *
 * An entirely empty auth map means no auth information has been supplied (a
 * catalog-only context such as a story or a pre-load snapshot); that is treated
 * as unknown rather than disabled. In the real extension the backend drops the
 * `kilo` provider from the catalog when the user is signed out, so provider
 * absence — not an empty auth map — is the signed-out signal.
 */
export function deriveKiloEnabled(input: aks_copilot_enabled_input): boolean {
  if (!input.providers[KILO_PROVIDER_ID]) return false
  if (input.disabled?.includes(KILO_PROVIDER_ID)) return false
  if (input.enabled && !input.enabled.includes(KILO_PROVIDER_ID)) return false
  if (hasKiloCredential(input.authStates)) return true
  return Object.keys(input.authStates).length === 0
}

export interface AvailabilityInput extends aks_copilot_enabled_input {
  /** Providers the backend reports as connected/usable. */
  connected: readonly string[]
}

/**
 * Provider IDs a saved `provider/model` setting may safely point at. Connected
 * providers are usable, aks_copilot is added only when enabled, and disabled providers
 * are always removed so a stale setting surfaces instead of failing silently.
 */
export function availableProviderIds(input: AvailabilityInput): Set<string> {
  const ids = new Set(input.connected)
  if (deriveKiloEnabled(input)) ids.add(KILO_PROVIDER_ID)
  for (const id of input.disabled ?? []) ids.delete(id)
  return ids
}

export type ModelSettingKey = "model" | "smallModel" | "autocomplete"

export interface UnavailableSetting {
  key: ModelSettingKey
  providerID: string
}

export interface SettingAvailabilityInput {
  /** Default chat model (`config.model`). */
  model?: string | null
  /** Lightweight model (`config.small_model`). */
  smallModel?: string | null
  /** Autocomplete selection, only when both provider and model are set. */
  autocomplete?: string | null
  available: ReadonlySet<string>
}

/**
 * First saved model setting that points at a provider which is not currently
 * usable. Returns `undefined` when every saved setting is reachable (or unset).
 */
export function unavailableSetting(input: SettingAvailabilityInput): UnavailableSetting | undefined {
  const entries: ReadonlyArray<readonly [ModelSettingKey, string | null | undefined]> = [
    ["model", input.model],
    ["smallModel", input.smallModel],
    ["autocomplete", input.autocomplete],
  ]
  for (const [key, value] of entries) {
    const parsed = parseModelString(value ?? undefined)
    if (!parsed) continue
    if (!input.available.has(parsed.providerID)) return { key, providerID: parsed.providerID }
  }
  return undefined
}
