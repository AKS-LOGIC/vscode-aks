import type { TerminalFont, TerminalPlacement } from "../../../../src/webview-shared/agent-manager.ts"
import { TERMINAL_PREFIX, isTerminalTabId } from "../../../src/utils/terminal-tab-id"
import type { TerminalHandlerDeps } from "./types"

/** Correlation ids for terminal create requests. */
function newId(): string {
  return `${TERMINAL_PREFIX}${crypto.randomUUID()}`
}

/**
 * Estimate initial terminal geometry from the current DOM container.
 * Provides best-effort columns and rows so PTY spawn avoids the default
 * 80-column line width before the first xterm fit pass commits.
 */
function measureInitialDimensions(
  placement: TerminalPlacement,
  font: TerminalFont,
): { cols: number; rows: number } | undefined {
  if (typeof document === "undefined") return undefined
  const selector =
    placement === "side"
      ? ".am-side-terminal-layer, .am-side-terminal, .am-diff-panel-wrapper"
      : ".am-terminal-layer, .am-detail-stack"
  const host = document.querySelector(selector) as HTMLElement | null
  const rect = host?.getBoundingClientRect()
  if (!rect || rect.width <= 0 || rect.height <= 0) return undefined
  const cellWidth = font.fontSize > 0 ? font.fontSize * 0.6 : 7.2
  const cellHeight = font.fontSize > 0 ? font.fontSize * 1.2 : 14.4
  const availableWidth = Math.max(0, rect.width - 30)
  const availableHeight = Math.max(0, rect.height - 16)
  return {
    cols: Math.max(10, Math.floor(availableWidth / cellWidth)),
    rows: Math.max(3, Math.floor(availableHeight / cellHeight)),
  }
}

