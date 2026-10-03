/**
 * Reactive accessor for the centralized aks_copilot Gateway availability check.
 * Kept separate from `aks-copilot-enabled.ts` so the pure derivation stays testable
 * without pulling Solid/JSX context modules into unit tests.
 */

import { createMemo } from "solid-js"
import type { Accessor } from "solid-js"
import { deriveKiloEnabled } from "./aks-copilot-enabled"
import { useConfig } from "./config"
import { useProvider } from "./provider"

/** Reactive `kiloEnabled` for components inside the provider/config contexts. */
export function useKiloEnabled(): Accessor<boolean> {
  const provider = useProvider()
  const config = useConfig()
  return createMemo(() =>
    deriveKiloEnabled({
      providers: provider.providers(),
      authStates: provider.authStates(),
      disabled: config.config().disabled_providers,
      enabled: config.config().enabled_providers,
    }),
  )
}
