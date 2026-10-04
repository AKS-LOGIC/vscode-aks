import { PROVIDER_TEMPLATES } from "../../../../../src/shared/provider-templates"
import { createMemo, createSignal, onCleanup } from "solid-js"
import { useDialog } from "@aks-copilot/ui/context/dialog"
import { showToast } from "@aks-copilot/ui/toast"

import { useConfig } from "../../../context/config"
import { useLanguage } from "../../../context/language"
import { useProvider } from "../../../context/provider"
import { useServer } from "../../../context/server"
import { useVSCode } from "../../../context/vscode"
import type { Provider } from "../../../types/messages"
import CustomProviderDialog from "../CustomProviderDialog"
import ProviderConnectDialog from "../ProviderConnectDialog"
import { isPopularProvider, sortProviders } from "../provider-catalog"
import {
  addDisabledProvider,
  canChangeProviderKey,
  disabledProviderOptions,
  providersWithKiloFallback,
  removeDisabledProvider,
  visibleConnectedIds,
} from "../provider-visibility"
import { isCustomProviderPackage, KILO_PROVIDER_ID } from "../../../../../src/shared/provider-model"
import { createProviderAction } from "../../../utils/provider-action"

export type ProviderSource = "env" | "api" | "config" | "custom"
export type ProviderOption = { value: string; label: string }

