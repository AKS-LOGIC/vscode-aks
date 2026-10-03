import { aks_copilot_provider_handle_send_message } from "./provider-handle-send-message"
import * as vscode from "vscode"
import { sessionToWebview, getErrorMessage, runWithMessageConfirmation, resolveContextDirectory } from "../aks-copilot-provider-utils"
import { type MessageFile } from "./message-files"
import { completesWithoutStatus, goalControl } from "./command-completion"

export class aks_copilot_provider_handle_send_command extends aks_copilot_provider_handle_send_message {
  protected async handleSendCommand(
    command: string,
    args: string,
    messageID?: string,
    sessionID?: string,
    draftID?: string,
    providerID?: string,
    modelID?: string,
    agent?: string,
    variant?: string,
    files?: MessageFile[],
    context?: string,
    contextDirectory?: string,
  ): Promise<void> {
    if (!this.client) {
      this.postMessage({
        type: "sendMessageFailed",
        error: "Not connected to CLI backend",
        text: `/${command} ${args}`.trim(),
        sessionID,
        draftID,
        messageID,
        files,
      })
      return
    }

    let resolved: { sid: string; dir: string } | undefined
    try {
      resolved = await this.resolveSession(sessionID, draftID, context, contextDirectory)
      if (!resolved) return
      const control = goalControl(command, args)
      const stopping = control && args.trim() !== ""
      const sid = resolved.sid
      const dir = resolved.dir

      if (messageID) {
        this.connectionService.recordMessageSessionId(messageID, sid)
      }

      const parts = files?.map((f) => ({
        type: "file" as const,
        mime: f.mime,
        url: f.url,
        filename: f.filename,
        source: f.source,
      }))

      if (!control) {
        await this.checkpoints.get(sid)
        await this.connectionService.prepareTools(dir)
      }
      const send = () =>
        this.client!.session.command({
          sessionID: sid,
          directory: dir,
          command,
          arguments: args,
          messageID,
          model: !control && providerID && modelID ? `${providerID}/${modelID}` : undefined,
          agent: control ? undefined : agent,
          variant: control ? undefined : variant,
          parts,
          snapshotInitialization: this.opts.snapshotInitialization,
        })
      await runWithMessageConfirmation(this.confirmations, messageID, "aks_copilot_provider: Command request", async () => {
        if (command !== "goal") return this.withRetry(send, sid, messageID)
        const result = await send()
        if (result.error) throw result.error
        if (args.trim()) return
        const message = result.data?.parts
          .filter((part) => part.type === "text")
          .map((part) => part.text)
          .join("\n")
        if (message) void vscode.window.showInformationMessage(message)
      })
      if (messageID && completesWithoutStatus(command)) {
        this.postMessage({ type: "sessionCommandCompleted", messageID })
      }
    } catch (error) {
      console.error("[aks-copilot New] aks_copilot_provider: Failed to send command:", error)
      this.postMessage({
        type: "sendMessageFailed",
        error: getErrorMessage(error) || "Failed to send command",
        text: `/${command} ${args}`.trim(),
        sessionID: resolved?.sid ?? sessionID,
        draftID,
        messageID,
        files,
      })
    }
  }


  protected cancelRetry(sid: string): void {
    const controller = this.retryAbortControllers.get(sid)
    if (controller) {
      controller.abort()
      this.postMessage({ type: "sessionStatus", sessionID: sid, status: "idle" })
    }
  }


  protected stopSession(sid: string, scope?: "session" | "tree"): Promise<boolean> {
    this.cancelRetry(sid)
    const client = this.client
    if (!client) return Promise.resolve(false)
    const dir = this.getWorkspaceDirectory(sid)
    this.aborts.preserve(sid, this.sessionStatusMap.get(sid), dir)
    return this.aborts.stop(
      client,
      sid,
      dir,
      (dir, action) => this.connectionService.runExplicitAbort(sid, dir, action),
      scope,
    )
  }


  protected async handleAbort(sessionID?: string, scope?: "session" | "tree"): Promise<void> {
    const sid = sessionID || this.currentSession?.id
    if (!sid || !(await this.stopSession(sid, scope))) return
    this.mark(sid)
    this.publish(sid, { type: "idle" })
  }


  protected async handleRevertSession(sessionID: string, messageID: string, partID?: string): Promise<void> {
    if (!this.client) return
    const dir = this.getWorkspaceDirectory(sessionID)
    const { data, error } = await this.client.session.revert({ sessionID, messageID, partID, directory: dir })
    if (error) {
      console.error("[aks-copilot New] aks_copilot_provider: Failed to revert session:", error)
      this.postMessage({ type: "error", message: "Failed to revert session", sessionID })
      throw error
    }
    if (!data) throw new Error("Revert returned no session")
    this.refreshes.set(sessionID, (this.refreshes.get(sessionID) ?? 0) + 1)
    if (this.currentSession?.id === sessionID) this.setCurrentSession(data)
    this.postMessage({ type: "sessionUpdated", session: sessionToWebview(data) })
  }


  protected async handleUnrevertSession(sessionID: string): Promise<void> {
    if (!this.client) return
    const dir = this.getWorkspaceDirectory(sessionID)
    const { data, error } = await this.client.session.unrevert({ sessionID, directory: dir })
    if (error) {
      console.error("[aks-copilot New] aks_copilot_provider: Failed to unrevert session:", error)
      this.postMessage({ type: "error", message: "Failed to redo session", sessionID })
      throw error
    }
    if (!data) throw new Error("Redo returned no session")
    this.refreshes.set(sessionID, (this.refreshes.get(sessionID) ?? 0) + 1)
    if (this.currentSession?.id === sessionID) this.setCurrentSession(data)
    this.postMessage({ type: "sessionUpdated", session: sessionToWebview(data) })
  }

  /**
   * Handle compact (context summarization) request from the webview.
   */

  protected async handleDeleteMessage(sessionID: string, messageID: string, requestID?: string): Promise<void> {
    const result = {
      type: "deleteMessageResult" as const,
      sessionID,
      messageID,
      ...(requestID !== undefined ? { requestID } : {}),
    }
    const client = this.client
    if (!client) {
      this.postMessage({ type: "error", message: "Not connected to CLI backend", sessionID })
      this.postMessage({ ...result, success: false })
      return
    }

    try {
      const response = await client.session.deleteMessage(
        { sessionID, messageID, directory: this.getWorkspaceDirectory(sessionID), queued: true },
        { throwOnError: true },
      )
      this.postMessage({ ...result, success: response.data === true })
    } catch (error) {
      console.error("[aks-copilot New] aks_copilot_provider: Failed to delete message:", error)
      this.postMessage({
        type: "error",
        message: getErrorMessage(error) || "Failed to delete message",
        sessionID,
      })
      this.postMessage({ ...result, success: false })
    }
  }

  /**
   * Handle renaming a session.
   */

  protected getContextDirectory(): string {
    return resolveContextDirectory({
      currentSessionID: this.currentSession?.id,
      contextSessionID: this.contextSessionID,
      sessionDirectories: this.sessionDirectories,
      workspaceDirectory: this.getRootDirectory(),
    })
  }

}
