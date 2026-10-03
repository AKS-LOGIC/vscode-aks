/**
 * Model selection, preferences, variants, favorites, and the catalog of
 * persisted selections. The provider/config contexts are passed in as deps.
 */
import { batch, createEffect, createMemo, onCleanup } from "solid-js"
import { produce, reconcile } from "solid-js/store"
import type { ExtensionMessage, ModelSelection } from "../../types/messages"
import { resolveModelSelection } from "../model-selection"
import { resolvePromptAgent } from "../session-agent"
import { getAgentModel, getSelected, getSessionModel } from "../session-model-store"
import { createModelPreferences } from "../session-model-preferences"
import { createModelSelector } from "../session-model-selector"
import { createPreferenceLoader } from "../session-preference-loader"
import { createSessionVariants } from "../session-variants"
import { preserveVariant, variantKey } from "../session-variant-store"
import {
  connectedDefaultSelection,
  KILO_PROVIDER_ID,
  parseModelString,
} from "../../../../src/shared/provider-model"
import type { SessionRuntime, SessionRuntimeDeps } from "./runtime"

export const RECENT_LIMIT = 5

export function createSessionModels(
  rt: SessionRuntime,
  deps: SessionRuntimeDeps & { provider: any; config: any },
) {
  const { post, onMessage, isConnected, provider, config } = deps
  const {
    store,
    setStore,
    currentSessionID,
    draftSessionID,
    userSetAgents,
    setUserSetAgents,
    preferredSelection,
    setPreferredSelection,
    preferencesReady,
    setPreferencesReady,
    submissionMap,
    isSubmitting,
    defaultAgent,
    agentForScope,
    selectedAgentName,
    pendingAgentSelection,
    pendingKiloModel,
    setPendingKiloModel,
    setCatalog,
    catalog,
    agents,
    agentNames,
    hideErrors,
  } = rt

  let remembered = false

  const pushRecent = (selection: ModelSelection) => {
    const key = `${selection.providerID}/${selection.modelID}`
    const filtered = store.recentModels.filter((r: ModelSelection) => `${r.providerID}/${r.modelID}` !== key)
    const updated = [selection, ...filtered].slice(0, RECENT_LIMIT)
    setStore("recentModels", updated)
    post({ type: "persistRecents", recents: updated })
  }

  function recordModelUsage(providerID?: string, modelID?: string) {
    if (!providerID || !modelID) return
    const key = `${providerID}/${modelID}`
    const current = store.modelUsageHistory[key] ?? { count: 0, lastUsed: 0 }
    setStore("modelUsageHistory", key, { count: current.count + 1, lastUsed: Date.now() })
    post({ type: "recordModelUsage", providerID, modelID })
  }

  /** Per-mode model from config (e.g. config.agent.code.model). */
  function getModeModel(agentName: string): ModelSelection | null {
    return parseModelString(config().agent?.[agentName]?.model)
  }

  /** Global default model from config (config.model). */
  function getGlobalModel(): ModelSelection | null {
    return parseModelString(config().model)
  }

  function environment() {
    return {
      providers: provider.providers(),
      connected: provider.connected(),
      ready: provider.ready(),
      organizationId: provider.organizationId(),
      defaults: provider.defaults(),
      getModeModel,
      getGlobalModel,
      fallback: connectedDefaultSelection(provider.connected(), provider.defaults()),
    }
  }

  function preferences() {
    return {
      modelSelections: store.modelSelections,
      sessionOverrides: store.sessionOverrides,
      agentSelections: store.agentSelections,
      recentModels: store.recentModels,
      userSetAgents: userSetAgents(),
      preferred: preferredSelection(),
    }
  }

  // Keep automatic defaults in sync until the user chooses a model.
  createEffect(() => {
    const agentName = selectedAgentName()
    if (userSetAgents()[agentName]) return
    const sel = resolveModelSelection({
      ...environment(),
      mode: getModeModel(agentName),
      global: getGlobalModel(),
      recent: store.recentModels,
    })
    setStore("modelSelections", agentName, sel && { ...sel })
  })

  const currentSelected = createMemo<ModelSelection | null>(() =>
    getSelected(preferences(), environment(), currentSessionID(), selectedAgentName()),
  )

  // Precedence: scoped override > per-agent global/default > config/default.
  function selected(sessionID?: string): ModelSelection | null {
    if (!sessionID) return currentSelected()
    return getSessionModel(preferences(), environment(), sessionID, defaultAgent())
  }

  const memory = createModelPreferences({
    store,
    model: (scope: string, id: string, model: ModelSelection) => setStore(scope as any, id, model),
    set: (key: string, value: string) => setStore("variantSelections", key, value),
    clear: (update: (store: any) => void) => setStore(produce((store: any) => update(store))),
    scopes: () => [currentSessionID(), draftSessionID(), ...Object.keys(submissionMap)],
    initialized: (id: string) =>
      /^(?:sidebar-)?pending:/.test(id) || isSubmitting(id) || store.messages[id] !== undefined,
    selected,
    defaults: (agent: string) =>
      preferredSelection() ??
      (userSetAgents()[agent] ? store.modelSelections[agent] : undefined) ??
      getModeModel(agent) ??
      getGlobalModel(),
    agent: agentForScope,
    variant: (id: string, model: ModelSelection) => variants.saved(model, agentForScope(id), id),
    recent: pushRecent,
    update: (agent: string, model: ModelSelection, variant: string) => {
      remembered = true
      setUserSetAgents((prev: Record<string, boolean>) => ({ ...prev, [agent]: true }))
      setPreferredSelection({ ...model, variant })
    },
    post,
  })
  const rememberSelection = memory.remember

  const variants = createSessionVariants({
    selections: () => store.variantSelections,
    set: (key: string, value: string) => setStore("variantSelections", key, value),
    selected,
    session: currentSessionID,
    agent: agentForScope,
    config: (agent: string) => config().agent?.[agent],
    find: provider.findModel,
    post,
    listen: onMessage,
    preferred: preferredSelection,
    remember: rememberSelection,
  })
  const { carry: carryVariant, list: variantList, agent: variantForAgent, current: currentVariant } = variants
  const selectVariant = variants.select
  const models = createModelSelector({
    current: currentSessionID,
    agent: agentForScope,
    selected,
    variant: variants.choice,
    apply: memory.apply,
    set: (id: string, selection: ModelSelection) => setStore("sessionOverrides", id, selection),
    carry: carryVariant,
    hide: hideErrors,
  })
  function selectModel(providerID: string, modelID: string, sessionID?: string) {
    const id = sessionID ?? currentSessionID()
    batch(() => {
      models.select(providerID, modelID, id)
      if (!id || /^(?:sidebar-)?pending:/.test(id)) {
        const model = { providerID, modelID }
        const agent = agentForScope(id)
        const value = store.variantSelections[variantKey(model, agent, id)] ?? variantForAgent(agent, model)
        const list = Object.keys(provider.findModel(model)?.variants ?? {})
        rememberSelection(agent, model, value === "" ? "" : preserveVariant(value, list))
      }
    })
  }

  function selectKiloModel(modelID?: string, agent?: string) {
    if (!modelID && !agent) return
    setPendingKiloModel({ ...(modelID && { modelID }), ...(agent && { agent }), after: catalog() })
    if (modelID) post({ type: "requestProviders" })
  }

  const unsubKiloModel = onMessage((message: ExtensionMessage) => {
    if (message.type === "providersLoaded") {
      setCatalog((value: number) => value + 1)
      return
    }
    if (message.type === "selectKiloModel") selectKiloModel(message.modelID, message.agent)
  })
  onCleanup(unsubKiloModel)

  createEffect(() => {
    const pending = pendingKiloModel()
    if (!pending || agents().length === 0 || (pending.modelID && catalog() <= pending.after)) return
    setPendingKiloModel(null)
    if (pending.modelID && !provider.providers()[KILO_PROVIDER_ID]?.models[pending.modelID]) {
      console.warn("[aks-copilot New] Ignoring unavailable aks_copilot catalog model:", pending.modelID)
      return
    }
    if (pending.agent && !agentNames().has(pending.agent)) {
      console.warn("[aks-copilot New] Ignoring unavailable aks_copilot agent:", pending.agent)
      return
    }
    if (pending.agent) rt.selectAgent(pending.agent)
    if (pending.modelID) selectModel(KILO_PROVIDER_ID, pending.modelID)
  })

  function submission(sessionID?: string, model = selected(sessionID)) {
    return {
      model: model ? { providerID: model.providerID, modelID: model.modelID } : undefined,
      variant: variants.request(sessionID),
      agent: resolvePromptAgent({
        sessionID,
        selections: store.agentSelections,
        pending: pendingAgentSelection(),
      }),
    }
  }

  function modelForAgent(agentName: string): ModelSelection | null {
    return getAgentModel(preferences(), environment(), agentName)
  }

  function toggleFavorite(providerID: string, modelID: string) {
    const key = `${providerID}/${modelID}`
    const idx = store.favoriteModels.findIndex((f: ModelSelection) => `${f.providerID}/${f.modelID}` === key)
    const updated =
      idx >= 0 ? store.favoriteModels.filter((_: unknown, i: number) => i !== idx) : [...store.favoriteModels, { providerID, modelID }]
    const action = idx >= 0 ? "remove" : "add"
    setStore("favoriteModels", updated)
    post({ type: "toggleFavorite", action, providerID, modelID })
  }

  // Load persisted per-mode model selections from model.json via extension host.
  // Uses replace semantics so an empty payload clears old entries.
  const unsubSelections = onMessage((message: ExtensionMessage) => {
    if (message.type !== "modelSelectionsLoaded") return
    batch(() => {
      const local =
        !preferencesReady() && remembered
          ? Object.fromEntries(
              Object.entries(store.modelSelections).filter(([name]) => userSetAgents()[name]),
            )
          : {}
      const selections = { ...message.selections, ...local }
      setStore("modelSelections", reconcile(selections))
      const flags: Record<string, boolean> = {}
      for (const name of Object.keys(selections)) {
        flags[name] = true
      }
      setUserSetAgents(flags)
      if (preferencesReady() || !remembered) setPreferredSelection(message.preferred)
      setPreferencesReady(true)
    })
  })
  const retryPreferences = createPreferenceLoader({
    ready: preferencesReady,
    connected: isConnected,
    request: () => post({ type: "requestModelSelections" }),
  })
  onCleanup(unsubSelections)

  // Load persisted recent models from extension globalState
  const unsubRecents = onMessage((message: ExtensionMessage) => {
    if (message.type !== "recentsLoaded") return
    setStore("recentModels", message.recents)
  })
  post({ type: "requestRecents" })
  onCleanup(unsubRecents)

  const unsubModelUsage = onMessage((message: ExtensionMessage) => {
    if (message.type !== "modelUsageLoaded") return
    setStore("modelUsageHistory", message.usage)
  })
  post({ type: "requestModelUsage" })
  onCleanup(unsubModelUsage)
  // Load persisted favorite models from extension globalState
  const unsubFavorites = onMessage((message: ExtensionMessage) => {
    if (message.type !== "favoritesLoaded") return
    setStore("favoriteModels", message.favorites)
  })
  post({ type: "requestFavorites" })
  onCleanup(unsubFavorites)

  onCleanup(variants.load())

  return {
    getModeModel,
    getGlobalModel,
    environment,
    preferences,
    selected,
    memory,
    variants,
    models,
    selectModel,
    selectKiloModel,
    carryVariant,
    variantList,
    variantForAgent,
    currentVariant,
    selectVariant,
    submission,
    modelForAgent,
    toggleFavorite,
    pushRecent,
    recordModelUsage,
    rememberSelection,
    retryPreferences,
  }
}
