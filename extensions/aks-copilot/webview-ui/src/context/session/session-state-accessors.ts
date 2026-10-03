/**
 * Derived session accessors and submission/model-usage bookkeeping. Kept
 * separate from `session-state.ts` so both stay within the line budget.
 */
import { produce } from "solid-js/store"
import type { SessionStatus, SessionStatusInfo } from "../../types/messages"
import { errorIDs } from "../session-errors"
import type { SessionRuntime, SessionRuntimeDeps } from "./runtime"

export function createSessionAccessors(rt: SessionRuntime, deps: SessionRuntimeDeps) {
  const { post } = deps
  const {
    currentSessionID,
    draftSessionID,
    statusMap,
    closeMap,
    setCloseMap,
    timingMap,
    submissionMap,
    setSubmissionMap,
    pendingSubmissions,
    terminalPermissions,
    setTimingMap,
    store,
    setStore,
    aborts,
    setHiddenErrors,
  } = rt

  const idle: SessionStatusInfo = { type: "idle" }
  const recoveries = new Map<string, Set<string>>()

  function permissionKey(permissionID: string, sessionID?: string) {
    return sessionID == null ? permissionID : `${permissionID}\u0000${sessionID}`
  }

  function isTerminalPermission(permissionID: string, sessionID: string) {
    return (
      terminalPermissions.has(permissionKey(permissionID, sessionID)) ||
      terminalPermissions.has(permissionKey(permissionID))
    )
  }

  function markTerminalPermission(permissionID: string, sessionID?: string) {
    const key = permissionKey(permissionID, sessionID)
    terminalPermissions.delete(key)
    terminalPermissions.set(key, undefined)
    while (terminalPermissions.size > 256) {
      const id = terminalPermissions.keys().next().value
      if (id == null) return
      terminalPermissions.delete(id)
    }
  }

  const statusInfo = () => {
    const id = currentSessionID()
    return id ? (statusMap[id] ?? idle) : idle
  }
  const status = () => statusInfo().type as SessionStatus
  const closeReason = () => {
    const id = currentSessionID()
    return id ? closeMap[id]?.reason : undefined
  }
  const clearClose = (id: string) => {
    recoveries.delete(id)
    if (!closeMap[id]) return
    setCloseMap(
      produce((map) => {
        delete map[id]
      }),
    )
  }
  const busyTiming = () => {
    const id = currentSessionID() ?? draftSessionID()
    return id ? timingMap[id] : undefined
  }
  const submitting = () => {
    const id = currentSessionID() ?? draftSessionID()
    return id ? isSubmitting(id) : false
  }
  const isSubmitting = (id: string) => (submissionMap[id] ?? 0) > 0

  const startSubmission = (sid: string, messageID: string) => {
    pendingSubmissions.set(messageID, sid)
    setSubmissionMap(sid, (count = 0) => count + 1)
    rt.startTiming(sid)
  }
  const finishSubmission = (messageID: string) => {
    aborts.finish(messageID)
    const sid = pendingSubmissions.get(messageID)
    if (!sid) return
    pendingSubmissions.delete(messageID)
    const count = submissionMap[sid] ?? 0
    if (count > 1) {
      setSubmissionMap(sid, count - 1)
      return
    }
    setSubmissionMap(
      produce((map) => {
        delete map[sid]
      }),
    )
    if ((statusMap[sid] ?? idle).type !== "idle") return
    setTimingMap(
      produce((map) => {
        delete map[sid]
      }),
    )
  }
  const confirmSubmissions = (sid: string) => {
    for (const [id, scope] of pendingSubmissions) {
      if (scope !== sid) continue
      pendingSubmissions.delete(id)
    }
    setSubmissionMap(
      produce((map) => {
        delete map[sid]
      }),
    )
  }

  let modelUsageQueued = false
  function refreshModelUsage() {
    const sessionID = currentSessionID()
    if (!sessionID || sessionID.startsWith("cloud:")) return
    const requestID = crypto.randomUUID()
    setStore("modelUsage", sessionID, { requestID, data: store.modelUsage[sessionID]?.data })
    post({ type: "requestSessionModelUsage", sessionID, requestID })
  }
  function queueModelUsageRefresh() {
    if (modelUsageQueued) return
    modelUsageQueued = true
    queueMicrotask(() => {
      modelUsageQueued = false
      refreshModelUsage()
    })
  }

  function hideErrors(sid: string) {
    const ids = errorIDs(store.messages[sid] ?? [])
    if (ids.length === 0) return
    setHiddenErrors((prev: Set<string>) => {
      const next = new Set(prev)
      for (const id of ids) next.add(id)
      return next
    })
  }

  function clearHiddenErrors(ids: string[]) {
    if (ids.length === 0) return
    setHiddenErrors((prev: Set<string>) => {
      const next = new Set(prev)
      for (const id of ids) next.delete(id)
      if (next.size === prev.size) return prev
      return next
    })
  }

  return {
    idle,
    recoveries,
    permissionKey,
    isTerminalPermission,
    markTerminalPermission,
    statusInfo,
    status,
    closeReason,
    clearClose,
    busyTiming,
    submitting,
    isSubmitting,
    startSubmission,
    finishSubmission,
    confirmSubmissions,
    refreshModelUsage,
    queueModelUsageRefresh,
    hideErrors,
    clearHiddenErrors,
  }
}
