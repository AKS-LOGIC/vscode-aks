import type { Accessor, Setter } from "solid-js"
import type {
  Config,
  ConfigCollections,
  ExtensionMessage,
  FeatureFlags,
  SettingsConfigBinding,
  WebviewMessage,
} from "../../types/messages"
import { mergeScopedConfig, resolveConfig } from "../../utils/config-utils"
import { splitConfigByScope } from "../../utils/config-scope"

function has(value: Record<string, unknown>) {
  return Object.keys(value).length > 0
}

export { has }

export interface SaveError {
  message: string
  details?: string
}

export type ConfigBindings = { global?: SettingsConfigBinding; project?: SettingsConfigBinding }

export interface ConfigMessageStore {
  saving: Accessor<boolean>
  draft: Accessor<Partial<Config>>
  globalDraft: Accessor<Partial<Config>>
  projectDraft: Accessor<Partial<Config>>
  bindings: Accessor<ConfigBindings>
  isDirty: Accessor<boolean>
  setConfig: Setter<Config>
  setGlobalConfig: Setter<Config>
  setProjectConfig: Setter<Config>
  setCollections: Setter<ConfigCollections>
  setFeatures: Setter<FeatureFlags>
  setSaved: Setter<Config>
  setSavedGlobal: Setter<Config>
  setSavedProject: Setter<Config>
  setBindings: Setter<ConfigBindings>
  setSaving: Setter<boolean>
  setSaveError: Setter<SaveError | null>
  setDraft: Setter<Partial<Config>>
  setGlobalDraft: Setter<Partial<Config>>
  setProjectDraft: Setter<Partial<Config>>
  setLoading: Setter<boolean>
  mergeSettings: (patch: Record<string, unknown>) => void
  postMessage: (message: WebviewMessage) => void
}

function loadedSettings(message: ExtensionMessage): Record<string, unknown> | undefined {
  if (message.type === "autocompleteSettingsLoaded") {
    return {
      "autocomplete.enableAutoTrigger": message.settings.enableAutoTrigger,
      "autocomplete.enableSmartInlineTaskKeybinding": message.settings.enableSmartInlineTaskKeybinding,
      "autocomplete.enableChatAutocomplete": message.settings.enableChatAutocomplete,
      "autocomplete.provider": message.settings.provider,
      "autocomplete.model": message.settings.model,
    }
  }
  if (message.type === "indexingSettingsLoaded") {
    return { "indexing.showButtonWhenDisabled": message.settings.showButtonWhenDisabled }
  }
  if (message.type === "chatSettingsLoaded") {
    return { "chat.shiftTabCyclesVariant": message.settings.shiftTabCyclesVariant }
  }
  if (message.type === "throughputSettingLoaded") return { showTokenThroughput: message.visible }
  if (message.type === "autoApprovalReasonSettingLoaded") return { showAutoApprovalReason: message.visible }
  if (message.type === "pushFixesSettingLoaded") return { "agentManager.pushFixes": message.enabled }
}

