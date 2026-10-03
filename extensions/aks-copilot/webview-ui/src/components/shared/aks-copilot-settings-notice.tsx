/**
 * aks_copilot_settings_notice
 *
 * One-time startup notice shown when a saved model setting (default model,
 * small model, or autocomplete selection) points at a provider that is
 * disabled or signed out. Offers a single "pick a replacement" action that
 * opens the relevant Settings tab. Only one notice is shown per mount.
 */

import { createEffect, createSignal } from "solid-js"
import type { Component } from "solid-js"
import { showToast } from "@aks-copilot/ui/toast"
import { useConfig } from "../../context/config"
import { useProvider } from "../../context/provider"
import { useLanguage } from "../../context/language"
import { availableProviderIds, unavailableSetting, type ModelSettingKey } from "../../context/aks-copilot-enabled"

const SETTING_TAB: Record<ModelSettingKey, string> = {
  model: "models",
  smallModel: "models",
  autocomplete: "autocomplete",
}

export const aks_copilot_settings_notice: Component = () => {
  const config = useConfig()
  const provider = useProvider()
  const language = useLanguage()
  const [notified, setNotified] = createSignal(false)

  createEffect(() => {
    if (notified()) return
    if (config.loading()) return
    if (!provider.loaded?.()) return

    const cfg = config.config()
    const settings = config.settings()
    const autocompleteProvider =
      typeof settings["autocomplete.provider"] === "string" ? settings["autocomplete.provider"] : undefined
    const autocompleteModel =
      typeof settings["autocomplete.model"] === "string" ? settings["autocomplete.model"] : undefined
    const autocomplete =
      autocompleteProvider && autocompleteModel ? `${autocompleteProvider}/${autocompleteModel}` : undefined

    const available = availableProviderIds({
      providers: provider.providers(),
      connected: provider.connected(),
      authStates: provider.authStates(),
      disabled: cfg.disabled_providers,
      enabled: cfg.enabled_providers,
    })
    const stale = unavailableSetting({
      model: cfg.model,
      smallModel: cfg.small_model,
      autocomplete,
      available,
    })
    if (!stale) return

    setNotified(true)
    const tab = SETTING_TAB[stale.key]
    showToast({
      title: language.t("kilo.notice.unavailableProvider.title"),
      description: language.t("kilo.notice.unavailableProvider.description", { provider: stale.providerID }),
      persistent: true,
      actions: [
        {
          label: language.t("kilo.notice.unavailableProvider.action"),
          onClick: () => window.postMessage({ type: "navigate", view: "settings", tab }, window.origin),
        },
      ],
    })
  })

  return null
}
