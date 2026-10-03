import { createMemo } from "solid-js"
import type { Accessor } from "solid-js"
import type { EnrichedModel } from "../../../context/provider"
import type { SessionContextValue } from "../../../context/session-types"
import {
  KILO_GATEWAY_ID,
  filterKiloModels,
  isAuto,
  isSmall,
  mostUsedModels,
  providerSortKey,
  rankModelSearch,
} from "../model-selector-utils"
import {
  AUTO_KEY,
  CLEAR_KEY,
  FAVORITES_KEY,
  MOST_USED_KEY,
  RECOMMENDED_KEY,
  groupKey,
  modelKey,
  rowKey,
} from "./shapes"
import type { ModelGroup, ModelNode, ModelRow, ModelSelectorBaseProps } from "./shapes"

interface ModelListDeps {
  props: ModelSelectorBaseProps
  models: Accessor<EnrichedModel[]>
  connected: Accessor<string[]>
  kiloEnabled: Accessor<boolean>
  session: SessionContextValue | undefined
  t: (key: string) => string
  search: Accessor<string>
  collapsed: Accessor<Set<string>>
  openSnapshot: Accessor<string | null>
}

/**
 * Builds the filtered, grouped and flattened model list. Pure derivation from
 * the current search, provider catalog and favorites — no mutable UI state.
 */
