import { createMemo, createSignal } from "solid-js"
import { DEFAULT_VECTOR_STORE, isFileExtension, parseFileExtensions } from "@aks-copilot/indexing/config"
import { formatKiloEmbeddingModelLabel, getKiloEmbeddingModel } from "@aks-copilot/indexing/embedding-models"

import { useConfig } from "../../../context/config"
import { useIndexing } from "../../../context/indexing"
import { useKiloEmbeddingModels } from "../../../context/aks-copilot-embedding-models"
import { useLanguage } from "../../../context/language"
import { useProvider } from "../../../context/provider"
import { useServer } from "../../../context/server"
import { useVSCode } from "../../../context/vscode"
import type { IndexingConfig, IndexingProvider as ProviderId } from "../../../types/messages"
import { KILO_PROVIDER_ID } from "../../../../../src/shared/provider-model"
import {
  indexingConfig,
  indexingDescription,
  indexingEnabled,
  indexingEnabledInherited,
  indexingInheritance,
  indexingSource,
  indexingUpdate,
  type IndexingScope,
} from "../indexing-tab-state"
import { allProviders, providerFields, sourceLabel, type Project, type TuningKey } from "./constants"

/** State and handlers for the Indexing settings tab. */
export function useIndexingTab() {
  const { globalConfig, projectConfig, settings, updateGlobalConfig, updateProjectConfig, updateSetting } = useConfig()
  const indexing = useIndexing()
  const embeds = useKiloEmbeddingModels()
  const language = useLanguage()
  const provider = useProvider()
  const server = useServer()
  const vscode = useVSCode()
  const [providerDrafts, setProviderDrafts] = createSignal<Record<string, string>>({})
  const [storeDrafts, setStoreDrafts] = createSignal<Record<string, string>>({})
  const [tuningDrafts, setTuningDrafts] = createSignal<Record<string, string>>({})
  const [extensionDrafts, setExtensionDrafts] = createSignal<Record<string, string>>({})
  const [extensionErrors, setExtensionErrors] = createSignal<Record<string, string>>({})
  const [scope, setScope] = createSignal<IndexingScope>("global")

  const globalCfg = createMemo<IndexingConfig>(() => globalConfig().indexing ?? {})
  const projectCfg = createMemo<IndexingConfig>(() => projectConfig().indexing ?? {})
  const raw = createMemo<IndexingConfig>(() => (scope() === "global" ? globalCfg() : projectCfg()))
  const cfg = createMemo<IndexingConfig>(() => indexingConfig(scope(), globalCfg(), projectCfg()))
  const enabled = createMemo(() => indexingEnabled(scope(), globalCfg(), projectCfg()))
  const inherited = createMemo(() => indexingEnabledInherited(scope(), globalCfg(), projectCfg()))
  const consent = createMemo(() => settings()["indexing.consent"] === true)
  const projects = createMemo(() => (settings()["indexing.projects"] as Project[] | undefined) ?? [])
  const projectId = createMemo(() => settings()["indexing.projectId"] as string | undefined)
  const project = createMemo(() => projects().find((item) => item.id === projectId()))
  const inheritance = (paths: readonly (readonly string[])[]) =>
    indexingInheritance(scope(), globalCfg(), projectCfg(), paths)
  const tag = (current: IndexingScope, paths: readonly (readonly string[])[]) =>
    sourceLabel(indexingSource(current, globalCfg(), projectCfg(), paths)) || undefined
  const description = (value: string, paths: readonly (readonly string[])[]) =>
    indexingDescription(value, inheritance(paths))
  const changeScope = (next: IndexingScope) => {
    // Blur first so a pending field edit commits against the scope it was typed in.
    const active = document.activeElement
    if (active instanceof HTMLElement) active.blur()
    setScope(next)
  }

  const updateIndexing = (partial: IndexingConfig) => {
    const patch = { indexing: indexingUpdate(scope(), globalCfg(), projectCfg(), partial) }
    if (scope() === "global") {
      updateGlobalConfig(patch)
      return
    }
    updateProjectConfig(patch)
  }

  const vectorStore = () => cfg().vectorStore ?? DEFAULT_VECTOR_STORE
  const kiloDefault = () =>
    getKiloEmbeddingModel(embeds.catalog().defaultModel, embeds.catalog())?.id ?? embeds.catalog().defaultModel
  const kiloModels = createMemo(() =>
    embeds.catalog().models.map((model) => ({
      value: model.id,
      label: formatKiloEmbeddingModelLabel(model),
    })),
  )
  const knownKiloModel = (model: string | null | undefined) =>
    getKiloEmbeddingModel(model ?? undefined, embeds.catalog())?.id
  const kiloValue = () => knownKiloModel(cfg().model) ?? kiloDefault()
  const kiloAvailable = () => !!server.profileData() || provider.authStates()[KILO_PROVIDER_ID] !== undefined
  const selectedProvider = () => cfg().provider ?? (kiloAvailable() ? "kilo" : undefined)
  const staleKiloModel = () => selectedProvider() === "kilo" && !!cfg().model && !knownKiloModel(cfg().model)
  const providers = createMemo(() =>
    allProviders.filter((item) => item.value !== "kilo" || kiloAvailable() || selectedProvider() === "kilo"),
  )
  const fields = createMemo(() => providerFields(selectedProvider()))

  const saveProvider = (next: ProviderId | undefined) => {
    if (next === "kilo") {
      const model = knownKiloModel(cfg().model) ?? (kiloDefault() || null)
      updateIndexing({
        provider: next,
        model,
        dimension: null,
      })
      return
    }
    // Preserve the user's model when switching between non-aks_copilot providers and
    // never drop an explicit dimension; the backend/probe resolves it instead.
    const model = selectedProvider() === "kilo" ? null : (cfg().model?.trim() ?? "") || null
    updateIndexing({ provider: next, model })
  }

  /** Machine-local consent for the selected project; never written to config. */
  const saveConsent = (granted: boolean) => {
    const id = projectId()
    if (id) vscode.postMessage({ type: "setIndexingConsent", projectId: id, enabled: granted })
  }

  const saveEnabled = (next: boolean) => {
    if (next && !cfg().provider && kiloAvailable()) {
      updateIndexing({
        enabled: next,
        provider: "kilo",
        model: knownKiloModel(cfg().model) ?? (kiloDefault() || null),
        dimension: null,
      })
      return
    }
    updateIndexing({ enabled: next })
  }

  const saveModel = (value: string) => {
    if (selectedProvider() === "kilo") return
    const trimmed = value.trim()
    updateIndexing({ model: trimmed || null })
  }

  const providerValue = (group: string, key: string) => {
    const draftKey = `${scope()}.${group}.${key}`
    const draft = providerDrafts()[draftKey]
    if (draft !== undefined) return draft
    const value = (cfg()[group as keyof IndexingConfig] as Record<string, string | undefined> | undefined)?.[key]
    return value ?? ""
  }

  const storeValue = (group: "qdrant" | "lancedb", key: string) => {
    const draftKey = `${scope()}.${group}.${key}`
    const draft = storeDrafts()[draftKey]
    if (draft !== undefined) return draft
    const value = (cfg()[group] as Record<string, string | undefined> | undefined)?.[key]
    return value ?? ""
  }

  const saveProviderField = (group: ProviderId, key: string, value: string) => {
    const current = (raw()[group] as Record<string, string | undefined> | undefined) ?? {}
    updateIndexing({ [group]: { ...current, [key]: value.trim() || undefined } })
    const draftKey = `${scope()}.${group}.${key}`
    setProviderDrafts((prev) => Object.fromEntries(Object.entries(prev).filter(([entry]) => entry !== draftKey)))
  }

  const saveStoreField = (group: "qdrant" | "lancedb", key: string, value: string) => {
    const current = (raw()[group] as Record<string, string | undefined> | undefined) ?? {}
    updateIndexing({ [group]: { ...current, [key]: value.trim() || undefined } })
    const draftKey = `${scope()}.${group}.${key}`
    setStoreDrafts((prev) => Object.fromEntries(Object.entries(prev).filter(([entry]) => entry !== draftKey)))
  }

  const saveNumber = (
    key: TuningKey | "dimension",
    value: string,
    options?: { integer?: boolean; min?: number; max?: number },
  ) => {
    const trimmed = value.trim()
    if (!trimmed) {
      updateIndexing({ [key]: key === "dimension" ? null : undefined })
      if (key !== "dimension") {
        const draftKey = `${scope()}.${key}`
        setTuningDrafts((prev) => Object.fromEntries(Object.entries(prev).filter(([entry]) => entry !== draftKey)))
      }
      return
    }

    const num = Number(trimmed)
    if (Number.isNaN(num)) return
    if (options?.integer && !Number.isInteger(num)) return
    if (options?.min !== undefined && num < options.min) return
    if (options?.max !== undefined && num > options.max) return
    updateIndexing({ [key]: num })
    if (key !== "dimension") {
      const draftKey = `${scope()}.${key}`
      setTuningDrafts((prev) => Object.fromEntries(Object.entries(prev).filter(([entry]) => entry !== draftKey)))
    }
  }

  const tuningValue = (key: TuningKey) => {
    const draft = tuningDrafts()[`${scope()}.${key}`]
    if (draft !== undefined) return draft
    const value = cfg()[key]
    return value === undefined ? "" : String(value)
  }

  const extensionValue = () => {
    const draft = extensionDrafts()[scope()]
    if (draft !== undefined) return draft
    return cfg().fileExtensions?.join(", ") ?? ""
  }

  const saveExtensions = (value: string) => {
    const values = value
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean)
    const invalid = values.find((item) => !isFileExtension(item))
    if (invalid) {
      setExtensionErrors((prev) => ({
        ...prev,
        [scope()]: language.t("settings.indexing.fileExtensions.invalid", { extension: invalid }),
      }))
      return
    }
    updateIndexing({ fileExtensions: parseFileExtensions(value) })
    setExtensionDrafts((prev) => Object.fromEntries(Object.entries(prev).filter(([entry]) => entry !== scope())))
    setExtensionErrors((prev) => Object.fromEntries(Object.entries(prev).filter(([entry]) => entry !== scope())))
  }

  return {
    language,
    settings,
    updateSetting,
    vscode,
    indexing,
    scope,
    changeScope,
    cfg,
    enabled,
    inherited,
    consent,
    projects,
    project,
    description,
    tag,
    vectorStore,
    kiloModels,
    kiloValue,
    kiloDefault,
    kiloAvailable,
    staleKiloModel,
    selectedProvider,
    providers,
    fields,
    providerFields,
    updateIndexing,
    saveProvider,
    saveConsent,
    saveEnabled,
    saveModel,
    providerValue,
    storeValue,
    saveProviderField,
    saveStoreField,
    saveNumber,
    tuningValue,
    extensionValue,
    saveExtensions,
    extensionErrors,
    setProviderDrafts,
    setStoreDrafts,
    setTuningDrafts,
    setExtensionDrafts,
  }
}

export type IndexingTabContext = ReturnType<typeof useIndexingTab>
