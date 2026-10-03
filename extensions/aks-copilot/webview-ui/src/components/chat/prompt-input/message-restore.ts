import { SendMessageFailedMessage } from "../../../types/messages"
import { clearPendingDraftDiscarded, clearSessionDraftDiscarded, imageDrafts, isPendingDraftDiscarded, isSessionDraftDiscarded, scrollDrafts } from "../../../utils/draft-store"
import { failedPrompt, pendingDraftKey, scopeDraftKey, sessionDraftKey } from "../../../utils/prompt-drafts"
import { sandboxMessages } from "../prompt-sandbox-messages"
import { PromptInputContext } from "./context"
import { PromptInputProps } from "./types"
import { showToast } from "@aks-copilot/ui/toast"

export function installMessageRestore(input: PromptInputContext, props: PromptInputProps) {
  const unsubAutoApprove = input.vscode.onMessage((message) => {
    if (message.type === "autoApproveState") {
      input.setAutoApprove(message.active)
    }
  })
  input.unsubAutoApprove = unsubAutoApprove
  const restoreFailed = (failed: SendMessageFailedMessage) => {
    const restored = failedPrompt(failed)
    if (!restored) return
    const draft = restored.text
    if (
      (failed.draftID && isPendingDraftDiscarded(failed.draftID)) ||
      (failed.sessionID && isSessionDraftDiscarded(failed.sessionID))
    ) {
      if (failed.draftID) clearPendingDraftDiscarded(failed.draftID)
      if (failed.sessionID) clearSessionDraftDiscarded(failed.sessionID)
      return
    }
    if (failed.sessionID && !input.session.sessions().some((item) => item.id === failed.sessionID)) return
    const target = failed.sessionID
      ? scopeDraftKey(input.boxKey(), sessionDraftKey(failed.sessionID))
      : failed.draftID
        ? scopeDraftKey(input.boxKey(), pendingDraftKey(failed.draftID))
        : !input.session.currentSessionID() && !input.session.draftSessionID() && !input.session.userClearedSession()
          ? scopeDraftKey(input.boxKey(), "new")
          : undefined
    if (!target) return
    const comments = restored.comments
    const browser = restored.browsers
    const images = (failed.files ?? [])
      .filter((file) => file.mime.startsWith("image/") && file.url.startsWith("data:"))
      .map((file) => ({
        id: crypto.randomUUID(),
        filename: file.filename ?? "image",
        mime: file.mime,
        dataUrl: file.url,
      }))
    if (target !== input.draftKey()) {
      input.saveDraft(target, draft, comments, images, scrollDrafts.get(target) ?? 0, browser, [])
      return
    }
    // Do not overwrite a new draft the user started while the send was in flight.
    if (
      input.text().trim() ||
      input.reviewComments().length > 0 ||
      input.imageAttach.images().length > 0 ||
      input.browsers().length > 0 ||
      input.contexts().length > 0
    )
      return
    input.replaceReviewComments(comments)
    input.replace(browser)
    input.clearContexts()
    if (draft) {
      input.setText(draft)
      input.mention.seedFromText(draft)
      if (input.textareaRef) {
        input.textareaRef.value = draft
        input.adjustHeight()
        input.textareaRef.focus()
      }
    }
    if (images.length === 0) return
    input.imageAttach.replace(images)
    imageDrafts.set(target, images)
  }
  input.restoreFailed = restoreFailed
  const handleSandboxMessage = sandboxMessages({
    connected: input.server.isConnected,
    session: input.sandboxID,
    pending: input.sandboxRequest,
    clear: input.clearSandboxRequest,
    defaults: input.sandboxDefault,
    setDefault: input.setSandboxDefault,
    states: input.sandboxes,
    setStates: input.setSandboxes,
    reset: () => {
      input.sandboxAttempts = 0
      if (input.sandboxRetry) clearTimeout(input.sandboxRetry)
      input.sandboxRetry = undefined
    },
    retry: input.retrySandbox,
    refresh: input.requestSandbox,
    error: (reason) =>
      showToast({
        variant: "error",
        title: input.language.t("common.requestFailed"),
        description: reason,
      }),
  })
  input.handleSandboxMessage = handleSandboxMessage
}
