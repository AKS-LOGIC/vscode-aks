import { aks_copilot_provider_handle_update_config } from "./provider-handle-update-config"
import * as path from "path"
import * as vscode from "vscode"
import { sessionToWebview, getErrorMessage } from "../aks-copilot-provider-utils"
import { renameSession } from "./rename-session"
import { handleFileSearch } from "./file-search"
import { handleSessionSearch } from "./session-search"
import { handleFilePicker } from "./file-picker"
import { getTerminalContents } from "../services/terminal/context"
import { getWorkStylePayload } from "./work-style"
import { handleQuestionReply, handleQuestionReject } from "./handlers/question"
import { stopSessionProcesses } from "./background-process"
import { type WebviewMessage, type ContextRequestMessage } from "./provider-types"

export class aks_copilot_provider_dispatch_config_message extends aks_copilot_provider_handle_update_config {
  protected async dispatchConfigMessage(message: WebviewMessage): Promise<boolean> {
    switch (message.type) {
      case "questionReply":
        this.noteFollowup(message.answers, message.sessionID)
        if (!(await handleQuestionReply(this.questionCtx, message.requestID, message.answers, message.sessionID))) {
          this.pendingFollowup = null
        }
        break
      case "questionReject":
        this.pendingFollowup = null
        await handleQuestionReject(this.questionCtx, message.requestID, message.sessionID)
        break
      case "sessionCostAlertResponse":
        await this.handleCostAlertResponse(message.sessionID, message.limit, message.response)
        break
      case "requestConfig":
        this.fetchAndSendConfig().catch((e) => console.error("[aks-copilot New] fetchAndSendConfig failed:", e))
        break
      case "requestGlobalConfig":
        this.fetchAndSendGlobalConfig().catch((e) => console.error("[aks-copilot New] fetchAndSendGlobalConfig failed:", e))
        break
      case "requestIndexingStatus":
        this.fetchAndSendIndexingStatus().catch((e) =>
          console.error("[aks-copilot New] fetchAndSendIndexingStatus failed:", e),
        )
        break
      case "requestIndexingSettings": {
        const project = await this.sendIndexingSettings(message.projectId)
        if (message.projectId && project) await this.fetchAndSendIndexingStatus(project.root, project.id)
        break
      }
      case "setIndexingConsent":
        await this.setIndexingConsent(message.projectId, message.enabled)
        break
      case "requestKiloEmbeddingModels":
        this.fetchAndSendKiloEmbeddingModels().catch((e) =>
          console.error("[aks-copilot New] fetchAndSendKiloEmbeddingModels failed:", e),
        )
        break
      case "requestImageModels":
        this.fetchAndSendImageModels().catch((e) => console.error("[aks-copilot New] fetchAndSendImageModels failed:", e))
        break
      case "updateConfig":
        await this.handleUpdateConfig(
          message.config,
          message.projectConfig,
          message.globalUnset,
          message.projectUnset,
          message.globalBindingId,
          message.projectBindingId,
        )
        break
      case "openSettingsTab":
        if (message.tab === "indexing") {
          await vscode.commands.executeCommand("aks-copilot.new.openIndexingSettings")
        }
        break
      case "setLanguage":
        await vscode.workspace
          .getConfiguration("aks-copilot.new")
          .update("language", message.locale || undefined, vscode.ConfigurationTarget.Global)
        this.connectionService.notifyLanguageChanged(message.locale as string)
        break
      default:
        return false
    }
    return true
  }

  protected async handleTerminalContext(requestId: string): Promise<void> {
    try {
      const output = await getTerminalContents(-1)
      this.postMessage({
        type: "terminalContextResult",
        requestId,
        content: output.content,
        truncated: output.truncated,
      })
    } catch (error) {
      console.error("[aks-copilot New] Failed to capture terminal context:", error)
      this.postMessage({
        type: "terminalContextError",
        requestId,
        error: getErrorMessage(error) || "Failed to capture terminal output",
      })
    }
  }

