/**
 * Session family tree, working-timeline, parked/blocked state, and derived
 * activity for the current session and its subagents.
 */
import { createComputed, createEffect, createMemo, untrack } from "solid-js"
import { createStore, reconcile } from "solid-js/store"
import { activities, blockedSessionIds, type Activity } from "../../../../src/shared/session-activity"
import { ancestry, childID, inUse } from "../session-utils"
import { isSameSessionTree } from "../model-usage"
import { hold, type Timing } from "../session-timing"
import { wakeups } from "../session-wakeup"
import type { Message, PermissionRequest, QuestionRequest, SuggestionRequest, ToolPart } from "../../types/messages"
import type { SessionRuntime, SessionRuntimeDeps } from "./runtime"

export function createSessionTimeline(
  rt: SessionRuntime,
  deps: SessionRuntimeDeps & { connectionState: () => any },
) {
  const { post, isConnected, connectionState } = deps
  const {
    store,
    currentSessionID,
    statusMap,
    closeMap,
    setCloseMap,
    timingMap,
    setTimingMap,
    submissionMap,
    permissions,
    questions,
    suggestions,
    modelUsageReady,
    refreshModelUsage,
  } = rt

  function visibleToolParts(sessionID: string, messages: Message[]): ToolPart[] {
    const tools = store.toolParts[sessionID]
    if (!tools || tools.length === 0 || messages.length === 0) return []
    const ids = new Set(messages.map((msg: Message) => msg.id))
    return tools.filter((part: ToolPart) => !part.messageID || ids.has(part.messageID))
  }

  /**
   * BFS walk over message parts to discover all session IDs in a session's
   * family tree (self + subagents + sub-subagents). Reads directly from the
   * store so it's reactive — automatically updates when new parts arrive.
   */
  function sessionIDs(rootID: string, source: (sessionID: string) => Message[]): Set<string> {
    const ids = new Set<string>([rootID])
    const queue = [rootID]
    while (queue.length > 0) {
      const sid = queue.pop()!
      const tools = store.toolParts[sid]
      if (!tools || tools.length === 0 || !tools.some((t: ToolPart) => t.tool === "task")) continue
      for (const p of visibleToolParts(sid, source(sid))) {
        const child = childID(
          p as {
            type: string
            tool?: string
            metadata?: { sessionId?: string }
            state?: { metadata?: { sessionId?: string } }
          },
        )
        if (child && !ids.has(child)) {
          ids.add(child)
          queue.push(child)
        }
      }
    }
    return ids
  }

  const lineage = createMemo(() => ancestry(store.sessions, store.toolParts, closeMap))

  function sessionFamily(rootID: string): Set<string> {
    const ids = new Set([rootID])
    for (const id of ids) {
      for (const child of lineage().children.get(id) ?? []) ids.add(child)
    }
    return ids
  }

  function modelUsageRelated(sessionID: string, parentID?: string | null): boolean {
    const current = currentSessionID()
    if (!current) return false
    const ids = store.modelUsage[current]?.data?.sessionIDs
    if (ids?.includes(sessionID) || (!!parentID && ids?.includes(parentID))) return true
    const family = sessionFamily(current)
    if (family.has(sessionID) || (!!parentID && family.has(parentID))) return true
    return isSameSessionTree(current, sessionID, (id: string) => store.sessions[id], parentID)
  }

  function visibleFamily(rootID: string): Set<string> {
    return sessionIDs(rootID, rt.visible)
  }

  createEffect(() => {
    if (!modelUsageReady() || !isConnected() || !currentSessionID()) return
    untrack(refreshModelUsage)
  })

  /** Return permissions scoped to the given session's family (self + subagents). */
  function scopedPermissions(sessionID: string | undefined): PermissionRequest[] {
    if (!sessionID) return []
    const family = sessionFamily(sessionID)
    return permissions().filter((p: PermissionRequest) => family.has(p.sessionID))
  }

  /** Return questions scoped to the given session's family (self + subagents). */
  function scopedQuestions(sessionID: string | undefined): QuestionRequest[] {
    if (!sessionID) return []
    const family = sessionFamily(sessionID)
    return questions().filter((q: QuestionRequest) => family.has(q.sessionID))
  }

  function scopedSuggestions(sessionID: string | undefined): SuggestionRequest[] {
    if (!sessionID) return []
    const family = sessionFamily(sessionID)
    return suggestions().filter((item: SuggestionRequest) => family.has(item.sessionID))
  }

  /** Session IDs directly holding a permission or blocking question. */
  const parkedIds = createMemo(() => {
    const ids = new Set<string>()
    for (const p of permissions()) ids.add(p.sessionID)
    for (const q of questions()) if (q.blocking !== false) ids.add(q.sessionID)
    return ids
  })

  /** Whether sid's family (self + subagents) is parked on a user prompt. */
  const parked = (sid: string) => {
    const family = sessionFamily(sid)
    for (const id of parkedIds()) if (family.has(id)) return true
    return false
  }

  /** Ensure sid has a timing entry and, unless parked, start (or continue) its clock. */
  const startTiming = (sid: string) => {
    if (!timingMap[sid]) setTimingMap(sid, { active: 0 })
    if (parked(sid)) return
    setTimingMap(sid, "since", (v: number | undefined) => v ?? Date.now())
  }

  // Pauses every running timing entry whose family is parked on a user prompt,
  // and resumes any parked entry whose family has been cleared. Reads the map
  // keys under `untrack` so writing the map here cannot re-trigger this computed.
  createComputed(() => {
    const now = Date.now()
    for (const sid of untrack(() => Object.keys(timingMap))) {
      if (parked(sid)) setTimingMap(sid, (t: Timing) => hold(t, now))
      else setTimingMap(sid, "since", (v: number | undefined) => v ?? now)
    }
  })

  const disconnected = createMemo<boolean>((previous) => {
    const state = connectionState()
    return state === "connecting" ? previous : state !== "connected"
  }, false)
  const [activityMap, setActivityMap] = createStore<Record<string, Activity>>({})
  createComputed(() => {
    setActivityMap(
      reconcile(
        activities({
          parents: lineage().parents,
          statuses: statusMap,
          outcomes: closeMap,
          blocked: blockedSessionIds(permissions(), questions()),
          submitting: Object.keys(submissionMap),
          suggested: suggestions().map((item: SuggestionRequest) => item.sessionID),
          scheduled: Object.keys(wakeups()),
          disconnected: disconnected(),
        }),
      ),
    )
  })
  const activityFor = (id: string | undefined): Activity => (id ? (activityMap[id] ?? "idle") : "idle")
  const acknowledge = (id: string) => {
    const outcome = closeMap[id]
    if (activityFor(id) !== "done" || !outcome?.eventID) return
    setCloseMap(id, "seen", true)
    post({ type: "acknowledgeSession", sessionID: id, eventID: outcome.eventID })
  }
  const inUseFor = (id: string) => inUse(sessionFamily(id), statusMap, [...permissions(), ...questions()])

  return {
    visibleToolParts,
    sessionIDs,
    lineage,
    sessionFamily,
    modelUsageRelated,
    visibleFamily,
    scopedPermissions,
    scopedQuestions,
    scopedSuggestions,
    parkedIds,
    parked,
    startTiming,
    disconnected,
    activityFor,
    acknowledge,
    inUseFor,
    connected: isConnected,
  }
}
