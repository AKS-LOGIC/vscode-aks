/** @jsxImportSource solid-js */
import { LOCAL, isKnownRootSession } from "../navigate"
import { PENDING_PREFIX, REVIEW_TAB_ID } from "../tab-ids"
import { addPendingTab as addLocalPendingTab, openSessionTab, reconcileTrackedTabs, replacePendingTab, trackedSessionInventory } from "../../src/utils/local-tabs"
import { createEffect, createMemo, createSignal, type Setter, untrack } from "solid-js"
import { createTabMemory } from "../selection-actions"
import { createTabOrderSync } from "../tab-order-sync"
import { createTabPersistence } from "../tab-persistence"
import { persistLocalTabs } from "../project/local-tabs"
import { pruneReviewState, reviewOpen as isReviewOpen } from "../project/review-state"
import { setTabWidths } from "../tab-widths"
import type { Ctx } from "./context"

export function setupTabs ($ctx: Ctx) {
  const releaseTabs = () => setTabWidths(false)
  $ctx.releaseTabs = releaseTabs
  const freezeTabs = () => {
    const bar = document.querySelector(".am-tab-bar")
    if (!(bar instanceof HTMLElement) || !bar.matches(":hover")) return
    setTabWidths(true)
    requestAnimationFrame(releaseTabs)
  }
  $ctx.freezeTabs = freezeTabs

  const worktreeTabOrder = () => $ctx.registry.active().tabOrder()
  $ctx.worktreeTabOrder = worktreeTabOrder
  const setWorktreeTabOrder: Setter<Record<string, string[]>> = (v) => $ctx.registry.active().setTabOrder(v)
  $ctx.setWorktreeTabOrder = setWorktreeTabOrder
  const sidebarWorktreeOrder = () => $ctx.registry.active().worktreeOrder()
  $ctx.sidebarWorktreeOrder = sidebarWorktreeOrder
  const setSidebarWorktreeOrder = (v: Parameters<Setter<string[]>>[0]) => $ctx.registry.active().setWorktreeOrder(v)
  $ctx.setSidebarWorktreeOrder = setSidebarWorktreeOrder
  const [draggingWorktree, setDraggingWorktree] = createSignal<string | undefined>()
  $ctx.draggingWorktree = draggingWorktree
  $ctx.setDraggingWorktree = setDraggingWorktree
  const [renamingSection, setRenamingSection] = createSignal<string | null>(null)
  $ctx.renamingSection = renamingSection
  $ctx.setRenamingSection = setRenamingSection
  $ctx.pendingNewSection = false

  const tabState = createTabPersistence($ctx.registry.active, $ctx.selection, REVIEW_TAB_ID, (m) => $ctx.vscode.postMessage(m))
  $ctx.tabState = tabState
  const orders = (store = $ctx.registry.active) =>
    createTabOrderSync({
      LOCAL,
      REVIEW_TAB_ID,
      order: () => store().tabOrder(),
      setOrder: (value) => store().setTabOrder(value),
      persist: (key, order) => {
        if (store() === $ctx.registry.active()) tabState.persistOrder(key, order)
      },
      localSessionIDs: () => store().tabs.ids(),
      sessions: $ctx.session.sessions,
      managedSessions: () => store().managedSessions(),
      reviewOpen: (key) => isReviewOpen($ctx.reviewOpenByContext(), store().id, key),
      terminalIdsFor: (key) => $ctx.terms.forSelection(`${store().id}:${key}`).map((term) => term.id),
    })
  $ctx.orders = orders
  const tabOrderSync = orders()
  $ctx.tabOrderSync = tabOrderSync
  const appendToTabOrder = tabOrderSync.append
  $ctx.appendToTabOrder = appendToTabOrder
  const addPendingTab = () => {
    const id = `${PENDING_PREFIX}${crypto.randomUUID()}`
    const next = addLocalPendingTab({ ids: $ctx.localSessionIDs(), active: $ctx.activePendingId() }, id)
    $ctx.setLocalSessionIDs(next.ids)
    appendToTabOrder(LOCAL, id)
    $ctx.terms.setActiveId(undefined)
    $ctx.setActivePendingId(id)
    $ctx.session.clearCurrentSession()
    return id
  }
  $ctx.addPendingTab = addPendingTab
  const placeLocal = (id: string, pending: string | undefined, active: string | undefined) => {
    $ctx.closedSet().delete(id)
    const existing = $ctx.localSessionIDs().includes(id)
    const next = pending
      ? replacePendingTab({ ids: $ctx.localSessionIDs(), active }, pending, id)
      : openSessionTab({ ids: $ctx.localSessionIDs(), active }, id)
    $ctx.setLocalSessionIDs(next.ids)
    if (pending) tabOrderSync.replaceOrAppend(LOCAL, pending, id)
    if (!pending && !existing) tabOrderSync.append(LOCAL, id)
    if (pending && pending === active) $ctx.setActivePendingId(undefined)
  }
  $ctx.placeLocal = placeLocal
  const focusLocalSession = (id: string, scrollToBottom = false) => {
    const pending = $ctx.activePendingId()
    const replace =
      pending && !$ctx.localSessionIDs().includes(id) && $ctx.localSessionIDs().includes(pending) ? pending : undefined
    placeLocal(id, replace, replace)
    $ctx.setActivePendingId(undefined)
    $ctx.terms.setActiveId(undefined)
    $ctx.setReviewActive(false)
    $ctx.setSelection(LOCAL)
    $ctx.session.selectSession(id, { scrollToBottom })
    $ctx.requestChatFocus()
  }
  $ctx.focusLocalSession = focusLocalSession
  persistLocalTabs({
    tabs: () => {
      $ctx.registry.version()
      return Object.fromEntries($ctx.registry.all().map((store) => [store.id, store.tabs.durable($ctx.isPending)]))
    },
    key: () => $ctx.registry.active().id,
    width: $ctx.sidebarWidth,
    panelWidth: $ctx.panelWidth,
    get: () => $ctx.vscode.getState<Record<string, unknown>>(),
    set: (value) => $ctx.vscode.setState(value),
  })
  const saveTabMemory = createTabMemory({
    selection: $ctx.selection,
    tab: () => $ctx.terms.activeId() ?? ($ctx.reviewActive() ? REVIEW_TAB_ID : ($ctx.session.currentSessionID() ?? $ctx.activePendingId())),
    multi: $ctx.multiProject,
    applied: $ctx.currentProjectId,
    active: $ctx.activeProjectId,
    owns: (sel) => $ctx.worktrees().some((wt) => wt.id === sel),
    locals: $ctx.localSessionIDs,
    localTab: (id) => id === REVIEW_TAB_ID || $ctx.terms.hasRemembered($ctx.nsKey(LOCAL), id),
    session: () => $ctx.session.currentSessionID() ?? $ctx.activePendingId(),
    rememberSession: (sel, id) => $ctx.registry.active().sessionRestore.set(sel, id),
    set: (sel, tab) => $ctx.registry.active().tabMemory.set(sel, tab),
  })
  $ctx.saveTabMemory = saveTabMemory
  createEffect(() => {
    if (!$ctx.worktreesLoaded()) return
    const all = $ctx.session.sessions()
    if (all.length === 0) return // sessions not loaded yet
    const next = reconcileTrackedTabs(
      $ctx.localSessionIDs(),
      all.filter(isKnownRootSession).map((s) => s.id),
      trackedSessionInventory($ctx.managedSessions(), all),
      $ctx.isPending,
    )
    if (!next) return
    for (const id of next.forget) $ctx.vscode.postMessage({ type: "agentManager.forgetSession", sessionId: id })
    $ctx.setLocalSessionIDs(next.ids)
  })
  createEffect(() => {
    const ids = new Set($ctx.worktrees().map((wt) => wt.id))
    $ctx.composers.prune(ids)
    untrack(() => $ctx.diffs.prune(ids))
    $ctx.setReviewOpenByContext((prev) => {
      const next = pruneReviewState(prev, $ctx.currentProjectId() ?? "single", ids)
      if (Object.keys(next).length === Object.keys(prev).length) return prev
      return next
    })
    $ctx.setReviewCommentsByContext((prev) => {
      const next = pruneReviewState(prev, $ctx.currentProjectId() ?? "single", ids)
      if (Object.keys(next).length === Object.keys(prev).length) return prev
      return next
    })
  })

  const worktreeSessionIds = createMemo(
    () =>
      new Set(
        $ctx.managedSessions()
          .filter((ms) => ms.worktreeId)
          .map((ms) => ms.id),
      ),
  )
  $ctx.worktreeSessionIds = worktreeSessionIds

  const localSet = createMemo(() => new Set($ctx.localSessionIDs()))
  $ctx.localSet = localSet
}
