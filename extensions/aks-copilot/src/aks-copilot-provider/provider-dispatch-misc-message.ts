import { aks_copilot_provider_handle_update_setting } from "./provider-handle-update-setting"
import * as vscode from "vscode"
import { ChatTextAreaAutocomplete } from "../services/autocomplete/chat-autocomplete/ChatTextAreaAutocomplete"
import { TelemetryProxy } from "../services/telemetry"
import { getErrorMessage } from "../aks-copilot-provider-utils"
import { normalizeEnhancePromptErrorMessage } from "../enhance-prompt-error"
import { parseMessageFiles } from "./message-files"
import { renameSession } from "./rename-session"
import { dismissNotification, resetReadNotifications } from "./notifications"
import { handleRequestCloudSessions, handleRequestCloudSessionData, handleImportAndSend } from "./handlers/cloud-session"
import { validateRecents, validateFavorites } from "../provider-actions"
import { feedbackMessage, type WebviewMessage } from "./provider-types"

export class aks_copilot_provider_dispatch_misc_message extends aks_copilot_provider_handle_update_setting {
  protected async dispatchMiscMessage(message: WebviewMessage): Promise<boolean> {
    switch (message.type) {
      case "requestChatCompletion": {
        if (!this.chatAutocomplete) {
          this.chatAutocomplete = new ChatTextAreaAutocomplete(this.connectionService)
        }
        void this.chatAutocomplete.handle(
          { type: "requestChatCompletion", text: message.text, requestId: message.requestId },
          {
            postMessage: (msg: { type: "chatCompletionResult"; text: string; requestId: string }) =>
              this.postMessage(msg),
          },
        )
        break
      }
      case "requestFileSearch":
      case "requestSessionSearch":
      case "requestFilePicker":
      case "requestTerminalContext":
        await this.handleContextRequest(message)
        break
      case "chatCompletionAccepted":
        this.chatAutocomplete?.telemetry.captureAcceptSuggestion(message.suggestionLength)
        break
      case "toggleRemote":
      case "setRemoteEnabled":
      case "requestRemoteStatus":
        this.remoteService
          ?.handleMessage(message.type, message.enabled)
          .then((s) => {
            if (s) this.sendRemoteStatus()
          })
          .catch((err) => console.error("[aks-copilot New] remote message failed:", err))
        break
      case "deleteSession":
        await this.handleDeleteSession(message.sessionID)
        break
      case "renameSession":
        await this.handleRenameSession(message.sessionID, message.title)
        break
      case "updateSetting":
        await this.handleUpdateSetting(message.key, message.value)
        break
      case "requestClaudeCompatSetting":
        this.sendClaudeCompatSetting()
        break
      case "requestTimelineSetting":
        this.sendTimelineSetting()
        break
      case "requestNotifications":
        this.fetchAndSendNotifications().catch((e) =>
          console.error("[aks-copilot New] fetchAndSendNotifications failed:", e),
        )
        break
      case "requestCloudSessions":
        await handleRequestCloudSessions(this.cloudSessionCtx, message)
        break
      case "requestGitRemoteUrl":
        void this.getGitRemoteUrl().then((url) => {
          this.postMessage({ type: "gitRemoteUrlLoaded", gitUrl: url ?? null })
        })
        break
      case "requestCloudSessionData":
        void handleRequestCloudSessionData(this.cloudSessionCtx, message.sessionId)
        break
      case "importAndSend": {
        const files = parseMessageFiles(message.files)
        const feedback = feedbackMessage(message)
        void handleImportAndSend(
          this.cloudSessionCtx,
          message.cloudSessionId,
          message.text,
          typeof message.messageID === "string" ? message.messageID : undefined,
          message.providerID,
          message.modelID,
          message.agent,
          message.variant,
          files,
          feedback?.review,
          typeof message.command === "string" ? message.command : undefined,
          typeof message.commandArgs === "string" ? message.commandArgs : undefined,
          feedback?.browserFeedback,
          typeof message.injectedTitle === "string" ? message.injectedTitle : undefined,
        )
        break
      }
      case "dismissNotification":
        await this.handleDismissNotification(message.notificationId)
        break
      case "resetAllSettings":
        await this.handleResetAllSettings()
        break
      case "resetReadNotifications":
        await resetReadNotifications(this.notificationsContext())
        break
      case "telemetry":
        TelemetryProxy.capture(message.event, message.properties)
        break
      case "persistVariant": {
        const stored = this.extensionContext?.globalState.get<Record<string, string>>("variantSelections") ?? {}
        stored[message.key] = message.value
        await this.extensionContext?.globalState.update("variantSelections", stored)
        break
      }
      case "requestVariants": {
        const variants = this.extensionContext?.globalState.get<Record<string, string>>("variantSelections") ?? {}
        this.postMessage({ type: "variantsLoaded", variants })
        break
      }
      case "persistRecents":
        await this.extensionContext?.globalState.update("recentModels", validateRecents(message.recents))
        break
      case "requestRecents": {
        const recents = validateRecents(this.extensionContext?.globalState.get("recentModels"))
        this.postMessage({ type: "recentsLoaded", recents })
        break
      }
      case "toggleFavorite": {
        await this.toggleFavorite(message)
        break
      }
      case "requestFavorites": {
        const favorites = validateFavorites(this.extensionContext?.globalState.get("favoriteModels"))
        this.postMessage({ type: "favoritesLoaded", favorites })
        break
      }
      case "enhancePrompt": {
        const sdkClient = this.client
        if (!sdkClient) {
          this.postMessage({
            type: "enhancePromptError",
            error: "Not connected to CLI backend",
            requestId: message.requestId,
          })
          break
        }
        void sdkClient.enhancePrompt
          .enhance({ text: message.text }, { throwOnError: true })
          .then(({ data }) => {
            this.postMessage({ type: "enhancePromptResult", text: data.text, requestId: message.requestId })
          })
          .catch((err: unknown) => {
            const raw = getErrorMessage(err) || "Failed to enhance prompt"
            const msg = normalizeEnhancePromptErrorMessage(raw)
            console.error("[aks-copilot New] aks_copilot_provider: Failed to enhance prompt:", err)
            vscode.window.showErrorMessage(`Enhance prompt failed: ${msg}`)
            this.postMessage({
              type: "enhancePromptError",
              error: msg,
              requestId: message.requestId,
            })
          })
        break
      }
      default:
        return false
    }
    return true
  }

}
