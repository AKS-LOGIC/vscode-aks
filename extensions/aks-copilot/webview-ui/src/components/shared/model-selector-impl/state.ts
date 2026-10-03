import { createMemo, createSelector, createSignal, createUniqueId, useContext } from "solid-js"
import type { EnrichedModel } from "../../../context/provider"
import { useProvider } from "../../../context/provider"
import { useKiloEnabled } from "../../../context/aks-copilot-enabled-context"
import { SessionContext } from "../../../context/session"
import { useLanguage } from "../../../context/language"
import { useVSCode } from "../../../context/vscode"
import type { VirtualizerHandle } from "virtua/solid"
import { autoSummary, buildTriggerLabel, freeDataLabel, isDataCollectedModel } from "../model-selector-utils"
import { createModelList } from "./list"
import { CLEAR_KEY } from "./shapes"
import type { ModelRow, ModelSelectorBaseProps, ScrollAnchor } from "./shapes"

/** Mutable bookkeeping shared by the effects and navigation helpers. */
export interface ModelSelectorFlags {
  previewTimer?: ReturnType<typeof setTimeout>
  scrollFrame?: number
  pointerX?: number
  pointerY?: number
  previousSearch?: string
}

/** DOM refs captured from the rendered view. */
export interface ModelSelectorDom {
  searchRef?: HTMLInputElement
  searchWrapperRef?: HTMLDivElement
  splitterRef?: HTMLDivElement
  listRef?: HTMLDivElement
  bodyRef?: HTMLDivElement
}

