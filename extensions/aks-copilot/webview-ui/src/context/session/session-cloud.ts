/**
 * Cloud session preview and import handling.
 */
import { batch } from "solid-js"
import { produce } from "solid-js/store"
import { isolate } from "../session-parts"
import type { Message, SessionInfo } from "../../types/messages"
import type { SessionRuntime, SessionRuntimeDeps } from "./runtime"

export function createSessionCloud(rt: SessionRuntime, deps: SessionRuntimeDeps) {
  const { post, isConnected } = deps
  const {
    store,
    setStore,
    pendingCloudPrune,
    cloudPreviewId,
    setCloudPreviewId,
    currentSessionID,
    setCurrentSessionID,
    draftSessionID,
    setDraftSessionID,
    setUserClearedSession,
    setLoaded,
    setLoading,
    pendingAgentSelection,
    MESSAGE_PAGE_LIMIT,
  } = rt

  function handleCloudSessionDataLoaded(cloudSessionId: string, title: string, messages: Message[]) {
    if (cloudPreviewId() !== cloudSessionId) return
    const key = `cloud:${cloudSessionId}`
    pendingCloudPrune.set(key, new Set(messages.map((m: Message) => m.id)))
    batch(() => {
      setLoaded((prev: Set<string>) => {
        if (prev.has(key)) return prev
        const next = new Set(prev)
        next.add(key)
        return next
      })
      setStore("sessions", key, {
        id: key,
        title,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      })
      rt.patchPage(key, { hasMore: false, lastMutation: "replace" })
      setStore("messages", key, messages)
      for (const msg of messages) {
        if (msg.parts && msg.parts.length > 0) {
          setStore("parts", msg.id, msg.parts.map(isolate))
        }
      }
      rt.rebuildToolParts(key, messages)
      setCurrentSessionID(key)
      setLoading(false)
    })
  }

  function handleCloudSessionImported(cloudSessionId: string, session: SessionInfo) {
    rt.freshSessions.add(session.id)
    const cloudKey = `cloud:${cloudSessionId}`
    const cloudMessages = store.messages[cloudKey] ?? []
    const active = cloudPreviewId() === cloudSessionId && currentSessionID() === cloudKey
    batch(() => {
      setLoaded((prev: Set<string>) => {
        const next = new Set(prev)
        next.add(session.id)
        next.delete(cloudKey)
        return next
      })
      setStore("sessions", session.id, session)

      const pendingAgent = pendingAgentSelection()
      if (pendingAgent && !store.agentSelections[session.id]) {
        setStore("agentSelections", session.id, pendingAgent)
      }

      // Carry over cloud messages so there's no loading flash
      setStore("messages", session.id, cloudMessages)
      rt.rebuildToolParts(session.id, cloudMessages)

      if (active) {
        setCloudPreviewId(null)
        setCurrentSessionID(session.id)
        setDraftSessionID(session.id)
        setUserClearedSession(false)
      }

      setStore(
        "sessions",
        produce((sessions: Record<string, SessionInfo>) => {
          delete sessions[cloudKey]
        }),
      )
      setStore(
        "messages",
        produce((messages: Record<string, Message[]>) => {
          delete messages[cloudKey]
        }),
      )
      setStore(
        "toolParts",
        produce((parts: Record<string, unknown>) => {
          delete parts[cloudKey]
        }),
      )
    })
    const cloudPruneIDs = pendingCloudPrune.get(cloudKey)
    if (cloudPruneIDs) {
      pendingCloudPrune.set(session.id, cloudPruneIDs)
      pendingCloudPrune.delete(cloudKey)
    }
    // Load real messages in the background (picks up server-assigned IDs
    // and the new user message once the send completes via SSE)
    rt.patchPage(session.id, { loadingInitial: true, before: undefined, hasMore: false })
    post({ type: "loadMessages", sessionID: session.id, mode: "replace", limit: MESSAGE_PAGE_LIMIT })
  }

  function selectCloudSession(cloudSessionId: string) {
    if (!isConnected()) {
      console.warn("[aks-copilot New] Cannot select cloud session: not connected")
      return
    }
    const key = `cloud:${cloudSessionId}`
    rt.agentDrafts.prune(draftSessionID())
    setCloudPreviewId(cloudSessionId)
    setCurrentSessionID(key)
    setDraftSessionID(key)
    setUserClearedSession(false)
    setLoading(true)
    post({ type: "requestCloudSessionData", sessionId: cloudSessionId })
  }

  return {
    handleCloudSessionDataLoaded,
    handleCloudSessionImported,
    selectCloudSession,
  }
}
