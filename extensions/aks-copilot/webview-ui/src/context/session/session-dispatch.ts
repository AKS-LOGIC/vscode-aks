/**
 * Extension message routing: stream/model-usage dispatch, the main message
 * switch, frame-queue setup, and send-failure handling.
 */
import { batch, onCleanup, onMount } from "solid-js"
import { produce } from "solid-js/store"
import { createFrameQueue, streamMessage } from "../frame-queue"
import { handleWakeupMessage } from "../session-wakeup"
import { agentProject, isStaleAgentSession } from "../session-project"
import { clearIfOn } from "../session-cloud-prune"
import { Identifier } from "../../utils/id"
import { showToast } from "@aks-copilot/ui/toast"
import type { ExtensionMessage, Message, SendMessageFailedMessage } from "../../types/messages"
import type { SessionRuntime, SessionRuntimeDeps } from "./runtime"

export function createSessionDispatch(
  rt: SessionRuntime,
  deps: SessionRuntimeDeps & { t: (key: string, params?: Record<string, string | number | boolean>) => string },
) {
  const { onMessage, t } = deps
  const {
    store,
    setStore,
    currentSessionID,
    setCurrentSessionID,
    draftSessionID,
    setDraftSessionID,
    setLoading,
    setModelUsageReady,
    agentProjectId,
    setAgentProjectId,
    closeMap,
    setCloseMap,
    aborts,
    pendingOptimistic,
    optimisticParts,
    stash,
    setPermissions,
    setQuestions,
    setSuggestions,
    setRespondingPermissions,
    terminalPermissions,
    setSuggestionErrors,
    setRespondingSuggestions,
    setDismissals,
    cloudPreviewId,
    setCloudPreviewId,
    setWorktreeStats,
  } = rt

  const trackAgentProject = (message: ExtensionMessage): boolean => {
    if (message.type !== "agentManager.projects" && message.type !== "agentManager.selectionActivated") return false
    setAgentProjectId(agentProject(message))
    return true
  }

  function handleError(message: Extract<ExtensionMessage, { type: "error" }>) {
    if (!message.sessionID || message.sessionID === currentSessionID()) setLoading(false)
    if (message.sessionID) rt.patchPage(message.sessionID, { loadingInitial: false, loadingOlder: false })
  }

  function handleStreamMessage(message: ExtensionMessage): boolean {
    if (handleWakeupMessage(message)) return true
    if (!streamMessage(message)) return false
    if (message.type === "partUpdated") {
      rt.handlePartUpdated(message.sessionID, message.messageID, message.part, message.delta)
      return true
    }

    if (message.type === "partsUpdated") {
      message.updates.forEach((u: any) => rt.handlePartUpdated(u.sessionID, u.messageID, u.part, u.delta))
      return true
    }

    if (message.type === "partRemoved") {
      rt.handlePartRemoved(message.sessionID, message.messageID, message.partID)
      return true
    }

    return false
  }

  function handleModelUsageMessage(message: ExtensionMessage): boolean {
    if (message.type !== "sessionModelUsageLoaded") return false
    const state = store.modelUsage[message.sessionID]
    if (state?.requestID === message.requestID) {
      setStore("modelUsage", message.sessionID, { requestID: message.requestID, data: message.data })
    }
    return true
  }

  function refreshModelUsageForMessage(message: ExtensionMessage) {
    if (message.type === "sessionModelUsageChanged") {
      if (rt.modelUsageRelated(message.sessionID)) rt.queueModelUsageRefresh()
      return
    }
    if (message.type === "partUpdated") {
      if (message.part.type === "step-finish" && rt.modelUsageRelated(message.sessionID)) rt.queueModelUsageRefresh()
      return
    }
    if (message.type === "partsUpdated") {
      if (message.updates.some((item: any) => item.part.type === "step-finish" && rt.modelUsageRelated(item.sessionID))) {
        rt.queueModelUsageRefresh()
      }
      return
    }
    if (message.type === "partRemoved" || message.type === "messageRemoved" || message.type === "sessionDeleted") {
      if (rt.modelUsageRelated(message.sessionID, store.sessions[message.sessionID]?.parentID))
        rt.queueModelUsageRefresh()
      return
    }
    if (message.type === "sessionCreated" && rt.modelUsageRelated(message.session.id, message.session.parentID)) {
      rt.queueModelUsageRefresh()
      return
    }
    if (message.type === "extensionDataReady") rt.queueModelUsageRefresh()
  }

  function handleResumeResult(message: ExtensionMessage): void {
    if (message.type !== "sessionResumeResult" || !message.error) return
    rt.finishSubmission(message.requestID)
    showToast({ variant: "error", title: t("prompt.action.continue"), description: message.error })
  }

  function handleCommandCompletion(message: ExtensionMessage): void {
    if (message.type === "sessionCommandCompleted") rt.finishSubmission(message.messageID)
  }

  /**
   * Handle a failed send: remove the optimistic message from the store
   * and show a toast. The PromptInput restores the draft text separately
   * by listening for the same sendMessageFailed event.
   */
  function handleSendMessageFailed(message: SendMessageFailedMessage) {
    const sid = message.sessionID ?? message.draftID
    if (message.messageID) rt.finishSubmission(message.messageID)
    if (!message.messageID && sid) aborts.clear(sid)
    if (sid && message.messageID) {
      pendingOptimistic.get(sid)?.delete(message.messageID)
      optimisticParts.delete(message.messageID)
      stash.remove(message.messageID)
      batch(() => {
        setStore("messages", sid, (msgs: Message[] = []) => msgs.filter((m) => m.id !== message.messageID))
        rt.dropMessageTools(sid, message.messageID!)
        setStore(
          "parts",
          produce((parts: Record<string, unknown>) => {
            delete parts[message.messageID!]
          }),
        )
      })
    }

    showToast({
      variant: "error",
      title: t("prompt.toast.promptSendFailed.title") ?? "Failed to send message",
      description: message.error,
    })

    if (!message.sessionID && message.draftID) {
      if (draftSessionID() !== message.draftID) rt.agentDrafts.prune(message.draftID)
    }
  }

  function handleExtensionMessage(message: ExtensionMessage): void {
    // Route suggestion messages (extracted to stay within complexity limit)
    rt.routeSuggestionMessage(message)
    if (handleModelUsageMessage(message)) return
    refreshModelUsageForMessage(message)
    if (handleStreamMessage(message)) return
    handleCommandCompletion(message)
    handleResumeResult(message)
    rt.cah.handleMessage(message)
    switch (message.type) {
      case "sessionCreated":
        rt.handleSessionCreated(message.session, message.draftID)
        break

      case "messagesLoaded":
        rt.handleMessagesLoaded(message.sessionID, message.messages, {
          mode: message.mode,
          cursor: message.cursor,
          hasMore: message.hasMore,
          since: message.since,
        })
        break

      case "messageCreated":
        rt.handleMessageCreated(message.message)
        break

      case "sessionStatus":
        rt.handleSessionStatus(message.sessionID, message.status, message.attempt, message.message, message.next)
        break

      case "sessionTurnClosed":
        rt.closed(message)
        break

      case "todoUpdated":
        rt.handleTodoUpdated(message.sessionID, message.items)
        break

      case "questionRequest":
        rt.handleQuestionRequest(message.question)
        break

      case "questionResolved":
        rt.handleQuestionResolved(message.requestID)
        break

      case "questionError":
        rt.handleQuestionError(message.requestID)
        break

      case "clearPendingPrompts":
        setPermissions([])
        setQuestions([])
        setSuggestions([])
        setRespondingPermissions(new Set<string>())
        terminalPermissions.clear()
        setSuggestionErrors(new Set<string>())
        setRespondingSuggestions(new Set<string>())
        break

      case "sessionsLoaded":
        rt.handleSessionsLoaded(message.sessions, message.preserveSessionIds, message.append, message.hasMore)
        break

      case "sessionUpdated":
        rt.handleSessionUpdated(message.session)
        break

      case "sessionDeleted":
        rt.handleSessionDeleted(message.sessionID)
        setDismissals(
          produce((map: Record<string, unknown>) => {
            delete map[message.sessionID]
          }),
        )
        break

      case "messageRemoved":
        rt.handleMessageRemoved(message.sessionID, message.messageID)
        break

      case "sessionError": {
        if (!message.error || message.error.name === "MessageAbortedError") break
        const sid = message.sessionID ?? currentSessionID()
        if (!sid) break
        // Find the last user message in this session to use as parentID
        const msgs = store.messages[sid] ?? []
        const parent = [...msgs].reverse().find((m: Message) => m.role === "user")
        const errorMsg: Message = {
          id: Identifier.ascending("message"),
          sessionID: sid,
          role: "assistant",
          createdAt: new Date().toISOString(),
          parentID: parent?.id,
          error: message.error,
          sessionErrorID: message.eventID,
        }
        rt.failed(sid, errorMsg)
        rt.handleMessageCreated(errorMsg)
        break
      }

      case "error":
        handleError(message)
        break

      case "sendMessageFailed":
        handleSendMessageFailed(message as unknown as SendMessageFailedMessage)
        break

      case "cloudSessionDataLoaded":
        rt.handleCloudSessionDataLoaded(message.cloudSessionId, message.title, message.messages)
        break

      case "cloudSessionImported":
        rt.handleCloudSessionImported(message.cloudSessionId, message.session)
        break

      case "cloudSessionImportFailed": {
        const failedKey = `cloud:${message.cloudSessionId}`
        rt.pruneCloudOrphans(failedKey)
        setStore(
          "sessions",
          produce((sessions: Record<string, unknown>) => {
            delete sessions[failedKey]
          }),
        )
        setStore(
          "messages",
          produce((messages: Record<string, unknown>) => {
            delete messages[failedKey]
          }),
        )
        setStore(
          "toolParts",
          produce((toolParts: Record<string, unknown>) => {
            delete toolParts[failedKey]
          }),
        )
        // cloudPreviewId stores the raw cloud session id (see selectCloudSession),
        // not the synthetic "cloud:<id>" key used for session/draft ids.
        clearIfOn(cloudPreviewId, () => setLoading(false), message.cloudSessionId)
        clearIfOn(cloudPreviewId, () => setCloudPreviewId(null), message.cloudSessionId)
        clearIfOn(currentSessionID, () => setCurrentSessionID(undefined), failedKey)
        clearIfOn(draftSessionID, () => setDraftSessionID(undefined), failedKey)
        showToast({
          variant: "error",
          title: t("session.cloud.import.failed") ?? "Failed to import cloud session",
          description: message.error,
        })
        console.error("[aks-copilot New] Cloud session import failed:", message.error)
        break
      }

      case "worktreeStatsLoaded":
        setWorktreeStats({ files: message.files, additions: message.additions, deletions: message.deletions })
        break
    }
  }

  onMount(() => {
    const unsubscribeProject = onMessage(trackAgentProject)
    const unsubscribeAck = onMessage((message: ExtensionMessage) => {
      if (message.type !== "sessionAcknowledged") return
      if (closeMap[message.sessionID]?.eventID === message.eventID) setCloseMap(message.sessionID, "seen", true)
    })
    const apply = (items: ExtensionMessage[]) => batch(() => items.forEach(handleExtensionMessage))
    const frames = createFrameQueue(apply, streamMessage)
    const unsubscribe = onMessage((message: ExtensionMessage) => {
      if (!isStaleAgentSession(message, agentProjectId())) frames.push(message)
    })
    setModelUsageReady(true)
    onCleanup(() => {
      unsubscribeProject()
      unsubscribeAck()
      unsubscribe()
      frames.cancel()
    })
  })

  return {
    handleExtensionMessage,
    handleSendMessageFailed,
  }
}
