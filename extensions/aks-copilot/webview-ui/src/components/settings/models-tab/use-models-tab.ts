import { createMemo } from "solid-js"
import { showToast } from "@aks-copilot/ui/toast"
import { useConfig } from "../../../context/config"
import { useLanguage } from "../../../context/language"
import { useProvider } from "../../../context/provider"
import { useSession } from "../../../context/session"
import { useSpeechToTextModels } from "../../../context/speech-to-text-models"
import { connectedDefaultSelection, parseModelString } from "../../../../../src/shared/provider-model"
import {
  hasCustomSpeechToTextSource,
  hasSpeechToTextAccess,
  selectedSpeechToTextModel,
} from "../../speech-to-text/availability"
import { speechToTextModelOptions } from "../../speech-to-text/model-selector"
import {
  AUTOCOMPLETE_SELECTOR_MODELS,
  getAutocompleteSelection,
  isKnownAutocompleteSelection,
} from "../autocomplete-model-selector"
import { preserveVariant } from "../../../context/session-variant-store"

/** State and handlers for the Models settings tab. */
export function useModelsTab() {
  const { config, settings, updateConfig, updateSetting, features } = useConfig()
  const language = useLanguage()
  const provider = useProvider()
  const session = useSession()
  const speechModels = useSpeechToTextModels()

  const autocompleteProvider = () => {
    const v = settings()["autocomplete.provider"]
    return typeof v === "string" ? v : undefined
  }
  const autocompleteModel = () => {
    const v = settings()["autocomplete.model"]
    return typeof v === "string" ? v : undefined
  }

  function handleModelSelect(configKey: "model" | "small_model") {
    return (providerID: string, modelID: string) => {
      if (!providerID || !modelID) {
        updateConfig({ [configKey]: null })
        return
      }
      updateConfig({ [configKey]: `${providerID}/${modelID}` })
    }
  }

  /** VS Code setting wins when present; otherwise the backend config value. */
  const smallModelValue = createMemo(() => {
    const fromSetting = settings()["model.smallModel"]
    if (typeof fromSetting === "string" && fromSetting) return fromSetting
    return config().small_model ?? ""
  })

  /** Effective fallback when unset: the first connected provider's default. */
  const smallModelFallback = createMemo(() => {
    const selection = connectedDefaultSelection(provider.connected(), provider.defaults())
    return selection ? `${selection.providerID}/${selection.modelID}` : "provider/model"
  })

  function handleSmallModelChange(value: string) {
    const next = value.trim()
    if (!next) {
      updateSetting("model.smallModel", null)
      updateConfig({ small_model: null })
      return
    }
    if (!parseModelString(next)) {
      // Fail loudly instead of silently saving an unusable model.
      showToast({ title: language.t("settings.providers.smallModel.invalid") })
      return
    }
    updateSetting("model.smallModel", next)
    updateConfig({ small_model: next })
  }

  const subagentModel = createMemo(() => parseModelString(config().subagent_model ?? undefined))
  const speechModel = createMemo(() => selectedSpeechToTextModel(config(), speechModels.models()))
  const speechOptions = createMemo(() => speechToTextModelOptions(speechModels.models()))
  const speechOption = createMemo(() => speechOptions().find((item) => item.value === speechModel()))
  const kiloReady = createMemo(() => hasSpeechToTextAccess(config(), provider.authStates()))
  const customSpeech = createMemo(() => hasCustomSpeechToTextSource(config()))

  function updateSpeech(patch: Record<string, string | null>) {
    updateConfig({ experimental: { ...config().experimental, ...patch } })
  }
  const variantKey = createMemo(() => config().subagent_model ?? undefined)
  const subagentVariants = createMemo(() => Object.keys(provider.findModel(subagentModel())?.variants ?? {}))
  const subagentVariant = createMemo(() => {
    const key = variantKey()
    if (!key) return undefined
    const value = config().subagent_variant_overrides?.[key]
    if (value) return value
    return config().subagent_model === key ? (config().subagent_variant ?? undefined) : undefined
  })

  function handleSubagentModelSelect(providerID: string, modelID: string) {
    if (!providerID || !modelID) {
      updateConfig({ subagent_model: null, subagent_variant: null })
      return
    }
    const value = `${providerID}/${modelID}`
    const list = Object.keys(provider.findModel({ providerID, modelID })?.variants ?? {})
    const next = preserveVariant(subagentVariant(), list)
    updateConfig({
      subagent_model: value,
      ...(config().subagent_model === value ? {} : { subagent_variant: null }),
      ...(next ? { subagent_variant_overrides: { ...config().subagent_variant_overrides, [value]: next } } : {}),
    })
  }

  function updateSubagentVariant(value: string | null) {
    const key = variantKey()
    if (!key) return
    updateConfig({
      subagent_variant_overrides: { [key]: value },
      ...(config().subagent_model === key ? { subagent_variant: null } : {}),
    })
  }

  const allAgents = createMemo(() => session.agents())

  function handleModeModelSelect(agentName: string) {
    return (providerID: string, modelID: string) => {
      if (!providerID || !modelID) {
        updateConfig({ agent: { [agentName]: { model: null } } })
        return
      }
      const current = config().agent?.[agentName]?.variant ?? undefined
      const list = Object.keys(provider.findModel({ providerID, modelID })?.variants ?? {})
      const next = preserveVariant(current, list)
      updateConfig({
        agent: {
          [agentName]: {
            model: `${providerID}/${modelID}`,
            ...(current && !list.includes(current) ? { variant: next ?? null } : {}),
          },
        },
      })
    }
  }

  function handleAutocompleteModelSelect(providerID: string, modelID: string) {
    if (!providerID || !modelID) {
      // Clearing both keys reverts to the resolved server-side default. Users
      // who pick "Not set" follow future default changes automatically.
      updateSetting("autocomplete.provider", null)
      updateSetting("autocomplete.model", null)
      return
    }
    updateSetting("autocomplete.provider", providerID)
    updateSetting("autocomplete.model", modelID)
  }

  /** Current pair when it is not one of the curated autocomplete models. */
  const customAutocompleteValue = createMemo(() => {
    const provider = autocompleteProvider()
    const model = autocompleteModel()
    if (!provider || !model) return ""
    return isKnownAutocompleteSelection(provider, model) ? "" : `${provider}/${model}`
  })

  function handleCustomAutocomplete(value: string) {
    const next = value.trim()
    if (!next) {
      updateSetting("autocomplete.provider", null)
      updateSetting("autocomplete.model", null)
      return
    }
    const parsed = parseModelString(next)
    if (!parsed) {
      showToast({ title: language.t("settings.autocomplete.model.invalid") })
      return
    }
    updateSetting("autocomplete.provider", parsed.providerID)
    updateSetting("autocomplete.model", parsed.modelID)
  }

  return {
    config,
    settings,
    updateConfig,
    updateSetting,
    features,
    language,
    provider,
    providerConnected: provider.connected,
    providerAuthStates: provider.authStates,
    handleModelSelect,
    smallModelValue,
    smallModelFallback,
    handleSmallModelChange,
    subagentModel,
    subagentVariants,
    subagentVariant,
    handleSubagentModelSelect,
    updateSubagentVariant,
    allAgents,
    handleModeModelSelect,
    handleAutocompleteModelSelect,
    customAutocompleteValue,
    handleCustomAutocomplete,
    speechOptions,
    speechOption,
    kiloReady,
    customSpeech,
    updateSpeech,
    autocompleteSelection: () => getAutocompleteSelection(autocompleteProvider(), autocompleteModel()),
    AUTOCOMPLETE_SELECTOR_MODELS,
  }
}
