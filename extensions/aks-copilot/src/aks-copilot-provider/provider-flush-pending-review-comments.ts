import { aks_copilot_provider_send_browser_settings } from "./provider-send-browser-settings"
import * as vscode from "vscode"
import type { Session } from "./provider-external-types"
import { handleEditorAction } from "./editor-actions"
import type { PRReviewCommentData } from "../shared/review-comments"
import type { Agent } from "./provider-external-types"
import { retention } from "../services/task-cleanup/retention"
import { failure } from "../services/task-cleanup/failure"
import { type TypedWebviewMessage } from "./provider-types"

export class aks_copilot_provider_flush_pending_review_comments extends aks_copilot_provider_send_browser_settings {
  protected flushPendingReviewComments(): void {
    if (!this.webview || !this.isWebviewReady || this.pendingReviewComments.length === 0) return

    const pending = this.pendingReviewComments
    this.pendingReviewComments = []

    for (const entry of pending) {
      this.postMessage({ type: "appendReviewComments", ...entry })
    }
  }

  /**
   * Get the git remote URL for the current workspace using VS Code's built-in Git API.
   * Returns undefined if not in a git repo or no remotes are configured.
   */

  public async appendReviewComments(comments: unknown[], autoSend = false, sessionID?: string): Promise<void> {
    this.pendingReviewComments.push({ comments, autoSend, ...(sessionID ? { sessionID } : {}) })

    if (!this.webview) {
      await vscode.commands.executeCommand(`${aks_copilot_provider_send_browser_settings.viewType}.focus`)
    }

    this.flushPendingReviewComments()
  }


  protected async openChanges(sessionId?: string, turnId?: string, comment?: PRReviewCommentData): Promise<void> {
    const id = sessionId ?? this.currentSession?.id
    const dir = this.routeSessionDirectory(id)
    if (dir === null) return
    const directory = comment
      ? (dir ?? this.getWorkspaceDirectory(id))
      : id
        ? this.sessionGitDirectories.get(id)
        : undefined
    const args = {
      sessionId: id,
      turnId,
      directory,
      comment,
      beside: this.opts.topBarSurface === "tab",
      onComments: (comments: unknown[], autoSend: boolean) => {
        if (!this.canReceiveReviewComments() && this.reviewCommentsHandler) {
          const draft = id?.startsWith("sidebar-pending:") || id?.startsWith("pending:")
          this.reviewCommentsHandler(comments, draft ? false : autoSend, draft ? undefined : id, directory)
          return
        }
        void this.appendReviewComments(comments, autoSend, id)
      },
    }
    if (this.diffViewerProvider) {
      this.diffViewerProvider.openFromCommand(args)
      return
    }
    await vscode.commands.executeCommand("aks-copilot.new.showChanges", args)
  }


  protected handleEditorOpenMessage(message: Parameters<typeof handleEditorAction>[0]): boolean {
    return handleEditorAction(message, {
      // An explicit sessionID (e.g. from validateFiles) takes precedence over
      // the live currentSession — see editor-actions.ts's validateFiles case.
      dir: (sessionID) => this.getWorkspaceDirectory(sessionID ?? this.currentSession?.id),
      diff: this.diffVirtualProvider,
      openPRComment: (comment, sessionID) => this.openChanges(sessionID, undefined, comment),
      openMarkdown: (file, sessionID) => {
        if (!this.documentViewerProvider) return false
        this.documentViewerProvider.openFromCommand({
          sessionId: sessionID,
          directory: this.getWorkspaceDirectory(sessionID ?? this.currentSession?.id),
          file,
        })
        return true
      },
      storage: this.extensionContext?.globalStorageUri,
      post: (msg) => this.postMessage(msg),
    })
  }


  protected async sendAgentManagerSettingsBranches(
    projectId: string,
    generation: number,
    requestId: string,
  ): Promise<void> {
    const handler = this.opts.agentManagerSettings
    if (!handler) return
    const data = await handler.branches(projectId)
    if (this.settingsGeneration !== generation) return
    this.postMessage(
      data
        ? { type: "agentManagerSettingsBranchesLoaded", ...data, requestId }
        : {
            type: "agentManagerSettingsBranchesLoaded",
            projectId,
            branches: [],
            defaultBranch: "",
            requestId,
            error: true,
          },
    )
  }