/** Shared state and handlers for the Providers settings tab. */
export function useProvidersTab() {
  const dialog = useDialog()
  const { config, updateConfig } = useConfig()
  const provider = useProvider()
  const language = useLanguage()
  const server = useServer()
  const vscode = useVSCode()
  const action = createProviderAction(vscode)
  const [disabled, setDisabled] = createSignal<ProviderOption | undefined>()

  onCleanup(action.dispose)

  const kiloLoggedIn = createMemo(() => !!provider.authStates()[KILO_PROVIDER_ID])

  const connectedProviders = createMemo(() => {
    const ids = visibleConnectedIds(provider.connected(), provider.authStates())
    const all = provider.providers()
    return ids
      .filter((id) => id !== KILO_PROVIDER_ID)
      .map((id) => all[id])
      .filter((item): item is Provider => !!item)
  })

  /**
   * Providers the engine does not report but the extension knows how to connect
   * (e.g. DevPass), synthesised from PROVIDER_TEMPLATES so they are first-class
   * rows with a sign-in action rather than hidden behind "Add Provider".
   */
  const templateProviders = createMemo(() => {
    return Object.values(PROVIDER_TEMPLATES).map((template) => ({
      id: template.id,
      name: template.name,
      source: "custom" as const,
      env: template.env,
      options: { npm: template.npm, baseURL: template.baseURL },
      models: Object.fromEntries(
        Object.entries(template.models).map(([modelID, model]) => [modelID, { id: modelID, name: model.name }]),
      ),
    }))
  })

  const popularProviders = createMemo(() => {
    const connected = new Set(provider.connected())
    const disabled = new Set(config().disabled_providers ?? [])
    // Templates take precedence over engine-reported entries. The engine may
    // report devpass as an `env` provider, which carries no key field, whereas
    // the template knows the base URL and env var and opens an API-key form.
    // Skipping the template when the engine already knows the id left those
    // providers with no way to enter a key.
    const templated = new Set(Object.keys(PROVIDER_TEMPLATES))
    const all = [
      ...templateProviders(),
      ...Object.values(provider.providers()).filter(
        (item) => !templated.has(item.id) && isPopularProvider(item),
      ),
    ]
    return sortProviders(
      all.filter((item) => item.id !== KILO_PROVIDER_ID && !connected.has(item.id) && !disabled.has(item.id)),
    )
  })

  const disabledProviders = createMemo(() => config().disabled_providers ?? [])
  const disabledIds = createMemo(() => new Set(disabledProviders()))
  const providers = createMemo(() => providersWithKiloFallback(provider.providers()))
  const disabledOptions = createMemo(() => disabledProviderOptions(providers(), disabledProviders()))

  function source(item: Provider): ProviderSource | undefined {
    if (!("source" in item)) return
    const value = (item as Provider & { source?: string }).source
    if (value === "env" || value === "api" || value === "config" || value === "custom") return value
    return
  }

  function sourceTag(item: Provider) {
    if (item.id === "anaconda-desktop") return language.t("settings.providers.tag.local")
    const current = source(item)
    if (current === "env") return language.t("settings.providers.tag.environment")
    if (current === "api") return language.t("provider.connect.method.apiKey")
    if (current === "config") {
      const cfg = config().provider?.[item.id]
      if (isCustomProviderPackage(cfg?.npm)) return language.t("settings.providers.tag.custom")
      return language.t("settings.providers.tag.config")
    }
    if (item.id === "openai" && current === "custom") return language.t("settings.providers.tag.chatgpt")
    if (current === "custom") return language.t("settings.providers.tag.custom")
    return language.t("settings.providers.tag.other")
  }

  function canDisconnect(item: Provider) {
    return source(item) !== "env"
  }

  function isCustom(item: Provider) {
    const cfg = config().provider?.[item.id]
    return isCustomProviderPackage(cfg?.npm)
  }

  function editProvider(item: Provider) {
    const cfg = config().provider?.[item.id]
    if (!cfg) return
    dialog.show(() => <CustomProviderDialog existing={{ providerID: item.id, name: item.name, config: cfg }} />)
  }

  function disconnect(providerID: string, name: string) {
    action.send(
      { type: "disconnectProvider", providerID },
      {
        onDisconnected: () => {
          showToast({
            variant: "success",
            icon: "circle-check",
            title: language.t("provider.disconnect.toast.disconnected.title", { provider: name }),
            description: language.t("provider.disconnect.toast.disconnected.description", { provider: name }),
          })
        },
        onError: (message) => {
          showToast({ title: language.t("common.requestFailed"), description: message.message })
        },
      },
    )
  }

  function disableProvider(providerID: string) {
    updateConfig({ disabled_providers: addDisabledProvider(disabledProviders(), providerID) })
  }

  function enableProvider(providerID: string) {
    updateConfig({ disabled_providers: removeDisabledProvider(disabledProviders(), providerID) })
  }

  function disabledName(id: string) {
    const item = providers()[id]
    return item?.name ?? id
  }

  function connectProvider(item: Provider) {
    if (item.id === KILO_PROVIDER_ID) {
      // Route aks_copilot Gateway sign-in through the Profile view so the user sees
      // the full device-auth UI (URL, QR, code, timer, cancel). Triggering
      // `startLogin()` from here alone would run the flow silently with no
      // way to recover if the browser is dismissed.
      server.goToLogin()
      return
    }
    dialog.show(() => <ProviderConnectDialog providerID={item.id} />)
  }

  function connectChatGPT(item: Provider) {
    dialog.show(() => <ProviderConnectDialog providerID={item.id} oauthOnly />)
  }

  function chatgpt(item: Provider) {
    if (item.id !== "openai") return false
    if (source(item) === "custom") return false
    return (provider.authMethods()[item.id] ?? []).some((method) => method.type === "oauth")
  }

  const canChangeKey = (item: Provider) =>
    canChangeProviderKey(item, config().provider?.[item.id], provider.authMethods()[item.id])

  return {
    language,
    config,
    provider,
    server,
    dialog,
    disabled,
    setDisabled,
    kiloLoggedIn,
    connectedProviders,
    popularProviders,
    disabledProviders,
    disabledIds,
    providers,
    disabledOptions,
    source,
    sourceTag,
    canDisconnect,
    isCustom,
    editProvider,
    disconnect,
    disableProvider,
    enableProvider,
    disabledName,
    connectProvider,
    connectChatGPT,
    chatgpt,
    canChangeKey,
  }
}

export type ProvidersTabContext = ReturnType<typeof useProvidersTab>