export function createModelList(deps: ModelListDeps) {
  const { props, models, connected, kiloEnabled, session, t, search, collapsed, openSnapshot } = deps
  const hasSearch = () => search().trim().length > 0

  // Only show models from aks_copilot Gateway or connected providers.
  // aks-copilot-auto/small is excluded unless includeAutoSmall is explicitly true.
  // aks_copilot Gateway models (including aks_copilot Auto) are hidden entirely when the
  // gateway is disabled, for both the default catalog and explicit overrides.
  const visibleModels = createMemo(() => {
    const enabled = kiloEnabled()
    const base = props.models
      ? props.models
      : models().filter((m) => {
          if (!props.includeAutoSmall && isSmall(m)) return false
          return m.providerID === KILO_GATEWAY_ID || connected().includes(m.providerID)
        })
    return enabled ? base : filterKiloModels(base, false)
  })

  // Flat filtered list for keyboard navigation
  const filtered = createMemo(() => {
    const q = search().trim()
    if (!q) {
      return visibleModels()
    }
    return rankModelSearch(visibleModels(), q, {
      usage: session?.modelUsageHistory(),
      favorites: new Set(session?.favoriteModels().map((item) => modelKey(item.providerID, item.modelID))),
      recent: session?.recentModels(),
    })
  })

  // Live set of favorited keys — drives star icon visual state (filled vs outline).
  // Toggling never changes the list structure, so no items jump.
  const favoriteKeys = createMemo(() => {
    if (props.favorites === false) return new Set<string>()
    if (!session) return new Set<string>()
    return new Set(session.favoriteModels().map((f) => modelKey(f.providerID, f.modelID)))
  })

  const favoriteModels = createMemo(() => {
    if (props.favorites === false) return []
    if (!session || hasSearch()) return []
    const map = new Map(visibleModels().map((m) => [modelKey(m.providerID, m.id), m]))
    const list = session
      .favoriteModels()
      .map((f) => map.get(modelKey(f.providerID, f.modelID)))
      .filter((m): m is EnrichedModel => !!m)
    const snap = openSnapshot()
    if (!snap) return list
    const idx = list.findIndex((m) => modelKey(m.providerID, m.id) === snap)
    if (idx <= 0) return list
    const item = list[idx]
    if (!item) return list
    return [item, ...list.slice(0, idx), ...list.slice(idx + 1)]
  })

  const groups = createMemo<ModelGroup[]>(() => {
    const autos: EnrichedModel[] = []
    const recommended: EnrichedModel[] = []
    const mostUsed: EnrichedModel[] = []
    const map = new Map<string, EnrichedModel[]>()

    if (!hasSearch() && session) {
      mostUsed.push(
        ...mostUsedModels(
          visibleModels().filter((model) => !isAuto(model) && model.recommendedIndex === undefined),
          session.modelUsageHistory(),
          favoriteKeys(),
        ),
      )
    }

    for (const m of filtered()) {
      if (isAuto(m) && m.recommendedIndex !== undefined) {
        autos.push(m)
        continue
      }
      if (
        !hasSearch() &&
        mostUsed.some((item) => modelKey(item.providerID, item.id) === modelKey(m.providerID, m.id))
      ) {
        continue
      }
      if (m.recommendedIndex !== undefined) {
        recommended.push(m)
        continue
      }
      const list = map.get(m.providerID) ?? []
      list.push(m)
      map.set(m.providerID, list)
    }

    autos.sort(
      (a, b) => (a.recommendedIndex ?? Infinity) - (b.recommendedIndex ?? Infinity) || a.name.localeCompare(b.name),
    )
    recommended.sort((a, b) => (a.recommendedIndex ?? Infinity) - (b.recommendedIndex ?? Infinity))

    const result: ModelGroup[] = []

    const favorites = favoriteModels()

    if (favorites.length > 0) {
      result.push({
        key: FAVORITES_KEY,
        label: t("model.group.favorites"),
        rows: favorites.map((m) => ({
          key: rowKey("favorite", m.providerID, m.id),
          kind: "favorite",
          model: m,
        })),
      })
    }

    if (autos.length > 0) {
      result.push({
        key: AUTO_KEY,
        label: t("model.group.auto"),
        rows: autos.map((m) => ({
          key: rowKey("model", m.providerID, m.id),
          kind: "model",
          model: m,
        })),
      })
    }

    if (recommended.length > 0) {
      result.push({
        key: RECOMMENDED_KEY,
        label: t("model.group.recommended"),
        rows: recommended.map((m) => ({
          key: rowKey("model", m.providerID, m.id),
          kind: "model",
          model: m,
        })),
      })
    }

    if (mostUsed.length > 0) {
      result.push({
        key: MOST_USED_KEY,
        label: t("model.group.mostUsed"),
        rows: mostUsed.map((m) => ({
          key: rowKey("model", m.providerID, m.id),
          kind: "model",
          model: m,
        })),
      })
    }

    const rest: ModelGroup[] = [...map.entries()]
      .sort(([a], [b]) => providerSortKey(a) - providerSortKey(b))
      .map(([id, list]) => {
        list.sort((a, b) => a.name.localeCompare(b.name))
        return {
          key: id,
          label: list[0]?.providerName ?? id,
          rows: list.map((m) => ({
            key: rowKey("model", m.providerID, m.id),
            kind: "model",
            model: m,
          })),
        }
      })

    if (hasSearch()) {
      if (filtered().length === 0) return []
      return [
        {
          key: "search-results",
          rows: filtered().map((m) => ({
            key: rowKey("model", m.providerID, m.id),
            kind: "model",
            model: m,
          })),
        },
      ]
    }

    return [...result, ...rest]
  })

  // Search results are flattened so matching provider variants stay adjacent.
  const isGroupOpen = (key: string) => !collapsed().has(key)

  const rows = createMemo<ModelRow[]>(() => {
    const c = collapsed()
    const list = groups().flatMap((g) => (hasSearch() || !c.has(g.key) ? g.rows : []))
    if (!props.allowClear) return list
    return [{ key: CLEAR_KEY, kind: "clear" }, ...list]
  })

  const nodes = createMemo<ModelNode[]>(() => {
    const result: ModelNode[] = []
    if (props.allowClear) result.push({ key: CLEAR_KEY, kind: "row", row: { key: CLEAR_KEY, kind: "clear" } })
    for (const group of groups()) {
      if (hasSearch()) {
        result.push(...group.rows.map((row) => ({ key: row.key, kind: "row" as const, row, group })))
        continue
      }
      result.push({ key: groupKey(group.key), kind: "group", group })
      if (!isGroupOpen(group.key)) continue
      result.push(...group.rows.map((row) => ({ key: row.key, kind: "row" as const, row, group })))
    }
    return result
  })
  const nodeMap = createMemo(() => new Map(nodes().map((node) => [node.key, node] as const)))
  const nodeIndex = createMemo(() => new Map(nodes().map((node, i) => [node.key, i] as const)))
  const rowMap = createMemo(() => new Map(rows().map((row) => [row.key, row] as const)))
  const canonicalKey = (m: EnrichedModel) => rowKey("model", m.providerID, m.id)
  const favoriteKey = (m: EnrichedModel) => rowKey("favorite", m.providerID, m.id)
  const defaultKey = () => nodes()[0]?.key ?? CLEAR_KEY
  const activeKey = (m?: EnrichedModel | null) => {
    if (!m) return props.allowClear ? CLEAR_KEY : defaultKey()
    const key = modelKey(m.providerID, m.id)
    const favorite = favoriteKey(m)
    if (!hasSearch() && favoriteKeys().has(key) && rowMap().has(favorite)) return favorite
    return canonicalKey(m)
  }

  return {
    hasSearch,
    visibleModels,
    filtered,
    favoriteKeys,
    favoriteModels,
    groups,
    isGroupOpen,
    rows,
    nodes,
    nodeMap,
    nodeIndex,
    rowMap,
    canonicalKey,
    favoriteKey,
    defaultKey,
    activeKey,
  }
}

export type ModelList = ReturnType<typeof createModelList>
