/**
 * Session navigation and history actions: create/clear/select/delete/rename
 * sessions, paging, and transcript export.
 */
import { batch, createEffect, on } from "solid-js"
import { produce } from "solid-js/store"
import { emptyPageState } from "../session-utils"
import { removeQueuedMessage } from "../session-queue"
import type { SessionRuntime, SessionRuntimeDeps } from "./runtime"

export function createSessionNavigation(
  rt: SessionRuntime,
  deps: SessionRuntimeDeps & { vscode: any },
) {
  const { post, isConnected, vscode } = deps
  const {
    setStore,
    setLoaded,
    currentSessionID,
    setCurrentSessionID,
    draftSessionID,
    setDraftSessionID,
    setUserClearedSession,
    setCloudPreviewId,
    setLoading,
    setPendingAgentSelection,
    setScrollBottomID,
    scrollBottomID,
    loaded,
    pages,
    MESSAGE_PAGE_LIMIT,
  } = rt

  function createSession() {
    if (!isConnected()) {
      console.warn("[aks-copilot New] Cannot create session: not connected")
      return
    }

    // Clear the pending agent so the picker shows the default and send omits it
    rt.agentDrafts.prune(draftSessionID())
    setPendingAgentSelection(null)
    post({ type: "createSession" })
  }

  function clearCurrentSession() {
    rt.agentDrafts.prune(draftSessionID())
    setUserClearedSession(true)
    setCurrentSessionID(undefined)
    setDraftSessionID(undefined)
    setCloudPreviewId(null)
    setLoading(false)
    setPendingAgentSelection(null)
    post({ type: "clearSession" })
  }

  function loadSessions() {
    if (!isConnected()) {
      console.warn("[aks-copilot New] Cannot load sessions: not connected")
      return
    }
    post({ type: "loadSessions" })
  }

  function loadOlderMessages() {
    const id = currentSessionID()
    if (!id || !isConnected()) return false
    const page = pages[id] ?? emptyPageState
    if (!page.hasMore || page.loadingOlder || page.loadingInitial || !page.before) return false
    rt.patchPage(id, { loadingOlder: true })
    post({
      type: "loadMessages",
      sessionID: id,
      mode: "prepend",
      before: page.before,
      limit: MESSAGE_PAGE_LIMIT,
    })
    return true
  }

  // Session whose message fetch was deferred because the backend was offline at
  // selection time. Replayed by the reconnect effect below.
  let deferredFetch: { id: string; focus: boolean } | undefined

  function selectSession(id: string, options: { focus?: boolean; scrollToBottom?: boolean } = {}) {
    // Cloud preview sessions use a separate keyed path (selectCloudSession).
    if (id.startsWith("cloud:")) {
      console.warn("[aks-copilot New] Cannot select cloud preview session via selectSession")
      return
    }
    // Always reassign: a later plain selection must clear a request that
    // MessageList never got to consume, or it would fire on a future switch.
    setScrollBottomID(options.scrollToBottom ? id : undefined)
    const ready = loaded().has(id)
    batch(() => {
      rt.agentDrafts.prune(draftSessionID())
      setCloudPreviewId(null)
      setCurrentSessionID(id)
      setDraftSessionID(id)
      setUserClearedSession(false)
      setLoading(!ready)
      if (!ready) rt.patchPage(id, { loadingInitial: true, loadingOlder: false, before: undefined, hasMore: false })
    })
    // Only the message fetch needs the backend. Defer it while offline and let
    // the reconnect effect replay it.
    const focus = options.focus !== false
    if (!isConnected()) {
      deferredFetch = { id, focus }
      return
    }
    deferredFetch = undefined
    loadFocusedMessages(id, ready, focus)
  }

  /** One-shot consume: true only the first time it's checked for the pending id. */
  function consumeScrollBottom(id: string): boolean {
    if (scrollBottomID() !== id) return false
    setScrollBottomID(undefined)
    return true
  }

  function loadFocusedMessages(id: string, ready: boolean, focus = true) {
    if (!focus) {
      post({
        type: "loadMessages",
        sessionID: id,
        mode: ready ? "reconcile" : "replace",
        focus: false,
        limit: MESSAGE_PAGE_LIMIT,
      })
      return
    }
    post(
      ready
        ? { type: "loadMessages", sessionID: id, mode: "focus" }
        : { type: "loadMessages", sessionID: id, mode: "replace", limit: MESSAGE_PAGE_LIMIT },
    )
  }

  // Replay a fetch deferred while offline once the backend reconnects.
  createEffect(
    on(isConnected, (connected: boolean) => {
      if (!connected) return
      const pending = deferredFetch
      deferredFetch = undefined
      if (!pending || pending.id !== currentSessionID()) return
      loadFocusedMessages(pending.id, loaded().has(pending.id), pending.focus)
    }),
  )

  function deleteSession(id: string) {
    if (!isConnected()) {
      console.warn("[aks-copilot New] Cannot delete session: not connected")
      return
    }
    // Optimistically remove from the list so the UI updates immediately
    setStore(
      "sessions",
      produce((sessions: Record<string, unknown>) => {
        delete sessions[id]
      }),
    )
    setLoaded((prev: Set<string>) => {
      if (!prev.has(id)) return prev
      const next = new Set(prev)
      next.delete(id)
      return next
    })
    if (id === currentSessionID() || id === draftSessionID()) setUserClearedSession(true)
    post({ type: "deleteSession", sessionID: id })
  }

  function renameSession(id: string, title: string) {
    if (!isConnected()) {
      console.warn("[aks-copilot New] Cannot rename session: not connected")
      return
    }
    post({ type: "renameSession", sessionID: id, title })
  }

  function exportSessionTranscript(id: string) {
    if (!isConnected()) {
      console.warn("[aks-copilot New] Cannot export session transcript: not connected")
      return
    }
    if (id.startsWith("cloud:")) {
      console.warn("[aks-copilot New] Cannot export cloud session transcript")
      return
    }
    post({ type: "exportSessionTranscript", sessionID: id })
  }

  async function deleteQueuedMessage(sessionID: string, messageID: string) {
    if (!isConnected()) return false
    const removed = await removeQueuedMessage(vscode, sessionID, messageID)
    if (removed) rt.handleMessageRemoved(sessionID, messageID)
    return removed
  }

  function syncSession(sessionID: string, parentSessionID = currentSessionID(), scope: "task" | "inspector" = "task") {
    post({ type: "syncSession", sessionID, parentSessionID, scope })
  }

  function unsyncSession(sessionID: string, scope: "task" | "inspector" = "task") {
    post({ type: "unsyncSession", sessionID, scope })
  }

  return {
    createSession,
    clearCurrentSession,
    loadSessions,
    loadOlderMessages,
    selectSession,
    consumeScrollBottom,
    loadFocusedMessages,
    deleteSession,
    renameSession,
    exportSessionTranscript,
    deleteQueuedMessage,
    syncSession,
    unsyncSession,
  }
}
