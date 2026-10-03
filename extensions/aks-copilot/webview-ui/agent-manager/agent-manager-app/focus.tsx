/** @jsxImportSource solid-js */
import { LOCAL } from "../navigate"
import { SidePanel } from "../side-panel-layout"
import { createAmbientSetup, createTerminalState } from "../terminal"
import { createAppDiffPanelFocus } from "../diff-panel-focus"
import { createChatFocus, createFocusBridge, createPromptFocus } from "../focus"
import { createEffect, createSignal, on, onCleanup } from "solid-js"
import { createEmbeddedTerminalReader } from "../terminal/output"
import type { Ctx } from "./context"

export function setupFocus ($ctx: Ctx) {
  const nsKey = (sel: string) => `${$ctx.currentProjectId() ?? "single"}:${sel}`
  $ctx.nsKey = nsKey
  const terms = createTerminalState(() => {
    const sel = $ctx.selection()
    return sel === null ? null : nsKey(sel)
  })
  $ctx.terms = terms
  const resolveTerminal = createEmbeddedTerminalReader({
    key: (context) => nsKey(context ?? LOCAL),
    local: LOCAL,
    side: (key) => terms.sidesForContext(key),
    tabs: (key) => terms.forSelection(key),
    focused: terms.focusedId,
    sideActive: terms.sideActiveFor,
    active: terms.activeId,
  })
  $ctx.resolveTerminal = resolveTerminal
  const requestChatFocus = createChatFocus({
    term: () => terms.activeId(),
    history: $ctx.history,
    review: $ctx.reviewActive,
  })
  $ctx.requestChatFocus = requestChatFocus
  createEffect(
    on(
      () => {
        const id = $ctx.session.currentSessionID()
        return `${id ?? ""}:${$ctx.session
          .scopedQuestions(id)
          .map((question) => question.id)
          .join(",")}`
      },
      () => {
        requestChatFocus()
      },
      { defer: true },
    ),
  )
  type FocusOwner = "prompt" | { terminal: string }
  const focusMemory = new Map<string, FocusOwner>()
  $ctx.focusMemory = focusMemory
  const prompt = createPromptFocus(terms, requestChatFocus)
  const focusKey = () => `${terms.sideKey()}:${$ctx.session.currentSessionID() ?? $ctx.activePendingId() ?? "new"}`
  const forgetSessionFocus = (sessionID: string) => {
    for (const key of focusMemory.keys()) if (key.endsWith(`:${sessionID}`)) focusMemory.delete(key)
  }
  $ctx.forgetSessionFocus = forgetSessionFocus
  const forgetContextFocus = (context: string) => {
    for (const key of focusMemory.keys()) if (key.startsWith(`${context}:`)) focusMemory.delete(key)
  }
  $ctx.forgetContextFocus = forgetContextFocus
  $ctx.restoreSession = () => "none"
  const focusCtl = createFocusBridge({
    prompt,
    post: (target) => $ctx.vscode.postMessage({ type: "agentManagerFocusChanged", target }),
    remember: () => focusMemory.set(focusKey(), "prompt"),
    restore: () => $ctx.restoreSession(),
  })
  $ctx.focusCtl = focusCtl
  const terminalVisible = () => $ctx.sidePanel() === SidePanel.Terminal && !$ctx.history() && !$ctx.reviewActive()
  $ctx.terminalVisible = terminalVisible
  const focusOnDraftChange = () => {
    const key = focusKey()
    const owner = focusMemory.get(key)
    if (!owner || owner === "prompt") return true
    if (!terms.sidesForContext(terms.sideKey()).some((term) => term.id === owner.terminal)) {
      focusMemory.delete(key)
      return true
    }
    return terminalVisible() ? false : true
  }
  $ctx.focusOnDraftChange = focusOnDraftChange
  const restoreFocus = () => {
    if (prompt.active()) return
    const key = focusKey()
    const owner = focusMemory.get(key)
    if (owner && owner !== "prompt") {
      const context = terms.sideKey()
      const terminal = terms.sidesForContext(context).find((term) => term.id === owner.terminal)
      if (terminal && terminalVisible()) {
        terms.setSideActive(context, terminal.id)
        terms.requestFocus(terminal.id)
        return
      }
      if (!terminal) focusMemory.delete(key)
    }
    requestChatFocus()
  }
  $ctx.restoreFocus = restoreFocus
  const diffPanels = createAppDiffPanelFocus({
    isOpen: () => $ctx.diffOpen() && !$ctx.reviewActive(),
    isReviewActive: $ctx.reviewActive,
    openSide: () => $ctx.panels.open(SidePanel.Diff),
    closeSide: () => $ctx.panels.close(SidePanel.Diff),
    closeHistory: $ctx.closeHistory,
    closeReview: (focus) => $ctx.closeReviewTab(focus),
    focusPrompt: requestChatFocus,
    hideReview: () => $ctx.setReviewActive(false),
    clearTerminal: () => terms.setActiveId(undefined),
    track: (action) => $ctx.metrics.track("side_review", "tab_toolbar", { action }),
  })
  $ctx.diffPanels = diffPanels
  createEffect(
    on(
      () => terms.focusedId(),
      (id) => {
        if (!id) return
        const key = terms.contextFor(id)
        if (!key || !terms.sidesForContext(key).some((term) => term.id === id)) return
        focusMemory.set(focusKey(), { terminal: id })
      },
      { defer: true },
    ),
  )
  createEffect(
    on(
      focusKey,
      (_key, previous) => {
        if (previous !== undefined) queueMicrotask(restoreFocus)
      },
      { defer: true },
    ),
  )
  const ambientSetup = createAmbientSetup({
    terms,
    selection: () => {
      const sel = $ctx.selection()
      return sel === null ? null : nsKey(sel)
    },
    sidePanel: $ctx.panels.selected,
    close: () => $ctx.panels.close(SidePanel.Terminal),
  })
  $ctx.ambientSetup = ambientSetup
  const cancelAmbientSetup = ambientSetup.cancel
  $ctx.cancelAmbientSetup = cancelAmbientSetup
  const [pendingDelete, setPendingDelete] = createSignal<string | null>(null)
  $ctx.pendingDelete = pendingDelete
  $ctx.setPendingDelete = setPendingDelete
  $ctx.pendingDeleteTimer = undefined
  const cancelPendingDelete = () => {
    clearTimeout($ctx.pendingDeleteTimer)
    setPendingDelete(null)
  }
  $ctx.cancelPendingDelete = cancelPendingDelete
  createEffect(on($ctx.selection, () => cancelPendingDelete(), { defer: true }))
  onCleanup(() => clearTimeout($ctx.pendingDeleteTimer))
}