export function createModelSelectorState(props: ModelSelectorBaseProps) {
  const { connected, models, findModel } = useProvider()
  const kiloEnabled = useKiloEnabled()
  const language = useLanguage()
  const vscode = useVSCode()
  // Session context is optional — ModelSelectorBase is also used in Settings
  // where SessionProvider may not be mounted.
  const session = useContext(SessionContext)
  const uid = createUniqueId()
  const listID = `${uid}-models`
  const previewID = `${uid}-preview`
  const descriptionID = `${uid}-description`
  const optionID = (key: string) => `${uid}-option-${encodeURIComponent(key)}`
  const activeModel = createMemo(() => {
    const items = props.models
    if (items) return items.find((m) => m.providerID === props.value?.providerID && m.id === props.value?.modelID)
    return findModel(props.value)
  })

  const [open, setOpen] = createSignal(false)
  // Shared, host-persisted expand/collapse preference (see VSCodeProvider).
  // Inline `@` model references force the compact layout and must not read or
  // write that preference.
  const preferExpanded = vscode.getModelSelectorExpanded
  const expanded = () => !props.collapsed && preferExpanded()
  const setExpanded = (value: boolean) => {
    if (props.collapsed) return
    vscode.setModelSelectorExpanded(value)
  }
  const [search, setSearch] = createSignal("")
  const [selectedKey, setSelectedKey] = createSignal(CLEAR_KEY)
  const [browsing, setBrowsing] = createSignal(false)
  const [navigating, setNavigating] = createSignal(false)
  const [preActiveKey, setPreActiveKey] = createSignal<string | null>(null)
  const [previewKey, setPreviewKey] = createSignal<string | null>(null)
  const [previewHeight, setPreviewHeight] = createSignal(500)
  // Per-group collapse state. Not persisted — resets every time the
  // selector mounts so groups are always expanded on reopen.
  const [collapsed, setCollapsed] = createSignal<Set<string>>(new Set())
  // Snapshot of the active model key captured when the popover opens.
  // Used to reorder favorites so the current model appears first — but only
  // based on the state at open-time, not reactively, to avoid list jumps
  // when the user picks a different model while the popover is still open.
  const [openSnapshot, setOpenSnapshot] = createSignal<string | null>(null)
  const [virtualizer, setVirtualizer] = createSignal<VirtualizerHandle>()
  const [pointer, setPointer] = createSignal(true)
  const [anchor, setAnchor] = createSignal<ScrollAnchor | null>(null)

  const dom: ModelSelectorDom = {}
  const flags: ModelSelectorFlags = {}

  const list = createModelList({
    props,
    models,
    connected,
    kiloEnabled,
    session,
    t: language.t,
    search,
    collapsed,
    openSnapshot,
  })
  const {
    hasSearch,
    visibleModels,
    filtered,
    favoriteKeys,
    rows,
    groups,
    nodes,
    nodeMap,
    nodeIndex,
    rowMap,
    canonicalKey,
    favoriteKey,
    defaultKey,
    activeKey,
    isGroupOpen,
  } = list

  const mounted = createMemo(() => {
    const map = nodeIndex()
    const indexes = [selectedKey(), preActiveKey(), previewKey()]
      .map((key) => (key ? map.get(key) : undefined))
      .filter((idx): idx is number => idx !== undefined)
    return [...new Set(indexes)]
  })

  const chosen = (row: ModelRow) => {
    if (row.kind === "clear") return !props.value?.providerID
    if (!row.model || !isActive(row.model)) return false
    return activeKey(row.model) === row.key
  }
  const activeOptionID = () => (browsing() && nodeMap().has(selectedKey()) ? optionID(selectedKey()) : undefined)

  const previewModel = createMemo(() => rowMap().get(previewKey() ?? "")?.model ?? null)

  const isSelected = createSelector(selectedKey)
  const isPreActive = createSelector(preActiveKey)

  function isActive(model: EnrichedModel): boolean {
    const m = activeModel()
    return m !== undefined && m.providerID === model.providerID && m.id === model.id
  }

  const hasProviders = () => visibleModels().length > 0
  const canOpen = () => hasProviders() || ((props.allowClear ?? false) && !!props.value)

  const label = () => props.label ?? language.t("dialog.model.select.title")
  const triggerLabel = () =>
    buildTriggerLabel(
      activeModel()?.name,
      activeModel()?.providerID,
      props.value,
      props.allowClear ?? false,
      props.clearLabel ?? "",
      hasProviders(),
      {
        select: language.t("dialog.model.select.title"),
        noProviders: language.t("dialog.model.noProviders"),
        notSet: language.t("dialog.model.notSet"),
      },
    )
  const controlLabel = () => `${label()}: ${triggerLabel()}`
  const searchLabel = () => `${controlLabel()}. ${language.t("dialog.model.search.placeholder")}`
  const describedBy = () => (props.description ? descriptionID : undefined)
  const freeLabel = () => language.t("model.tag.free")
  const dataLabel = () => freeDataLabel(language.t("model.tag.free"), language.t("model.tag.dataCollected"))
  const autoLabel = (model: EnrichedModel) => autoSummary(model)
  const activeCollectsData = () => {
    const model = activeModel()
    if (!model) return false
    return isDataCollectedModel(model)
  }

  return {
    props,
    language,
    vscode,
    session,
    dom,
    flags,
    listID,
    previewID,
    descriptionID,
    optionID,
    activeModel,
    open,
    setOpen,
    expanded,
    setExpanded,
    search,
    setSearch,
    hasSearch,
    selectedKey,
    setSelectedKey,
    browsing,
    setBrowsing,
    navigating,
    setNavigating,
    preActiveKey,
    setPreActiveKey,
    previewKey,
    setPreviewKey,
    previewHeight,
    setPreviewHeight,
    collapsed,
    setCollapsed,
    openSnapshot,
    setOpenSnapshot,
    virtualizer,
    setVirtualizer,
    pointer,
    setPointer,
    anchor,
    setAnchor,
    visibleModels,
    filtered,
    favoriteKeys,
    groups,
    rows,
    nodes,
    nodeMap,
    nodeIndex,
    rowMap,
    canonicalKey,
    favoriteKey,
    defaultKey,
    activeKey,
    isGroupOpen,
    mounted,
    chosen,
    activeOptionID,
    previewModel,
    isSelected,
    isPreActive,
    isActive,
    hasProviders,
    canOpen,
    label,
    triggerLabel,
    controlLabel,
    searchLabel,
    describedBy,
    freeLabel,
    dataLabel,
    autoLabel,
    activeCollectsData,
  }
}

export type ModelSelectorState = ReturnType<typeof createModelSelectorState>