  protected async sendAgentManagerSettings(
    projectId: string | undefined,
    withBranches: boolean,
    generation: number,
    requestId: string,
  ): Promise<void> {
    const handler = this.opts.agentManagerSettings
    if (!handler) return
    const projects = await handler.projects(projectId)
    if (this.settingsGeneration !== generation) return
    const selected = projects.some((project) => project.id === projectId) ? projectId : projects[0]?.id
    const branch = selected ? await handler.defaultBranch(selected) : undefined
    if (this.settingsGeneration !== generation) return
    const items = selected
      ? projects.map((project) => (project.id === selected ? { ...project, defaultBranch: branch } : project))
      : projects
    this.postMessage({ type: "agentManagerSettingsLoaded", projects: items, projectId: selected, requestId })
    if (withBranches && selected) await this.sendAgentManagerSettingsBranches(selected, generation, requestId)
  }


  protected async handleAgentManagerSettingsMessage(
    message: TypedWebviewMessage & { projectId?: string; branch?: string; requestId?: string },
  ): Promise<boolean> {
    const handler = this.opts.agentManagerSettings
    if (!handler) return false
    const requestId = message.requestId
    if (typeof requestId !== "string") return false
    // Only Agent Manager settings messages participate in the generation
    // guard: unrelated Settings-panel requests also carry requestId and must
    // not invalidate an in-flight projects/branches response.
    if (
      message.type !== "requestAgentManagerSettings" &&
      message.type !== "requestAgentManagerSettingsBranches" &&
      message.type !== "setAgentManagerDefaultBaseBranch" &&
      message.type !== "configureAgentManagerSetupScript"
    )
      return false
    // The settings handler is project-scoped by projectId; the panel's own
    // project directory (config bindings, saves, local-config opens) must
    // stay untouched so Agent Manager tab traffic cannot expire unsaved
    // config edits.
    const generation = ++this.settingsGeneration
    if (message.type === "requestAgentManagerSettings") {
      await this.sendAgentManagerSettings(message.projectId, false, generation, requestId)
      return true
    }
    if (message.type === "requestAgentManagerSettingsBranches" && message.projectId) {
      await this.sendAgentManagerSettingsBranches(message.projectId, generation, requestId)
      return true
    }
    if (message.type === "setAgentManagerDefaultBaseBranch" && message.projectId) {
      await handler.setDefaultBaseBranch(message.projectId, message.branch)
      if (this.settingsGeneration !== generation) return true
      await this.sendAgentManagerSettings(message.projectId, false, generation, requestId)
      return true
    }
    if (message.type === "configureAgentManagerSetupScript" && message.projectId) {
      await handler.configureSetupScript(message.projectId)
      if (this.settingsGeneration !== generation) return true
      await this.sendAgentManagerSettings(message.projectId, false, generation, requestId)
      return true
    }
    return false
  }


  protected autoCleanup() {
    return this.extensionContext ? retention(this.connectionService, this.extensionContext) : undefined
  }


  protected async handleAutoCleanupMessage(message: TypedWebviewMessage & { requestID?: unknown }): Promise<boolean> {
    const requestID = typeof message.requestID === "string" ? message.requestID : undefined
    if (message.type === "requestAutoCleanupState") {
      const service = this.autoCleanup()
      const result = await service?.status().then(
        (status) => ({ status, error: undefined }),
        (error: unknown) => {
          const diagnostic = failure(error)
          console.warn("[aks-copilot New] Session cleanup status request failed:", {
            ...diagnostic,
            connection: this.connectionState,
          })
          return { status: null, error: diagnostic.reason }
        },
      )
      const status = result?.status
      this.postMessage({
        type: "autoCleanupStateLoaded",
        requestID,
        last: status?.last ?? service?.lastResult() ?? null,
        progress: status?.progress,
        pending: service?.running,
        ...(!status ? { error: result?.error ?? "status" } : {}),
      })
      return true
    }
    if (message.type === "runAutoCleanupNow") {
      const service = this.autoCleanup()
      const status = await service?.run(true).catch(() => null)
      this.postMessage({
        type: "autoCleanupStateLoaded",
        requestID,
        last: status?.last ?? service?.lastResult() ?? null,
        progress: status?.progress,
        pending: service?.running,
        ...(!status ? { error: "run" } : {}),
      })
      return true
    }
    return false
  }

}