export function createTerminalHandlers(deps: TerminalHandlerDeps) {
  const activate = (id: string) => {
    deps.state.setActiveId(id)
    deps.resetOthers()
  }

  const deactivate = () => {
    if (deps.state.activeId()) deps.state.setActiveId(undefined)
  }

  const requestNew = () => {
    const sel = deps.getSelection()
    if (sel === null) return
    const font = deps.getFont()
    const dims = measureInitialDimensions("tab", font)
    deps.postMessage({
      type: "agentManager.terminal.create",
      createId: newId(),
      placement: "tab",
      worktreeId: sel === deps.LOCAL ? null : sel,
      cols: dims?.cols,
      rows: dims?.rows,
    })
  }

  const createSide = (focus = false) => {
    const key = deps.state.sideKey()
    // The wire protocol speaks plain worktree ids; `sideKey` is the
    // project-namespaced state key and must not leak into the message.
    const sel = deps.getSelection()
    const id = newId()
    const font = deps.getFont()
    const dims = measureInitialDimensions("side", font)
    deps.state.beginSide(key, id)
    deps.state.add(key === deps.LOCAL ? null : key, {
      id,
      title: "Terminal",
      wsUrl: "",
      font,
      placement: "side",
    })
    deps.state.setSideActive(key, id)
    if (focus) deps.state.requestFocus(id)
    deps.postMessage({
      type: "agentManager.terminal.create",
      createId: id,
      placement: "side",
      worktreeId: sel === null || sel === deps.LOCAL ? null : sel,
      cols: dims?.cols,
      rows: dims?.rows,
    })
  }

  /**
   * Always create a fresh side terminal for the current context (the
   * panel's `+` action and empty state). Multiple creates may be in
   * flight at once; each lands as its own tab in the panel strip.
   */
  const addSide = () => {
    deps.onShowSide(deps.state.sideKey())
    createSide(true)
  }

  /** Ensure the current context has a terminal without changing panel mode. */
  const ensureSide = () => {
    const key = deps.state.sideKey()
    if (deps.state.sidesForContext(key).length > 0 || deps.state.pendingSide(key)) return
    createSide()
  }

  /**
   * Reveal the side panel and focus the context's active side terminal,
   * creating one when the context has none. Never touches the tab strip
   * or the chat session.
   */
  const requestSide = () => {
    const key = deps.state.sideKey()
    deps.onShowSide(key)
    const existing = deps.state.sidesForContext(key)
    if (existing.length > 0) {
      const active = deps.state.sideActiveFor(key) ?? existing[existing.length - 1]!.id
      deps.state.setSideActive(key, active)
      deps.state.requestFocus(active)
      return
    }
    if (deps.state.pendingSide(key)) return
    createSide(true)
  }

  const closeTerminal = (terminalId: string) => {
    // Script terminals transition through a provider-owned stopping snapshot.
    // Keep their xterm mounted until closure is confirmed by a snapshot or
    // terminal.closed message so live output is never discarded early.
    if (deps.state.isScript(terminalId)) {
      deps.postMessage({ type: "agentManager.terminal.close", terminalId })
      return
    }
    deps.onRemove?.()
    const ids = deps.tabIds()
    const idx = ids.indexOf(terminalId)
    // Pick the tab to focus after closing: prefer the next tab, fall
    // back to the previous one when we just closed the rightmost tab,
    // or keep focus unset if this was the only tab in the bar.
    const nextId = ((): string | undefined => {
      if (idx < 0) return undefined
      const hasNext = idx + 1 < ids.length
      if (hasNext) return ids[idx + 1]
      const hasPrev = idx > 0
      if (hasPrev) return ids[idx - 1]
      return undefined
    })()
    const wasActive = deps.state.activeId() === terminalId
    deps.state.remove(terminalId)
    if (wasActive) {
      deps.state.setActiveId(undefined)
      if (nextId) {
        if (isTerminalTabId(nextId)) activate(nextId)
        else if (nextId === deps.REVIEW_TAB_ID) deps.selectReview()
        else {
          const target = deps.findTab(nextId)
          if (target) deps.selectSessionTab(target.id, deps.isPendingId(target.id))
        }
      }
    }
    deps.postMessage({ type: "agentManager.terminal.close", terminalId })
  }

  /**
   * Kill one side terminal. The panel stays open on the remaining
   * terminals (or the empty state when this was the last one) — hiding
   * is the toggle's job, not the close button's. Active-tab fallback
   * is handled by the state layer.
   */
  const closeSide = (terminalId: string): boolean => {
    // Validate before mutating: dropping a non-side record here would
    // unmount its xterm while the backend PTY leaks (no close sent).
    const term = deps.state.sides().find((t) => t.id === terminalId)
    if (!term) return false
    const key = term.contextKey
    const active = deps.state.sideActiveFor(key) === terminalId
    const rest = active ? deps.state.sidesForContext(key).filter((item) => item.id !== terminalId) : []
    const survivor = rest[rest.length - 1]
    if (survivor) {
      deps.state.setSideActive(key, survivor.id)
      deps.state.requestFocus(survivor.id)
    }
    if (term.kind) {
      deps.postMessage({ type: "agentManager.terminal.close", terminalId })
      return true
    }
    deps.state.completeSide(terminalId)
    deps.state.remove(terminalId)
    deps.postMessage({ type: "agentManager.terminal.close", terminalId })
    return true
  }

  /**
   * Kill every side terminal of a context except one, and make the
   * survivor the visible tab: the side-strip counterpart of the tab
   * bar's "Close Others".
   */
  const closeSideOthers = (terminalId: string) => {
    const key = deps.state.contextFor(terminalId)
    if (!key) return
    for (const term of deps.state.sidesForContext(key)) {
      if (term.id === terminalId) continue
      closeSide(term.id)
    }
    deps.state.setSideActive(key, terminalId)
    deps.state.requestFocus(terminalId)
  }

  /** Deliberately stop a running script terminal: kills its process tree. */
  const stopSide = (terminalId: string): boolean => {
    const term = deps.state.sides().find((t) => t.id === terminalId)
    if (!term?.kind) return false
    deps.postMessage({ type: "agentManager.terminal.stop", terminalId })
    return true
  }

  /** Make a side terminal the visible one in its panel and focus it. */
  const selectSide = (terminalId: string) => {
    const key = deps.state.contextFor(terminalId)
    if (!key) return
    deps.state.setSideActive(key, terminalId)
    deps.state.requestFocus(terminalId)
  }

  const middleClick = (terminalId: string, e: MouseEvent) => {
    if (e.button !== 1) return
    e.preventDefault()
    e.stopPropagation()
    closeTerminal(terminalId)
  }

  const closeActive = () => {
    const id = deps.state.activeId()
    // The active id is shared across contexts; only close a terminal owned by
    // the currently selected worktree so Cmd+W can reach its fallback.
    if (!id || !deps.state.current().some((term) => term.id === id)) return false
    closeTerminal(id)
    return true
  }

  /** Close the main terminal that actually owns DOM focus, not just the active tab. */
  const closeFocused = () => {
    const id = deps.state.focusedId()
    if (!id || !deps.state.current().some((term) => term.id === id)) return false
    closeTerminal(id)
    return true
  }

  /** Cycle terminals within one placement, wrapping at either end. */
  const cycle = (direction: "previous" | "next", placement: "side" | "tab") => {
    const key = deps.state.sideKey()
    const list = placement === "side" ? deps.state.sidesForContext(key) : deps.state.current()
    if (list.length === 0) return false
    const current = placement === "side" ? deps.state.sideActiveFor(key) : deps.state.activeId()
    const index = list.findIndex((term) => term.id === current)
    const start = index === -1 ? (direction === "next" ? -1 : list.length) : index
    const offset = direction === "next" ? 1 : -1
    const next = list[(start + offset + list.length) % list.length]!
    if (placement === "side") {
      deps.state.setSideActive(key, next.id)
      deps.state.requestFocus(next.id)
      return true
    }
    activate(next.id)
    return true
  }

  return {
    closeTerminal,
    closeSide,
    closeSideOthers,
    stopSide,
    selectSide,
    middleClick,
    activate,
    deactivate,
    requestNew,
    requestSide,
    ensureSide,
    addSide,
    closeActive,
    closeFocused,
    cycle,
  }
}
