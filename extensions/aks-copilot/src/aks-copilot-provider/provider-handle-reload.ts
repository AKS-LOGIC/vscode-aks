import { aks_copilot_provider_do_initialize_connection } from "./provider-do-initialize-connection"
import * as vscode from "vscode"
import { saveImage } from "./save-image"
import { mapSSEEventToWebviewMessage, sameDirectory } from "../aks-copilot-provider-utils"
import { parseMessageFiles } from "./message-files"
import { clearCommandsCache } from "./commands"
import { handleForkSession } from "./fork-session"
import { openConfig } from "./open-config"
import { handleLogin, handleLogout, handleSetOrganization } from "./handlers/auth"
import { handlePermissionResponse } from "./handlers/permission-handler"
import { type ContextMessage, type WebviewMessage, type SendWebviewMessage } from "./provider-types"

export class aks_copilot_provider_handle_reload extends aks_copilot_provider_do_initialize_connection {
  protected async handleReload(): Promise<void> {
    if (!this.client) {
      console.warn("[aks-copilot New] handleReload: no client connection")
      return
    }
    const dir = this.getWorkspaceDirectory(this.currentSession?.id)
    try {
      await this.client.instance.reload({ directory: dir }, { throwOnError: true })
    } catch (err) {
      // wrapClientError exposes the HTTP status via `cause`, not `response`.
      const cause = err instanceof Error ? err.cause : undefined
      const status =
        cause && typeof cause === "object" && "status" in cause ? (cause as { status?: number }).status : undefined
      if (status === 409) {
        vscode.window.showWarningMessage(
          "Cannot reload while a session is running in this project. Wait for it to finish or abort it first.",
        )
        return
      }
      console.error("[aks-copilot New] handleReload: reload endpoint failed:", err)
      const detail = err instanceof Error && err.message ? err.message : "See extension logs for details."
      vscode.window.showErrorMessage(`Reload failed. ${detail}`)
      return
    }
    this.clearCommandsCache()
    if (!sameDirectory(dir, this.getWorkspaceDirectory())) {
      await this.reloadAfterAuthChange()
      return
    }
    await Promise.all([
      this.fetchAndSendConfig(),
      this.fetchAndSendAgents(),
      this.fetchAndSendSkills(),
      this.fetchAndSendCommands(),
    ])
  }

  /** Public reload entry point for VS Code commands. */

  protected async dispatchSessionMessage(message: WebviewMessage): Promise<boolean> {
    switch (message.type) {
      case "webviewReady":
        console.log("[aks-copilot New] aks_copilot_provider: ✅ webviewReady received")
        this.isWebviewReady = true
        for (const event of this.connectionService.getPendingCompletions()) {
          this.postMessage(mapSSEEventToWebviewMessage(event, event.properties.sessionID))
        }
        this.postMessage({ type: "webviewActiveChanged", active: this.active })
        this.visibleTaskStreams.clear()
        this.flushPendingKiloModel()
        await this.syncWebviewState("webviewReady")
        this.flushPendingReviewComments()
        this.recoverPendingPrompts()
        this.readyResolvers.splice(0).forEach((r) => r())
        break
      case "sendMessage": {
        await this.sendWebviewMessage(message as SendWebviewMessage)
        break
      }
      case "sendCommand": {
        const msg = message as typeof message & ContextMessage
        await this.handleSendCommand(
          message.command,
          message.arguments,
          typeof message.messageID === "string" ? message.messageID : undefined,
          message.sessionID,
          typeof message.draftID === "string" ? message.draftID : undefined,
          message.providerID,
          message.modelID,
          message.agent,
          message.variant,
          parseMessageFiles(message.files),
          typeof message.agentManagerContext === "string" ? message.agentManagerContext : undefined,
          typeof msg.contextDirectory === "string" ? msg.contextDirectory : undefined,
        )
        break
      }
      case "abort":
        this.cancelRetry(message.sessionID ?? "")
        await this.handleAbort(message.sessionID, message.scope)
        break
      case "revertSession":
        this.checkpoint(message.sessionID, () =>
          this.handleRevertSession(message.sessionID, message.messageID, message.partID),
        )
        break
      case "unrevertSession":
        this.checkpoint(message.sessionID, () => this.handleUnrevertSession(message.sessionID))
        break
      case "deleteMessage":
        await this.handleDeleteMessage(message.sessionID, message.messageID, message.requestID)
        break
      case "permissionResponse":
        await handlePermissionResponse(
          this.permissionCtx,
          message.permissionId,
          message.sessionID,
          message.response,
          message.approvedAlways,
          message.deniedAlways,
          message.feedback,
        )
        break
      case "createSession":
        await this.handleCreateSession()
        break
      case "clearSession":
        this.stopCurrentSessionProcesses()
        this.contextSessionID = undefined
        this.setCurrentSession(null)
        this.focusSession()
        break
      case "loadMessages":
        // Don't await: allow parallel loads so rapid session switching
        // isn't blocked by slow responses for earlier sessions.
        void this.handleLoadMessages(message.sessionID, {
          mode: message.mode,
          focus: message.focus,
          before: message.before,
          limit: message.limit,
        })
        break
      case "loadSessions":
        this.handleLoadSessions(message.more === true).catch((e) =>
          console.error("[aks-copilot New] handleLoadSessions failed:", e),
        )
        break
      case "requestSessionModelUsage":
        void this.fetchAndSendSessionModelUsage(message.sessionID, message.requestID)
        break
      case "login": {
        const attempt = ++this.loginAttempt
        await handleLogin(this.authCtx, attempt, () => this.loginAttempt)
        break
      }
      case "cancelLogin":
        this.loginAttempt++
        this.postMessage({ type: "deviceAuthCancelled" })
        break
      case "logout":
        await handleLogout(this.authCtx)
        break
      case "setOrganization":
        if (typeof message.organizationId === "string" || message.organizationId === null) {
          await handleSetOrganization(this.authCtx, message.organizationId)
        }
        break
      case "openSettingsPanel":
        vscode.commands.executeCommand("aks-copilot.new.settingsButtonClicked", message.tab, message.projectId)
        break
      case "openVSCodeSettings":
        vscode.commands.executeCommand("workbench.action.openSettings", message.query)
        break
      case "openConfigFile":
        await openConfig(message.scope, message.labels, this.getProjectDirectory(this.currentSession?.id))
        break
      case "openMarketplacePanel":
        this.openMarketplacePanel(message.directory)
        break
      case "forkSession":
        handleForkSession(this.forkCtx, message.sessionId, message.messageId).catch((e) =>
          console.error("[aks-copilot New] handleForkSession failed:", e),
        )
        break
      case "retryConnection":
        console.log("[aks-copilot New] aks_copilot_provider: 🔄 Retrying connection...")
        this.initializeConnection().catch((e) =>
          console.error("[aks-copilot New] aks_copilot_provider: ❌ Retry connection failed:", e),
        )
        break
      case "reload":
        this.handleReload().catch((e) => console.error("[aks-copilot New] aks_copilot_provider: Reload failed:", e))
        break
      case "openSubAgentViewer":
        vscode.commands.executeCommand(
          "aks-copilot.new.openSubAgentViewer",
          message.sessionID,
          message.title,
          this.getWorkspaceDirectory(message.parentSessionID),
        )
        break
      case "saveImage":
        await saveImage(this.getWorkspaceDirectory(this.currentSession?.id), message)
        break
      default:
        return false
    }
    return true
  }
}
