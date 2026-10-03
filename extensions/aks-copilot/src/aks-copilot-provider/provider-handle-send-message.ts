import { aks_copilot_provider_get_open_tab_paths } from "./provider-get-open-tab-paths"
import type { TextPartInput, FilePartInput } from "./provider-external-types"
import { getErrorMessage, runWithMessageConfirmation } from "../aks-copilot-provider-utils"
import { parseMessageFiles, type MessageFile } from "./message-files"
import { retryable, backoff } from "../util/retry"
import type { ReviewMessageData } from "../shared/review-comments"
import { feedbackMetadata, type BrowserFeedbackData } from "../shared/browser-feedback"
import { mergeInjected } from "../shared/injected-prompt"
import { feedbackMessage, type SendWebviewMessage } from "./provider-types"

export class aks_copilot_provider_handle_send_message extends aks_copilot_provider_get_open_tab_paths {
  protected async handleSendMessage(
    text: string,
    messageID?: string,
    sessionID?: string,
    draftID?: string,
    providerID?: string,
    modelID?: string,
    agent?: string,
    variant?: string,
    files?: MessageFile[],
    review?: ReviewMessageData,
    context?: string,
    contextDirectory?: string,
    browserFeedback?: BrowserFeedbackData,
    injectedTitle?: string,
  ): Promise<void> {
    if (!this.client) {
      this.postMessage({
        type: "sendMessageFailed",
        error: "Not connected to CLI backend",
        text,
        sessionID,
        draftID,
        messageID,
        files,
        review,
        browserFeedback,
      })
      return
    }

    let resolved: { sid: string; dir: string } | undefined
    try {
      resolved = await this.resolveSession(sessionID, draftID, context, contextDirectory)
      if (!resolved) return
      const sid = resolved.sid
      const dir = resolved.dir

      const parts: Array<TextPartInput | FilePartInput> = []
      if (files) {
        for (const f of files) {
          parts.push({ type: "file", mime: f.mime, url: f.url, filename: f.filename, source: f.source })
        }
      }
      parts.push({
        type: "text",
        text,
        metadata: mergeInjected(feedbackMetadata(review, browserFeedback), injectedTitle),
      })

      const editorContext = await this.gatherEditorContext(dir)
      if (draftID && this.closedDrafts.delete(draftID)) {
        for (const [k, v] of this.draftSessions) if (v.sid === sid) this.draftSessions.delete(k)
        return
      }

      if (messageID) {
        this.connectionService.recordMessageSessionId(messageID, sid)
      }

      await this.checkpoints.get(sid)
      // Wait for Playwright MCP before the prompt so its tools are advertised.
      // Kept outside withRetry so retryable prompt errors keep their backoff.
      // The Integrated Browser does not use Playwright and is not affected.
      await this.connectionService.prepareTools(dir)
      await runWithMessageConfirmation(this.confirmations, messageID, "aks_copilot_provider: Message request", () =>
        this.withRetry(
          () =>
            this.client!.session.promptAsync({
              sessionID: sid,
              directory: dir,
              messageID,
              parts,
              model: providerID && modelID ? { providerID, modelID } : undefined,
              agent,
              variant,
              editorContext,
              snapshotInitialization: this.opts.snapshotInitialization,
            }),
          sid,
          messageID,
        ),
      )
    } catch (error) {
      console.error("[aks-copilot New] aks_copilot_provider: Failed to send message:", error)
      this.postMessage({
        type: "sendMessageFailed",
        error: getErrorMessage(error) || "Failed to send message",
        text,
        sessionID: resolved?.sid ?? sessionID,
        draftID,
        messageID,
        files,
        review,
        browserFeedback,
      })
    }
  }


  protected async sendWebviewMessage(message: SendWebviewMessage): Promise<void> {
    const feedback = feedbackMessage(message)
    await this.handleSendMessage(
      message.text,
      typeof message.messageID === "string" ? message.messageID : undefined,
      message.sessionID,
      typeof message.draftID === "string" ? message.draftID : undefined,
      message.providerID,
      message.modelID,
      message.agent,
      message.variant,
      parseMessageFiles(message.files),
      feedback?.review,
      typeof message.agentManagerContext === "string" ? message.agentManagerContext : undefined,
      typeof message.contextDirectory === "string" ? message.contextDirectory : undefined,
      feedback?.browserFeedback,
      typeof message.injectedTitle === "string" ? message.injectedTitle : undefined,
    )
  }

}