export function handleConfigMessage(message: ExtensionMessage, s: ConfigMessageStore) {
  const patch = loadedSettings(message)
  if (patch) return s.mergeSettings(patch)
  if (message.type === "configLoaded") {
    if (s.saving()) return
    s.setConfig(resolveConfig(message.config, s.draft(), has(s.draft() as Record<string, unknown>)))
    s.setFeatures(message.features)
    s.setSaved(message.config)
    s.setBindings(message.bindings ?? s.bindings())
    if (message.settings) s.mergeSettings(message.settings)
    if (message.globalConfig !== undefined) {
      s.setGlobalConfig(mergeScopedConfig(message.globalConfig, s.globalDraft()))
      s.setSavedGlobal(message.globalConfig)
    }
    if (message.projectConfig !== undefined) {
      s.setProjectConfig(mergeScopedConfig(message.projectConfig, s.projectDraft()))
      s.setSavedProject(message.projectConfig)
    }
    if (message.collections !== undefined) s.setCollections(message.collections)
    s.setLoading?.(false)
    return
  }
  if (message.type === "globalConfigLoaded") {
    if (s.saving()) return
    s.setGlobalConfig(mergeScopedConfig(message.config, s.globalDraft()))
    s.setSavedGlobal(message.config)
    return
  }
  if (message.type === "configUpdated") {
    if (s.saving()) {
      // This configUpdated is the confirmation of our saveConfig() write.
      s.setSaving(false)
      s.setDraft({})
      s.setGlobalDraft({})
      s.setProjectDraft({})
      s.setSaveError(null)
      s.setConfig(message.config)
      if (message.globalConfig !== undefined) {
        s.setGlobalConfig(mergeScopedConfig(message.globalConfig, s.globalDraft()))
        s.setSavedGlobal(message.globalConfig)
      }
      if (message.projectConfig !== undefined) {
        s.setProjectConfig(message.projectConfig)
        s.setSavedProject(message.projectConfig)
      }
      if (message.collections !== undefined) s.setCollections(message.collections)
      s.setFeatures(message.features)
      s.setBindings(message.bindings ?? s.bindings())
    } else {
      // configUpdated from a different source (e.g. PermissionDock save).
      s.setConfig(resolveConfig(message.config, s.draft(), has(s.draft() as Record<string, unknown>)))
      if (message.globalConfig !== undefined) {
        s.setGlobalConfig(mergeScopedConfig(message.globalConfig, s.globalDraft()))
        s.setSavedGlobal(message.globalConfig)
      }
      if (message.projectConfig !== undefined) {
        s.setProjectConfig(mergeScopedConfig(message.projectConfig, s.projectDraft()))
        s.setSavedProject(message.projectConfig)
      }
      if (message.collections !== undefined) s.setCollections(message.collections)
      s.setFeatures(message.features)
      s.setBindings(message.bindings ?? s.bindings())
    }
    if (message.settings) s.mergeSettings(message.settings)
    s.setSaved(message.config)
    return
  }
}

export function handleConfigExpired(message: ExtensionMessage, s: ConfigMessageStore) {
  if (message.type !== "configBindingExpired") return
  s.setBindings({})
  if (s.isDirty()) {
    s.setSaveError({ message: "The Settings project changed. Discard or reload before saving." })
    return
  }
  s.postMessage({ type: "requestConfig" })
}

export function handleConfigFailure(message: ExtensionMessage, s: ConfigMessageStore) {
  if (message.type !== "configUpdateFailed") return
  s.setSaving(false)
  if (message.completedScopes?.length) {
    const split = splitConfigByScope(s.draft())
    const remaining = message.completedScopes.includes("global")
      ? split.project
      : message.completedScopes.includes("project")
        ? split.global
        : s.draft()
    s.setDraft(message.completedScopes.length === 2 ? {} : remaining)
  }
  if (message.completedScopes?.includes("global")) {
    s.setGlobalDraft({})
    if (message.globalConfig) {
      s.setGlobalConfig(message.globalConfig)
      s.setSavedGlobal(message.globalConfig)
    }
  }
  if (message.completedScopes?.includes("project")) {
    s.setProjectDraft({})
    if (message.projectConfig) {
      s.setProjectConfig(message.projectConfig)
      s.setSavedProject(message.projectConfig)
    }
  }
  if (message.config) {
    s.setConfig(resolveConfig(message.config, s.draft(), has(s.draft() as Record<string, unknown>)))
    s.setSaved(message.config)
  }
  if (message.bindings) s.setBindings(message.bindings)
  s.setSaveError({ message: message.message, details: message.details })
}

export function handleIndexingLoaded(message: ExtensionMessage, s: ConfigMessageStore) {
  if (message.type !== "indexingSettingsLoaded") return
  s.mergeSettings({
    "indexing.showButtonWhenDisabled": message.settings.showButtonWhenDisabled,
    "indexing.consent": message.settings.consent,
    "indexing.projects": message.settings.projects,
    "indexing.projectId": message.settings.projectId,
  })
}

export function handleChatLoaded(message: ExtensionMessage, s: ConfigMessageStore) {
  if (message.type !== "chatSettingsLoaded") return
  s.mergeSettings({
    "chat.shiftTabCyclesVariant": message.settings.shiftTabCyclesVariant,
  })
}