  /**
   * Drops every per-session cache entry we hold for the given id. Shared between
   * the user-initiated delete path (handleDeleteSession, after the backend
   * confirms) and the SSE session.deleted path (cascaded child deletes and
   * external CLI/TUI deletes that arrive via the event stream), so both paths
   * leave trackedSessionIds, sessionDirectories, and the related Maps in the
   * same state — including currentSession / contextSessionID / focused-session
   * registration. Without clearing those three, resolveSession() would still
   * see the deleted id via this.currentSession and the next send would target
   * a session the backend has already deleted.
   */

  protected async handleContextRequest(message: ContextRequestMessage): Promise<void> {
    if (message.type === "requestFileSearch") {
      await handleFileSearch({
        client: this.client,
        message,
        current: this.currentSession?.id,
        context: this.contextSessionID,
        dir: (id) => this.getWorkspaceDirectory(id),
        open: (dir) => this.getOpenTabPaths(dir),
        post: (msg) => this.postMessage(msg),
      })
      return
    }
    if (message.type === "requestSessionSearch") {
      await handleSessionSearch({
        client: this.client,
        message,
        current: this.currentSession?.id,
        context: this.contextSessionID,
        dir: (id) => this.getWorkspaceDirectory(id),
        exclude: this.currentSession?.id,
        post: (msg) => this.postMessage(msg),
      })
      return
    }
    if (message.type === "requestFilePicker") {
      await handleFilePicker({ requestId: message.requestId, post: (msg) => this.postMessage(msg) })
      return
    }
    if (message.type === "requestTerminalContext") {
      void this.handleTerminalContext(message.requestId)
    }
  }


  protected async handleDeleteSession(sessionID: string): Promise<void> {
    if (!this.client) {
      this.postMessage({ type: "error", message: "Not connected to CLI backend" })
      return
    }

    try {
      const workspaceDir = this.getSessionDirectory(
        sessionID,
        this.currentSession?.id === sessionID ? this.currentSession : undefined,
      )
      await stopSessionProcesses(this.client, sessionID, workspaceDir)
      await this.client.session.delete({ sessionID, directory: workspaceDir }, { throwOnError: true })
      this.pruneDeletedSession(sessionID)
      if (this.currentSession?.id === sessionID) {
        this.contextSessionID = undefined
        this.setCurrentSession(null)
        this.focusSession(undefined)
      }
      this.postMessage({ type: "sessionDeleted", sessionID })
    } catch (error) {
      console.error("[aks-copilot New] aks_copilot_provider: Failed to delete session:", error)
      this.postMessage({
        type: "error",
        message: getErrorMessage(error) || "Failed to delete session",
      })
    }
  }


  protected async handleRenameSession(sessionID: string, title: string): Promise<void> {
    try {
      const updated = await renameSession({
        client: this.client,
        sessionID,
        title,
        directory: this.getWorkspaceDirectory(sessionID),
      })
      if (this.currentSession?.id === sessionID) this.setCurrentSession(updated)
      this.postMessage({ type: "sessionUpdated", session: this.sessionToWebview(updated) })
    } catch (error) {
      console.error("[aks-copilot New] aks_copilot_provider: Failed to rename session:", error)
      this.postMessage({ type: "error", message: getErrorMessage(error) || "Failed to rename session" })
    }
  }

  /**
   * Export a full session transcript as Markdown.
   */

  protected sendWorkStyle(): void {
    this.postMessage(getWorkStylePayload())
  }


  protected async promptSearchRestart(): Promise<void> {
    const choice = await vscode.window.showInformationMessage(
      "Restart the aks_copilot backend for the new browser search settings to take effect.",
      "Reload Window",
    )
    if (choice === "Reload Window") await vscode.commands.executeCommand("workbench.action.reloadWindow")
  }

  /**
   * Reset all "aks-copilot.new.*" extension settings to their defaults by reading
   * contributes.configuration from the extension's package.json at runtime.
   * Only resets settings under the "aks-copilot.new." namespace to avoid touching
   * settings from the previous version of the extension which shares the same
   * extension ID and "aks-copilot.*" namespace.
   */
}
