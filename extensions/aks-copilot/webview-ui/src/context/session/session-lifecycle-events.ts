/**
 * Session lifecycle events: status transitions, deletion, and close/error
 * bookkeeping.
 */
import { batch } from "solid-js"
import { produce } from "solid-js/store"
import { dropSet } from "../session-utils"
import { removeSessionPermissions } from "../permission-queue"
import { sessionVariantKeys } from "../session-variant-store"
import { deleteDraftsForSession } from "../../utils/draft-store"
import type { ExtensionMessage, Message, SessionStatus } from "../../types/messages"
import type { SessionRuntime } from "./runtime"

export function createSessionLifecycleEvents(rt: SessionRuntime) {
  const {
    store,
    setStore,
    setPages,
    loaded,
    setLoaded,
    currentSessionID,
    setCurrentSessionID,
    draftSessionID,
    setDraftSessionID,
    setLoading,
    statusMap,
    setStatusMap,
    closeMap,
    setCloseMap,
    timingMap,
    setTimingMap,
    removedSessions,
    aborts,
    optimisticParts,
    pendingOptimistic,
    freshSessions,
    stash,
    questions,
    setQuestions,
    questionErrors,
    setQuestionErrors,
    suggestions,
    setSuggestions,
    suggestionErrors,
    setSuggestionErrors,
    respondingSuggestions,
    setRespondingSuggestions,
    permissions,
    setPermissions,
    setRespondingPermissions,
    terminalPermissions,
    permissionKey,
    recoveries,
  } = rt

  function closed(message: Extract<ExtensionMessage, { type: "sessionTurnClosed" }>) {
    if (message.eventID && closeMap[message.sessionID]?.eventID === message.eventID) return
    if (message.reason === "completed" && closeMap[message.sessionID]?.reason === "error") return
    const ids = recoveries.get(message.sessionID)
    if (message.reason === "completed" && ids) {
      setStore("messages", message.sessionID, (msgs: Message[] = []) => msgs.filter((msg) => !ids.has(msg.id)))
    }
    recoveries.delete(message.sessionID)
    setCloseMap(message.sessionID, {
      reason: message.reason,
      parentID: message.parentID,
      eventID: message.eventID,
      seen: false,
    })
  }

  function failed(id: string, message: Message) {
    if (message.error?.name === "ContextOverflowError" && closeMap[id]?.reason !== "error") {
      const ids = recoveries.get(id) ?? new Set<string>()
      ids.add(message.id)
      recoveries.set(id, ids)
      return
    }
    recoveries.delete(id)
    setCloseMap(id, { reason: "error", parentID: store.sessions[id]?.parentID ?? undefined })
  }

  function handleSessionStatus(
    sessionID: string,
    newStatus: SessionStatus,
    attempt?: number,
    message?: string,
    next?: number,
  ) {
    if (removedSessions.has(sessionID)) return
    const shouldAbort = aborts.update(sessionID, newStatus)
    rt.confirmSubmissions(sessionID)
    const prev = statusMap[sessionID]?.type ?? "idle"
    const info =
      newStatus === "retry"
        ? { type: "retry" as const, attempt: attempt ?? 0, message: message ?? "", next: next ?? 0 }
        : newStatus === "offline"
          ? { type: "offline" as const, message: message ?? "" }
          : { type: newStatus }
    setStatusMap(sessionID, info)
    if (newStatus === "busy" || newStatus === "retry") rt.clearClose(sessionID)
    if (prev === "idle" && newStatus !== "idle") rt.startTiming(sessionID)
    if (newStatus === "idle") {
      setTimingMap(
        produce((map: Record<string, unknown>) => {
          delete map[sessionID]
        }),
      )
      for (const msg of store.messages[sessionID] ?? []) optimisticParts.delete(msg.id)
      // Session is idle - any remaining pending optimistic IDs are either
      // already confirmed (messageCreated removed them) or orphaned.
      pendingOptimistic.delete(sessionID)
    }
    if (shouldAbort) rt.post({ type: "abort", sessionID, scope: "session" })
  }

  function handleSessionDeleted(sessionID: string) {
    removedSessions.add(sessionID)
    pendingOptimistic.delete(sessionID)
    freshSessions.delete(sessionID)
    aborts.clear(sessionID)
    rt.confirmSubmissions(sessionID)
    batch(() => {
      // Collect message IDs so we can clean up their parts (store + stash)
      const msgs = store.messages[sessionID] ?? []
      const msgIds = msgs.map((m: Message) => m.id)
      for (const id of msgIds) optimisticParts.delete(id)
      for (const id of msgIds) stash.remove(id)
      rt.clearHiddenErrors(msgIds)

      setStore(
        produce((s: any) => {
          delete s.sessions[sessionID]
          delete s.messages[sessionID]
          for (const id of msgIds) delete s.parts[id]
          delete s.toolParts[sessionID]
          delete s.todos[sessionID]
          for (const [id, state] of Object.entries(s.modelUsage)) {
            if (id === sessionID || (state as any)?.data?.sessionIDs.includes(sessionID)) delete s.modelUsage[id]
          }
          delete s.agentSelections[sessionID]
          delete s.sessionOverrides[sessionID]
          for (const key of sessionVariantKeys(s.variantSelections, sessionID)) delete s.variantSelections[key]
        }),
      )
      // prettier-ignore
      setPages(produce((map: Record<string, unknown>) => { delete map[sessionID] }))
      // Clean up pending questions/errors for the deleted session
      const deleted = questions()
        .filter((q: any) => q.sessionID === sessionID)
        .map((q: any) => q.id)
      if (deleted.length > 0) {
        setQuestions((prev: any[]) => prev.filter((q) => q.sessionID !== sessionID))
        setQuestionErrors((prev: Set<string>) => dropSet(prev, deleted))
      }
      const goneSuggestions = suggestions()
        .filter((item: any) => item.sessionID === sessionID)
        .map((item: any) => item.id)
      if (goneSuggestions.length > 0) {
        setSuggestions((prev: any[]) => prev.filter((item) => item.sessionID !== sessionID))
        setSuggestionErrors((prev: Set<string>) => dropSet(prev, goneSuggestions))
        setRespondingSuggestions((prev: Set<string>) => dropSet(prev, goneSuggestions))
      }
      const staleResponding = permissions()
        .filter((p: any) => p.sessionID === sessionID)
        .map((p: any) => ({ id: p.id, sessionID: p.sessionID }))
      setPermissions((prev: any[]) => removeSessionPermissions(prev, sessionID))
      if (staleResponding.length > 0) {
        setRespondingPermissions((prev: Set<string>) =>
          dropSet(
            prev,
            staleResponding.map((p: any) => p.id),
          ),
        )
        for (const permission of staleResponding) {
          terminalPermissions.delete(permissionKey(permission.id, permission.sessionID))
        }
      }
      const suffix = `\u0000${sessionID}`
      for (const id of terminalPermissions.keys()) {
        if (id.endsWith(suffix)) terminalPermissions.delete(id)
      }
      // prettier-ignore
      setLoaded((prev: Set<string>) => { if (!prev.has(sessionID)) return prev; const next = new Set(prev); next.delete(sessionID); return next })
      // prettier-ignore
      setStatusMap(produce((map: Record<string, unknown>) => { delete map[sessionID] }))
      rt.clearClose(sessionID)
      // prettier-ignore
      setTimingMap(produce((map: Record<string, unknown>) => { delete map[sessionID] }))
      if (currentSessionID() === sessionID) {
        setCurrentSessionID(undefined)
        setLoading(false)
      }
      // prettier-ignore
      if (draftSessionID() === sessionID) { setDraftSessionID(undefined) }
    })
    deleteDraftsForSession(sessionID)
    rt.pruneCloudOrphans(sessionID)
  }

  return {
    closed,
    failed,
    handleSessionStatus,
    handleSessionDeleted,
  }
}
