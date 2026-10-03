import { current, currentKey, sidesForContext } from "./selectors"
import type { TerminalStateCore, TerminalTabStateWithContext } from "./types"

export function reorder(core: TerminalStateCore, key: string, orderedIds: string[]): void {
  core.setTerminalsByContext((prev) => {
    const list = prev[key]
    if (!list || list.length === 0) return prev
    // Tab order only covers tab terminals; side terminals never join
    // the tab strip and keep their position at the end of the list.
    const tabs = list.filter((t) => t.placement === "tab")
    const side = list.filter((t) => t.placement === "side")
    const byId = new Map(tabs.map((t) => [t.id, t]))
    const next: TerminalTabStateWithContext[] = []
    for (const id of orderedIds) {
      const t = byId.get(id)
      if (t) {
        next.push(t)
        byId.delete(id)
      }
    }
    // Preserve any terminals not named in the new order (fresh ones that
    // appeared between drag start and commit) at their original tail
    // position — simpler than merging and matches the existing
    // `applyTabOrder` semantics used elsewhere in the app.
    for (const t of tabs) if (byId.has(t.id)) next.push(t)
    const ordered = [...next, ...side]
    if (ordered.length === list.length && ordered.every((t, i) => t.id === list[i]!.id)) return prev
    return { ...prev, [key]: ordered }
  })
}

/**
 * Reorder terminals in the current context by moving `from` to `to`'s
 * position. Returns `true` when the reorder was applied, `false` when
 * either end isn't a terminal in the current context (so the caller
 * can fall through to session / review drag logic).
 */
export function reorderDrag(core: TerminalStateCore, from: string, to: string): boolean {
  const key = currentKey(core)
  if (!key) return false
  const order = current(core).map((t) => t.id)
  const fi = order.indexOf(from)
  const ti = order.indexOf(to)
  if (fi === -1 || ti === -1 || fi === ti) return false
  const next = [...order]
  next.splice(fi, 1)
  next.splice(ti, 0, from)
  reorder(core, key, next)
  return true
}

/**
 * Reorder the side terminals of a context by moving `from` to `to`'s
 * position (side-panel strip drag-and-drop). Tab terminals keep their
 * leading positions; only the side subset is reshuffled. The order
 * lives in the same `terminalsByContext` list, so it survives sidebar
 * context switches for the lifetime of the webview.
 */
export function reorderSideDrag(core: TerminalStateCore, key: string, from: string, to: string): boolean {
  const order = sidesForContext(core, key).map((t) => t.id)
  const fi = order.indexOf(from)
  const ti = order.indexOf(to)
  if (fi === -1 || ti === -1 || fi === ti) return false
  const next = [...order]
  next.splice(fi, 1)
  next.splice(ti, 0, from)
  core.setTerminalsByContext((prev) => {
    const list = prev[key]
    if (!list || list.length === 0) return prev
    const tabs = list.filter((t) => t.placement === "tab")
    const sides = list.filter((t) => t.placement === "side")
    const byId = new Map(sides.map((t) => [t.id, t]))
    const moved: TerminalTabStateWithContext[] = []
    for (const id of next) {
      const t = byId.get(id)
      if (t) moved.push(t)
    }
    // Fresh terminals that appeared mid-drag keep their tail position.
    for (const t of sides) if (!moved.includes(t)) moved.push(t)
    const ordered = [...tabs, ...moved]
    if (ordered.length === list.length && ordered.every((t, i) => t.id === list[i]!.id)) return prev
    return { ...prev, [key]: ordered }
  })
  return true
}
