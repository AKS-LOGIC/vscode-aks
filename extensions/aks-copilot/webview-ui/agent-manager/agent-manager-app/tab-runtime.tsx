/** @jsxImportSource solid-js */
import { LOCAL } from "../navigate"
import { REVIEW_TAB_ID } from "../tab-ids"
import { SidePanel } from "../side-panel-layout"
import { batch, createEffect, createMemo, on } from "solid-js"
import { createSessionRestore, rememberSelectionTab } from "../selection-actions"
import { createSideTerminal, createTerminalHandlers, isTerminalTabId, readSavedDestination, resolveVscodeTerminalRequest } from "../terminal"
import { createTabDrag } from "../tab-drag"
import { createTabFocus } from "../../src/utils/tab-navigation"
import { deletePendingDraft, discardPendingDraft, isPendingSend } from "../../src/utils/draft-store"
import { focusCurrentTab } from "../tab-rendering"
import { nextTabAfterClose } from "../../src/utils/local-tabs"
import { useTabScroll } from "../tab-scroll"
import type { Ctx } from "./context"

export function setupTabRuntime ($ctx: Ctx) {
  const handleCloseTab = (sessionId: string, notify = true) => {
    $ctx.freezeTabs()
    const pending = $ctx.isPending(sessionId)
    const isActive = pending ? sessionId === $ctx.activePendingId() : $ctx.session.currentSessionID() === sessionId
    if (isActive) {
      const id = nextTabAfterClose(
        $ctx.activeTabs().map((tab) => tab.id),
        sessionId,
      )
      if (id && $ctx.isPending(id)) {
        $ctx.setActivePendingId(id)
        $ctx.session.clearCurrentSession()
      }
      if (id && !$ctx.isPending(id)) {
        $ctx.setActivePendingId(undefined)
        $ctx.session.selectSession(id)
      }
      if (!id) {
        $ctx.setActivePendingId(undefined)
        $ctx.session.clearCurrentSession()
      }
    }
    $ctx.forgetSessionFocus(sessionId)
    if (pending || $ctx.localSet().has(sessionId)) {
      if (!pending) $ctx.closedSet().add(sessionId)
      $ctx.setLocalSessionIDs((prev) => prev.filter((id) => id !== sessionId))
    }
    if (pending) {
      $ctx.closedDrafts.add(sessionId)
      if ($ctx.session.isSubmitting(sessionId) || isPendingSend(sessionId)) discardPendingDraft(sessionId)
      queueMicrotask(() => deletePendingDraft(sessionId))
    }
    if (notify) $ctx.vscode.postMessage({ type: "agentManager.closeSession", sessionId })
    tabFocus.restore()
  }
  $ctx.handleCloseTab = handleCloseTab

  const handleTabMouseDown = (sessionId: string, e: MouseEvent) => {
    if (e.button === 1) {
      e.preventDefault()
      e.stopPropagation()
      handleCloseTab(sessionId)
    }
  }
  $ctx.handleTabMouseDown = handleTabMouseDown

  const selectSessionTab = (id: string, pending: boolean) => {
    batch(() => {
      rememberSelectionTab((sel, tab) => $ctx.registry.active().tabMemory.set(sel, tab), $ctx.selection(), id)
      $ctx.setReviewActive(false)
      if (pending) {
        $ctx.setActivePendingId(id)
        $ctx.session.clearCurrentSession()
      } else {
        $ctx.setActivePendingId(undefined)
        $ctx.session.selectSession(id)
      }
    })
  }
  $ctx.selectSessionTab = selectSessionTab
  const handleNewTabForCurrentSelection = () => {
    const sel = $ctx.selection()
    if (sel === LOCAL) {
      $ctx.addPendingTab()
      return "ready" as const
    }
    if (sel) $ctx.vscode.postMessage({ type: "agentManager.addSessionToWorktree", worktreeId: sel })
    return "pending" as const
  }
  $ctx.handleNewTabForCurrentSelection = handleNewTabForCurrentSelection
  const tabs = createSessionRestore({
    terminal: $ctx.terms.activeId,
    selection: $ctx.selection,
    remembered: (sel) => $ctx.registry.active().sessionRestore.get(sel),
    sessions: $ctx.activeTabs,
    current: $ctx.session.currentSessionID,
    pending: $ctx.activePendingId,
    isPending: $ctx.isPending,
    select: selectSessionTab,
    create: handleNewTabForCurrentSelection,
    remember: (sel, id) => $ctx.registry.active().sessionRestore.set(sel, id),
  })
  $ctx.tabs = tabs
  $ctx.restoreSession = tabs.restore
  const termHandlers = createTerminalHandlers({
    state: $ctx.terms,
    tabIds: () => tabIds(),
    selectReview: () => $ctx.setReviewActive(true),
    selectSessionTab,
    clearSession: () => $ctx.session.clearCurrentSession(),
    resetOthers: () => {
      tabs.remember()
      $ctx.setReviewActive(false)
      $ctx.setActivePendingId(undefined)
      $ctx.session.clearCurrentSession()
    },
    isPendingId: $ctx.isPending,
    findTab: (id) => tabLookup().get(id),
    postMessage: (msg) => $ctx.vscode.postMessage(msg as never),
    onRemove: $ctx.freezeTabs,
    onShowSide: $ctx.showSideTerminal,
    getSelection: $ctx.selection,
    LOCAL,
    REVIEW_TAB_ID,
    getFont: $ctx.terminalFont,
  })
  $ctx.termHandlers = termHandlers

  const sideCtl = createSideTerminal({
    handlers: termHandlers,
    visible: () => $ctx.sidePanel() === SidePanel.Terminal && !$ctx.history() && !$ctx.reviewActive(),
    focusedId: () => $ctx.terms.sideFocusedId(),
    count: () => $ctx.terms.sidesForContext($ctx.terms.sideKey()).length,
    isScript: $ctx.terms.isScript,
    hide: () => {
      $ctx.cancelAmbientSetup()
      $ctx.panels.close(SidePanel.Terminal)
    },
    refocus: $ctx.requestChatFocus,
    postMessage: (msg) => $ctx.vscode.postMessage(msg as never),
    track: (button, surface, properties) => $ctx.metrics.track(button, surface, properties),
    // Panel-local pick, immune to cross-window setting echoes (see side.ts).
    saved: readSavedDestination($ctx.vscode.getState<Record<string, unknown>>()),
    save: (d) => $ctx.vscode.setState({ ...$ctx.vscode.getState<Record<string, unknown>>(), terminalDestination: d }),
    openVscode: () =>
      $ctx.vscode.postMessage(
        resolveVscodeTerminalRequest(
          $ctx.selection(),
          $ctx.session.currentSessionID(),
          (wt) => $ctx.managedSessions().find((ms) => ms.worktreeId === wt)?.id,
        ) as never,
      ),
  })
  $ctx.sideCtl = sideCtl
  createEffect(on($ctx.terms.sideKey, (key, previous) => sideCtl.syncContext(key, previous), { defer: true }))

  const handleReviewTabMouseDown = (e: MouseEvent) => {
    if (e.button !== 1) return
    e.preventDefault()
    e.stopPropagation()
    $ctx.closeReviewTab()
  }
  $ctx.handleReviewTabMouseDown = handleReviewTabMouseDown

  const tabLookup = createMemo(() => new Map($ctx.activeTabs().map((s) => [s.id, s])))
  $ctx.tabLookup = tabLookup
  const drag = createTabDrag({
    selection: $ctx.selection,
    sessions: $ctx.activeTabs,
    review: { id: REVIEW_TAB_ID, open: $ctx.reviewOpen, title: () => $ctx.t("session.tab.review") },
    order: $ctx.worktreeTabOrder,
    setOrder: $ctx.setWorktreeTabOrder,
    ...$ctx.tabState.drag,
    setLocal: $ctx.setLocalSessionIDs,
    terms: $ctx.terms,
    namespace: $ctx.nsKey,
    persist: $ctx.tabState.persistOrder,
  })
  $ctx.drag = drag
  const tabIds = drag.ids
  $ctx.tabIds = tabIds
  const tabScroll = useTabScroll(tabIds, $ctx.visibleTabId)
  $ctx.tabScroll = tabScroll

  const focusTab = (id: string) => {
    focusCurrentTab({
      id,
      terms: $ctx.terms,
      isTerminal: isTerminalTabId,
      isPending: $ctx.isPending,
      reviewId: REVIEW_TAB_ID,
      reviewOpen: $ctx.reviewOpen,
      setReviewOpen: $ctx.setReviewOpenForSelection,
      setReviewActive: $ctx.setReviewActive,
      tabLookup,
      setActivePendingId: $ctx.setActivePendingId,
      clearSession: $ctx.session.clearCurrentSession,
      selectSession: $ctx.session.selectSession,
      activateTerminal: termHandlers.activate,
    })
  }
  $ctx.focusTab = focusTab
  const tabFocus = createTabFocus({ ids: () => tabIds(), select: focusTab })
  $ctx.tabFocus = tabFocus
  const cycleTerminal = (direction: "previous" | "next") => {
    const focused = $ctx.terms.focusedId()
    const placement = $ctx.terms.sideFocusedId() || (!focused && $ctx.terminalVisible()) ? "side" : "tab"
    return termHandlers.cycle(direction, placement)
  }
  $ctx.cycleTerminal = cycleTerminal
}
