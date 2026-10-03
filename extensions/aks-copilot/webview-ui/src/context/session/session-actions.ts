/**
 * Prompt-side actions: agent selection, optimistic message creation, send
 * submission, and suggestion/question dismissal.
 */
import { batch } from "solid-js"
import { resolveModelSelection } from "../model-selection"
import { optimistic } from "../session-utils"
import { Identifier } from "../../utils/id"
import { showToast } from "@aks-copilot/ui/toast"
import type {
  BrowserFeedbackData,
} from "../../../../src/shared/browser-feedback"
import type { ReviewMessageData } from "../../../../src/shared/review-comments"
import type { FileAttachment, ModelSelection, SendMessageRequest } from "../../types/messages"
import type { SessionRuntime, SessionRuntimeDeps } from "./runtime"

export function createSessionActions(
  rt: SessionRuntime,
  deps: SessionRuntimeDeps & { t: (key: string) => string },
) {
  const { post, t } = deps
  const {
    store,
    setStore,
    currentSessionID,
    preferredSelection,
    setPreferredSelection,
    userSetAgents,
    selectedAgentName,
    pendingAgentSelection,
    setPendingAgentSelection,
    pendingOptimistic,
    environment,
  } = rt

  function selectAgent(name: string, sessionID?: string) {
    const id = sessionID ?? currentSessionID()
    if (id) {
      rt.memory.pin(id)
      setStore("agentSelections", id, name)
      return
    }
    const agent = selectedAgentName()
    const model = store.modelSelections[agent]
    if (!preferredSelection() && userSetAgents()[agent] && model) {
      setPreferredSelection({ ...model, variant: rt.variants.saved(model, agent) })
    }
    setPendingAgentSelection(name)
  }

  /** Create an optimistic user message + parts in the store so the UI updates instantly. */
  function addOptimistic(
    sid: string,
    messageID: string,
    text: string,
    files?: FileAttachment[],
    review?: ReviewMessageData,
    browserFeedback?: BrowserFeedbackData,
  ) {
    const now = Date.now()
    const temp = {
      id: messageID,
      sessionID: sid,
      role: "user" as const,
      createdAt: new Date(now).toISOString(),
      time: { created: now },
    }
    const pending = pendingOptimistic.get(sid) ?? new Set<string>()
    pending.add(messageID)
    pendingOptimistic.set(sid, pending)

    const parts = optimistic(messageID, text, files, review, browserFeedback)
    setStore("messages", sid, (msgs = []) => [...msgs, temp])
    setStore("parts", messageID, parts)
    if (parts.length > 0) rt.optimisticParts.set(messageID, new Set(parts.map((part) => part.id)))
    rt.patchPage(sid, { lastMutation: "append" })
    queueMicrotask(() => window.dispatchEvent(new CustomEvent("resumeAutoScroll")))
  }

  function dismiss(sid?: string) {
    const suggestion = rt.scopedSuggestions(sid)[0]
    if (suggestion) rt.dismissSuggestion(suggestion.id)
    for (const q of rt.scopedQuestions(sid)) {
      rt.dismissQuestion(q.id)
    }
  }

  function submit(input: SendMessageRequest) {
    const messageID = input.messageID ?? Identifier.ascending("message")
    const scope = input.draftID ?? input.sessionID
    if (scope) {
      batch(() => {
        rt.clearClose(scope)
        addOptimistic(scope, messageID, input.text, input.files, input.review, input.browserFeedback)
        rt.startSubmission(scope, messageID)
      })
    }
    post({ ...input, messageID })
  }

  function available(selection: ModelSelection | null): selection is ModelSelection {
    const resolved = resolveModelSelection({ ...environment(), override: selection })
    if (selection && resolved?.providerID === selection.providerID && resolved.modelID === selection.modelID)
      return true
    showToast({ variant: "error", title: t("dialog.model.select.title") })
    return false
  }

  return {
    selectAgent,
    addOptimistic,
    dismiss,
    submit,
    available,
  }
}
