/**
 * Session creation, update, todo reset, and history-list loading.
 */
import { batch } from "solid-js"
import { produce } from "solid-js/store"
import { transferVariants } from "../session-variant-store"
import { mergeSessionsLoaded } from "../session-paging"
import { state as todoState } from "../todo-revert"
import type { Message, SessionInfo, SessionUpdate, TodoItem } from "../../types/messages"
import type { SessionRuntime } from "./runtime"

export function createSessionLifecycle(rt: SessionRuntime) {
  const {
    store,
    setStore,
    setPages,
    setLoaded,
    currentSessionID,
    setCurrentSessionID,
    draftSessionID,
    setDraftSessionID,
    setUserClearedSession,
    submissionMap,
    setSubmissionMap,
    pendingSubmissions,
    timingMap,
    setTimingMap,
    pendingOptimistic,
    freshSessions,
    stash,
    pendingAgentSelection,
    setPendingAgentSelection,
    paging,
  } = rt

  // Event handlers
  function handleSessionCreated(session: SessionInfo, draftID?: string) {
    rt.removedSessions.delete(session.id)
    freshSessions.add(session.id)
    if (draftID) rt.aborts.move(draftID, session.id)
    batch(() => {
      setStore("sessions", session.id, session)

      if (draftID && submissionMap[draftID]) {
        const submissions = submissionMap[draftID]
        for (const [id, scope] of pendingSubmissions) {
          if (scope === draftID) pendingSubmissions.set(id, session.id)
        }
        setSubmissionMap(session.id, (count = 0) => count + submissions)
        setSubmissionMap(
          produce((map: Record<string, number>) => {
            delete map[draftID]
          }),
        )
        if (timingMap[draftID] && !timingMap[session.id]) {
          setTimingMap(session.id, timingMap[draftID])
        }
        setTimingMap(
          produce((map: Record<string, unknown>) => {
            delete map[draftID]
          }),
        )
      }

      const drafts = draftID ? store.messages[draftID] : undefined
      if (draftID && drafts?.length) {
        const current = store.messages[session.id] ?? []
        const ids = new Set(current.map((message: Message) => message.id))
        const promoted = drafts
          .filter((message: Message) => !ids.has(message.id))
          .map((message: Message) => ({ ...message, sessionID: session.id }))
        setStore("messages", session.id, [...current, ...promoted])

        const pending = pendingOptimistic.get(draftID)
        if (pending) {
          const merged = pendingOptimistic.get(session.id) ?? new Set<string>()
          for (const id of pending) merged.add(id)
          pendingOptimistic.set(session.id, merged)
          pendingOptimistic.delete(draftID)
        }
        setLoaded((prev: Set<string>) => {
          if (prev.has(session.id)) return prev
          const next = new Set(prev)
          next.add(session.id)
          return next
        })
        rt.patchPage(session.id, { lastMutation: "append" })
        setPages(
          produce((state: Record<string, unknown>) => {
            delete state[draftID]
          }),
        )
      }

      // Only initialize messages if none exist yet — a cloud session import
      // may have already populated messages for this session ID.
      if (!store.messages[session.id]?.length) {
        setStore("messages", session.id, [])
      }
      if (!store.toolParts[session.id]) setStore("toolParts", session.id, [])

      const pendingAgent = draftID ? store.agentSelections[draftID] : pendingAgentSelection()
      const pendingModel = draftID ? store.sessionOverrides[draftID] : undefined
      if (draftID) {
        // Goal commands have no optimistic messages, but their empty draft cache must also be removed.
        setStore(
          "messages",
          produce((messages: Record<string, Message[]>) => {
            delete messages[draftID]
          }),
        )
        const entries = transferVariants(store.variantSelections, draftID, session.id)
        for (const [key, value] of Object.entries(entries)) {
          setStore("variantSelections", key, value)
          rt.post({ type: "persistVariant", key, value })
        }
        if (pendingAgent) setStore("agentSelections", session.id, pendingAgent)
        if (pendingModel) setStore("sessionOverrides", session.id, pendingModel)
        rt.memory.forget(draftID)
        rt.agentDrafts.promote(draftID)
      } else if (pendingAgent && !store.agentSelections[session.id]) {
        setStore("agentSelections", session.id, pendingAgent)
        setPendingAgentSelection(null)
      }

      const active = currentSessionID()
      const draft = draftSessionID()
      if (draftID && (draft === draftID || active === draftID)) {
        setCurrentSessionID(session.id)
        setDraftSessionID(session.id)
        setUserClearedSession(false)
      }
    })
  }

  function handleSessionUpdated(session: SessionUpdate) {
    const changed = session.revert !== undefined
    const prev = store.sessions[session.id]?.revert
    const next = session.revert ?? undefined
    setStore("sessions", session.id, session)
    if (!changed || (prev?.messageID === next?.messageID && prev?.partID === next?.partID)) return
    rt.clearClose(session.id)
    resetTodos(session.id, next)
  }

  function handleTodoUpdated(sessionID: string, items: TodoItem[]) {
    setStore("todos", sessionID, items)
  }

  function resetTodos(sessionID: string, revert?: NonNullable<SessionInfo["revert"]>) {
    const items = todoState({
      messages: store.messages[sessionID] ?? [],
      parts: (messageID: string) => store.parts[messageID] ?? stash.peek(messageID),
      revert,
    })
    setStore("todos", sessionID, items)
  }

  function handleSessionsLoaded(loaded: SessionInfo[], preserve?: string[], append?: boolean, hasMore?: boolean) {
    mergeSessionsLoaded({
      loaded,
      preserve,
      append,
      fresh: freshSessions,
      setSessions: (updater: (sessions: Record<string, SessionInfo>) => void) => setStore("sessions", produce(updater)),
    })
    paging.finish(hasMore ?? false)
  }

  return {
    handleSessionCreated,
    handleSessionUpdated,
    handleTodoUpdated,
    resetTodos,
    handleSessionsLoaded,
  }
}
