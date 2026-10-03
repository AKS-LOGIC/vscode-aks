import { SendMessageFailedMessage } from "../../../types/messages"
import { hasPopup, isTextControl, ownsFocusRegion } from "../../../utils/focus"
import { PromptInputContext } from "./context"
import { PromptInputProps } from "./types"
import { onCleanup } from "solid-js"

export function installSubscription(input: PromptInputContext, props: PromptInputProps) {
  const unsubscribe = input.vscode.onMessage((message) => {
    if (input.handleSandboxMessage(message)) return

    if (message.type === "setChatBoxMessage") {
      input.restoreBox(message)
    }

    if (message.type === "appendChatBoxMessage") input.appendBox(message)

    if (message.type === "appendChatContext") input.appendContext(message)

    if (message.type === "appendReviewComments") input.appendReviews(message)

    if (message.type === "triggerTask") {
      if (input.isDisabled()) return
      const sel = input.session.selected(input.sid())
      input.session.sendMessage(
        message.text,
        sel?.providerID,
        sel?.modelID,
        undefined,
        undefined,
        input.ctx(),
        undefined,
        undefined,
        undefined,
        message.injectedTitle,
      )
    }

    if (message.type === "sendMessageFailed") {
      if (message.messageID && input.goal.finish(message.messageID, false)) {
        return
      }
      input.restoreFailed(message as SendMessageFailedMessage)
    }

    if (message.type === "sessionCommandCompleted") {
      input.goal.finish(message.messageID, true)
    }

    if (message.type === "sessionCreated") input.created(message)

    if (message.type === "action" && message.action === "focusInput") {
      input.textareaRef?.focus()
    }

    if (message.type === "action" && message.action === "restoreInput") {
      if (hasPopup()) return
      const active = document.activeElement
      if (ownsFocusRegion(active)) return
      if (active && active !== input.textareaRef && isTextControl(active)) return
      input.textareaRef?.focus({ preventScroll: true })
    }

    if (message.type === "enhancePromptResult") {
      const result = message as import("../../../types/messages").EnhancePromptResultMessage
      if (result.requestId === `enhance-${input.draftKey()}-${input.enhanceCounter}`) {
        input.setText(result.text)
        input.mention.seedFromText(result.text)
        input.setEnhancing(false)
        if (input.textareaRef) {
          input.textareaRef.value = result.text
          input.adjustHeight()
          input.textareaRef.focus()
        }
      }
    }

    if (message.type === "enhancePromptError") {
      const result = message as import("../../../types/messages").EnhancePromptErrorMessage
      if (result.requestId === `enhance-${input.draftKey()}-${input.enhanceCounter}`) {
        input.setEnhancing(false)
      }
    }

    if (message.type === "filePickerResult") {
      if (input.defer(input.draftKey(), () => input.mention.insertFilePickerResult(message.path, message.requestId))) return
      input.mention.insertFilePickerResult(message.path, message.requestId)
    }
  })
  input.unsubscribe = unsubscribe
  input.vscode.postMessage({ type: "requestAutoApproveState" })
  onCleanup(() => {
    props.onEditReady?.(false)
    // Keep delayed host input in its draft even if the composer unmounts before acknowledgement.
    input.flushing = true
    for (const [key, work] of input.deferred) work.forEach((apply) => apply(key))
    input.deferred.clear()
    // Persist current draft before unmounting
    input.saveDraft(input.draftKey(), input.text(), input.reviewComments(), input.imageAttach.images())
    if (input.sandboxRetry) clearTimeout(input.sandboxRetry)
    input.unsubAutoApprove()
    input.unsubscribe()
  })
}
