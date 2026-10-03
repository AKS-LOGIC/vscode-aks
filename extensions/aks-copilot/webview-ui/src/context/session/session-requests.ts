/**
 * Permission, question, and suggestion requests: pending-request signals are
 * owned by `session-state.ts`; this module wires the handlers that mutate them.
 */
import { onCleanup } from "solid-js"
import type {
  ExtensionMessage,
  PermissionRequest,
  QuestionRequest,
  SuggestionRequest,
} from "../../types/messages"
import { createCostAlertHandler } from "../cost-alert"
import { upsertPermission } from "../permission-queue"
import { showToast } from "@aks-copilot/ui/toast"
import type { SessionRuntime, SessionRuntimeDeps } from "./runtime"

export function createSessionRequests(rt: SessionRuntime, deps: SessionRuntimeDeps & { t: (key: string, params?: Record<string, string | number | boolean>) => string }) {
  const { post, t, onMessage } = deps
  const {
    permissions,
    setPermissions,
    respondingPermissions,
    setRespondingPermissions,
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
    removedSessions,
    isTerminalPermission,
    markTerminalPermission,
    currentSessionID,
  } = rt

  function handlePermissionRequest(permission: PermissionRequest) {
    if (removedSessions.has(permission.sessionID)) return
    if (isTerminalPermission(permission.id, permission.sessionID)) return
    setPermissions((prev: PermissionRequest[]) => upsertPermission(prev, permission))
  }

  function handlePermissionResolved(permissionID: string) {
    markTerminalPermission(permissionID, permissions().find((p: PermissionRequest) => p.id === permissionID)?.sessionID)
    setPermissions((prev: PermissionRequest[]) => prev.filter((p) => p.id !== permissionID))
    setRespondingPermissions((prev: Set<string>) => {
      if (!prev.has(permissionID)) return prev
      const next = new Set(prev)
      next.delete(permissionID)
      return next
    })
  }

  function handlePermissionError(permissionID: string, stale?: boolean) {
    setRespondingPermissions((prev: Set<string>) => {
      if (!prev.has(permissionID)) return prev
      const next = new Set(prev)
      next.delete(permissionID)
      return next
    })
    if (stale) {
      markTerminalPermission(permissionID, permissions().find((p: PermissionRequest) => p.id === permissionID)?.sessionID)
      setPermissions((prev: PermissionRequest[]) => prev.filter((p) => p.id !== permissionID))
      return
    }
    showToast({
      variant: "error",
      title: t("settings.permissions.toast.updateFailed.title"),
    })
  }

  function handleQuestionRequest(question: QuestionRequest) {
    if (removedSessions.has(question.sessionID)) return
    setQuestions((prev: QuestionRequest[]) => {
      const idx = prev.findIndex((q) => q.id === question.id)
      if (idx === -1) return [...prev, question]
      const next = prev.slice()
      next[idx] = question
      return next
    })
  }

  function handleQuestionResolved(requestID: string) {
    setQuestions((prev: QuestionRequest[]) => prev.filter((q) => q.id !== requestID))
    setQuestionErrors((prev: Set<string>) => {
      const next = new Set(prev)
      next.delete(requestID)
      return next
    })
  }

  function handleQuestionError(requestID: string) {
    setQuestionErrors((prev: Set<string>) => new Set(prev).add(requestID))
  }

  function handleSuggestionRequest(suggestion: SuggestionRequest) {
    if (removedSessions.has(suggestion.sessionID)) return
    setSuggestions((prev: SuggestionRequest[]) => {
      const idx = prev.findIndex((item) => item.id === suggestion.id)
      if (idx === -1) return [...prev, suggestion]
      const next = prev.slice()
      next[idx] = suggestion
      return next
    })
  }

  function handleSuggestionResolved(requestID: string) {
    setSuggestions((prev: SuggestionRequest[]) => prev.filter((item) => item.id !== requestID))
    setRespondingSuggestions((prev: Set<string>) => {
      if (!prev.has(requestID)) return prev
      const next = new Set(prev)
      next.delete(requestID)
      return next
    })
    setSuggestionErrors((prev: Set<string>) => {
      if (!prev.has(requestID)) return prev
      const next = new Set(prev)
      next.delete(requestID)
      return next
    })
  }

  function handleSuggestionError(requestID: string) {
    setRespondingSuggestions((prev: Set<string>) => {
      if (!prev.has(requestID)) return prev
      const next = new Set(prev)
      next.delete(requestID)
      return next
    })
    setSuggestionErrors((prev: Set<string>) => new Set(prev).add(requestID))
  }

  const cah = createCostAlertHandler(post, handleQuestionRequest, handleQuestionResolved, t)

  // Handle permission events immediately (not in onMount) so we never miss
  // the first permission request that may arrive before the DOM mounts.
  // This matches the pattern already used for agentsLoaded and skillsLoaded.
  const unsubPermissions = onMessage((message: ExtensionMessage) => {
    switch (message.type) {
      case "permissionRequest":
        handlePermissionRequest(message.permission)
        break
      case "permissionResolved":
        handlePermissionResolved(message.permissionID)
        break
      case "permissionError":
        handlePermissionError(message.permissionID, message.stale)
        break
    }
  })
  onCleanup(unsubPermissions)

  /** Route suggestion-related extension messages. */
  function routeSuggestionMessage(message: ExtensionMessage) {
    switch (message.type) {
      case "suggestionRequest":
        handleSuggestionRequest(message.suggestion)
        break
      case "suggestionResolved":
        handleSuggestionResolved(message.requestID)
        break
      case "suggestionError":
        handleSuggestionError(message.requestID)
        break
    }
  }

  function respondToPermission(
    permissionId: string,
    response: "once" | "always" | "reject",
    approvedAlways: string[],
    deniedAlways: string[],
    feedback?: string,
  ): boolean {
    const permission = permissions().find((p: PermissionRequest) => p.id === permissionId)
    if (!permission) return false
    if (isTerminalPermission(permissionId, permission.sessionID)) return false
    if (respondingPermissions().has(permissionId)) return false

    setRespondingPermissions((prev: Set<string>) => new Set(prev).add(permissionId))

    const message = feedback?.trim()
    post({
      type: "permissionResponse",
      permissionId,
      sessionID: permission.sessionID,
      response,
      approvedAlways,
      deniedAlways,
      ...(message ? { feedback: message } : {}),
    })
    return true
  }

  function clearQuestionError(requestID: string) {
    setQuestionErrors((prev: Set<string>) => {
      if (!prev.has(requestID)) return prev
      const next = new Set(prev)
      next.delete(requestID)
      return next
    })
  }

  function clearSuggestionError(requestID: string) {
    setSuggestionErrors((prev: Set<string>) => {
      if (!prev.has(requestID)) return prev
      const next = new Set(prev)
      next.delete(requestID)
      return next
    })
  }

  function replyToQuestion(requestID: string, answers: string[][]) {
    clearQuestionError(requestID)
    const question = questions().find((item: QuestionRequest) => item.id === requestID)
    const sessionID = question?.sessionID ?? currentSessionID() ?? ""
    if (cah.reply(requestID, "continue")) return
    post({
      type: "questionReply",
      requestID,
      sessionID,
      answers,
    })
  }

  function dismissQuestion(requestID: string) {
    questions().find((item: QuestionRequest) => item.id === requestID)?.dismissResponse === "continue"
      ? replyToQuestion(requestID, [])
      : rejectQuestion(requestID)
  }

  function closeQuestion(id: string) {
    cah.close(id, dismissQuestion)
  }
  function rejectQuestion(requestID: string) {
    clearQuestionError(requestID)
    const question = questions().find((item: QuestionRequest) => item.id === requestID)
    const sessionID = question?.sessionID ?? currentSessionID() ?? ""
    if (cah.reply(requestID, "stop")) return
    post({
      type: "questionReject",
      requestID,
      sessionID,
    })
  }

  function acceptSuggestion(requestID: string, index: number) {
    clearSuggestionError(requestID)
    setRespondingSuggestions((prev: Set<string>) => new Set(prev).add(requestID))
    const sid = suggestions().find((s: SuggestionRequest) => s.id === requestID)?.sessionID ?? currentSessionID() ?? ""
    post({
      type: "suggestionAccept",
      requestID,
      sessionID: sid,
      index,
    })
  }

  function dismissSuggestion(requestID: string) {
    clearSuggestionError(requestID)
    setRespondingSuggestions((prev: Set<string>) => new Set(prev).add(requestID))
    const sid = suggestions().find((s: SuggestionRequest) => s.id === requestID)?.sessionID ?? currentSessionID() ?? ""
    post({
      type: "suggestionDismiss",
      requestID,
      sessionID: sid,
    })
  }

  return {
    cah,
    handlePermissionRequest,
    handlePermissionResolved,
    handlePermissionError,
    handleQuestionRequest,
    handleQuestionResolved,
    handleQuestionError,
    handleSuggestionRequest,
    handleSuggestionResolved,
    handleSuggestionError,
    routeSuggestionMessage,
    respondToPermission,
    clearQuestionError,
    clearSuggestionError,
    replyToQuestion,
    dismissQuestion,
    closeQuestion,
    rejectQuestion,
    acceptSuggestion,
    dismissSuggestion,
  }
}
