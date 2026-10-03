import {
  addSessionToLifecycleWorktree,
  closeLifecycleSession,
  createLifecycleWorktree,
  deleteLifecycleWorktree,
  promoteLifecycleSession,
  removeStaleLifecycleWorktree,
  removeWorktreeSnapshot,
  runLifecycleSetup,
} from "../provider-lifecycle"
import { createMultiVersion } from "../provider-multi-version"
import { forkSession } from "../fork-session"
import { handleRecovery, type RecoveryMessage } from "../worktree-recovery"
import { teardown } from "../pty-cleanup"
import { reconcileProject } from "../project/init"
import { buildKeybindingMap } from "../format-keybinding"
import { executeVscodeTask } from "../task-runner"
import type { ProjectContext } from "../project/context"
import type { WorktreeHealthReport } from "../worktree-reconcile"
import type { AgentManagerInMessage } from "../types"
import { WorktreeActionsLayer } from "./worktree-actions"

/** Worktree/session lifecycle actions, recovery, multi-version and setup script helpers. */
export abstract class LifecycleActionsLayer extends WorktreeActionsLayer {
  /** Create a new worktree with an auto-created first session. */
  protected async onCreateWorktree(baseBranch?: string, branchName?: string): Promise<null> {
    const ctx = this.context
    if (!ctx) return null
    await createLifecycleWorktree(ctx, this.lifecycleHost, { baseBranch, branchName })
    return null
  }

  /** Delete a worktree and dissociate its sessions. */
  protected async onDeleteWorktree(worktreeId: string): Promise<null> {
    const ctx = this.context
    if (!ctx) return null
    return deleteLifecycleWorktree(ctx, this.lifecycleHost, worktreeId)
  }

  /** Remove a stale worktree entry from state without touching the filesystem. */
  protected async onRemoveStaleWorktree(m: { worktreeId: string; keepSessions?: boolean }): Promise<null> {
    const ctx = this.context
    if (!ctx) return null
    return removeStaleLifecycleWorktree(ctx, this.lifecycleHost, m.worktreeId, m.keepSessions === true)
  }

  protected reconcileAndPush(ctx: ProjectContext): Promise<WorktreeHealthReport | undefined> {
    // Sizes that land later push themselves through the context's `sized` hook (see project/wiring).
    return reconcileProject(ctx, (...args: unknown[]) => this.log(...args))
  }

  protected recover(m: RecoveryMessage): Promise<null> {
    return handleRecovery(m, this.context, {
      post: (message) => this.postToWebview(message),
      push: () => this.pushState(),
      log: (...args) => this.log(...args),
      reconcile: (ctx) => this.reconcileAndPush(ctx),
      refresh: (worktreeId) => (this.prBridge.poller.refresh(worktreeId, true), this.statsPoller.revive(worktreeId)),
      reveal: (path) => this.host.revealInOS(path),
      teardown: (root, path) => teardown((dir) => this.connectionService.getClientAsync(dir), root, path),
      removeSnapshot: (root, path) => removeWorktreeSnapshot(this.lifecycleHost, root, path),
      withProgress: (title, task) => this.host.withProgress(title, task),
      notifyResult: (kind, message) => this.host.notify(kind, message),
    })
  }

  /** Promote a session: create a worktree and move the session into it. */
  protected async onPromoteSession(sessionId: string): Promise<null> {
    const ctx = this.context
    if (!ctx) return null
    return promoteLifecycleSession(ctx, this.lifecycleHost, sessionId)
  }

  /** Add a new session to an existing worktree. */
  protected async onAddSessionToWorktree(worktreeId: string, sessionId?: string): Promise<null> {
    const ctx = this.context
    if (!ctx) return null
    return addSessionToLifecycleWorktree(ctx, this.lifecycleHost, worktreeId, sessionId)
  }

  protected onForkSession(sessionId: string, worktreeId?: string, messageId?: string): Promise<null> {
    return forkSession(
      {
        getClient: () => this.connectionService.getClient(),
        state: this.getStateManager(),
        directory: this.getRoot(),
        postError: (msg) => this.postToWebview({ type: "error", message: msg }),
        registerWorktreeSession: (sid, dir) => this.registerWorktreeSession(sid, dir),
        pushState: () => this.pushState(),
        notifyForked: (s, from, wt) =>
          this.postToWebview({
            type: "agentManager.sessionForked",
            projectId: this.context?.id,
            sessionId: s.id,
            forkedFromId: from,
            worktreeId: wt,
          }),
        registerSession: (s) => this.panel?.sessions.registerSession(s),
        log: (...args) => this.log(...args),
      },
      sessionId,
      worktreeId,
      messageId,
    )
  }

  /** Stop a session and remove it from Agent Manager. */
  protected async onCloseSession(sessionId: string): Promise<null> {
    const ctx = this.context
    if (!ctx) return null
    return closeLifecycleSession(ctx, this.lifecycleHost, sessionId)
  }

  /** Create N worktree sessions for the same prompt (multi-version mode). */
  protected async onCreateMultiVersion(
    msg: Extract<AgentManagerInMessage, { type: "agentManager.createMultiVersion" }>,
  ): Promise<null> {
    await this.waitForStateReady("onCreateMultiVersion")
    const ctx = this.context
    if (!ctx) return null
    return createMultiVersion(ctx, this.multiVersionHost, msg)
  }

  protected sendKeybindings(): void {
    const keybindings = this.host.extensionKeybindings()
    const bindings = buildKeybindingMap(keybindings, process.platform === "darwin")
    this.postToWebview({ type: "agentManager.keybindings", bindings })
  }

  /** Open the worktree setup script in the editor for user configuration. */
  protected async configureSetupScript(): Promise<void> {
    const service = this.getSetupScriptService()
    if (!service) return
    try {
      if (!service.hasScript()) {
        await service.createDefaultScript()
      }
      const resolved = service.resolveScript()
      if (!resolved) return
      await this.host.openDocument(resolved.path)
    } catch (error) {
      this.log(`Failed to open setup script: ${error}`)
    }
  }

  /** Copy .env files and run the worktree setup script. Blocks until complete. Shows progress in overlay. */
  protected async runSetupScriptForWorktree(
    worktreePath: string,
    branch?: string,
    worktreeId?: string,
    early?: () => Promise<void>,
  ): Promise<void> {
    const root = this.getRoot()
    if (!root) return

    await runLifecycleSetup(
      {
        service: this.getSetupScriptService(),
        destination: this.destination.value(),
        projectId: this.context?.id,
        worktreeId,
        branch,
        trusted: () => this.host.isTrusted(),
        manager: this.scripts.manager,
        vscode: executeVscodeTask,
        log: (msg) => this.outputChannel.appendLine(`[SetupScript] ${msg}`),
        post: (message) => this.postToWebview(message),
      },
      { worktreePath, repoPath: root },
      (msg) => this.outputChannel.appendLine(msg),
      early,
    )
  }

  protected async sendRepoInfo(): Promise<void> {
    const manager = this.getWorktreeManager()
    if (!manager) return
    try {
      const branch = await manager.currentBranch()
      const defaultBranch = await manager.defaultBranch()
      this.postToWebview({ type: "agentManager.repoInfo", branch, defaultBranch, projectId: this.context?.id })
    } catch (error) {
      this.log(`Failed to get current branch: ${error}`)
    }
  }
}
