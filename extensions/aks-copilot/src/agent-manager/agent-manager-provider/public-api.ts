import * as fs from "fs"
import * as path from "path"
import { getErrorMessage } from "../../aks-copilot-provider-utils"
import { resolveWorktreeFile } from "../worktree-file-path"
import { revealManagedSession } from "../reveal-session"
import { continueInWorktree } from "../continue-in-worktree"
import { runDoctor } from "../worktree-doctor"
import { reconcileProject } from "../project/init"
import { focusPanelPrompt, revealPanel } from "../focus-panel"
import { UiMessagesLayer } from "./ui-messages"

/** Public entry points and provider shutdown. */
export abstract class PublicApiLayer extends UiMessagesLayer {
  /** Open a worktree directory directly in VS Code. */
  protected openWorktreeDirectory(worktreeId: string): void {
    const worktree = this.getStateManager()?.getWorktree(worktreeId)
    if (!worktree) return
    const target = path.normalize(worktree.path)
    if (!fs.existsSync(target)) {
      this.log(`openWorktreeDirectory: missing path ${target}`)
      this.host.showError("Worktree folder does not exist on disk.")
      return
    }
    this.host.openFolder(target, true)
  }

  /** Open a file from a worktree or local session in the VS Code editor. */
  protected openWorktreeFile(id: string, filePath: string, line?: number, column?: number): void {
    const target = resolveWorktreeFile(this.getStateManager(), id, filePath, this.getRoot())
    if (target) this.host.openFile(target, line, column)
  }

  /**
   * Reveal the Agent Manager panel and focus the prompt input.
   * Used for the keyboard shortcut to switch back from terminal.
   */
  public focusPanel(): void {
    const panel = this.panel
    if (!panel) return
    revealPanel(panel, false, () =>
      focusPanelPrompt(panel, this.waitForPanelReady(panel), this.waitForPanelActive(panel)),
    )
  }

  public isActive(): boolean {
    return this.panel?.active === true
  }

  public async showMemory(): Promise<void> {
    const panel = this.panel
    const sid = this.activeSessionId
    if (!panel || !sid) {
      this.host.showError("No active Agent Manager session")
      return
    }
    if (!(await this.waitForPanelReady(panel))) return
    if (this.activeSessionId !== sid) return
    try {
      await panel.sessions.showMemory(sid)
    } catch (error) {
      this.host.showError(getErrorMessage(error) || "Failed to show memory")
    }
  }

  public async toggleMemory(): Promise<void> {
    const panel = this.panel
    const sid = this.activeSessionId
    if (!panel || !sid) {
      this.host.showError("No active Agent Manager session")
      return
    }
    if (!(await this.waitForPanelReady(panel))) return
    if (this.activeSessionId !== sid) return
    try {
      await panel.sessions.toggleMemory(sid)
    } catch (error) {
      this.host.showError(getErrorMessage(error) || "Failed to toggle memory")
    }
  }

  /** Expose worktree session→directory mappings for the auto-approve toggle. */
  public getSessionDirectories(): ReadonlyMap<string, string> {
    return this.panel?.sessions.getSessionDirectories() ?? new Map()
  }

  /**
   * Reveal a session Agent Manager owns: activate its project, open the panel,
   * and select its worktree and session tab. False means Agent Manager does not
   * own the session (or its worktree is gone) and the caller should fall back.
   */
  public revealSession(sessionId: string): Promise<boolean> {
    return revealManagedSession(sessionId, this.contexts, {
      directories: () => this.getSessionDirectories(),
      activate: (ctx) => this.activateProject(ctx),
      projects: () => this.pushProjects(),
      open: () => this.openPanel(),
      state: () => this.waitForStateReady("revealSession"),
      ready: () => this.waitForReady(),
      post: (message) => this.panel?.postMessage(message),
    })
  }

  public getWorktreeDirectories(): string[] {
    return (
      this.getStateManager()
        ?.getWorktrees()
        .map((wt) => wt.path) ?? []
    )
  }

  /**
   * Continue a sidebar session in a new worktree.
   * Captures git state, creates worktree, applies state, forks session.
   * Called from aks_copilot_provider when the sidebar sends "continueInWorktree".
   */
  public async continueFromSidebar(
    sessionId: string,
    progress: (status: string, detail?: string, error?: string) => void,
  ): Promise<void> {
    const root = this.getRoot()
    if (!root) {
      progress("error", undefined, "No workspace folder open")
      return
    }

    this.openPanel()
    await this.waitForStateReady("continueFromSidebar")
    await continueInWorktree(
      {
        root,
        binary: this.gitOps.path,
        getClient: () => this.connectionService.getClient(),
        createWorktreeOnDisk: (opts) => this.createWorktreeOnDisk(opts),
        runSetupScript: (p, b, id) => this.runSetupScriptForWorktree(p, b, id),
        cleanupWorktree: async (id) => {
          await this.onDeleteWorktree(id)
        },
        notifyError: (error, result, id) => {
          this.postToWebview({
            type: "agentManager.worktreeSetup",
            status: "error",
            message: error,
            branch: result.branch,
            worktreeId: id,
          })
        },
        getStateManager: () => this.getStateManager(),
        registerWorktreeSession: (sid, dir) => this.registerWorktreeSession(sid, dir),
        registerSession: (session) => this.panel?.sessions.registerSession(session),
        notifyReady: (sid, result, wid) => this.notifyWorktreeReady(sid, result, wid),
        capture: (event, props) => this.host.capture(event, props),
        log: (...args) => this.log(...args),
      },
      sessionId,
      progress,
    )
  }

  public async createFromSidebar(baseBranch?: string, branchName?: string): Promise<void> {
    this.openPanel()
    if (!this.panel || !(await this.waitForPanelReady(this.panel))) return
    await this.waitForStateReady("createFromSidebar")
    await this.onCreateWorktree(baseBranch, branchName)
  }

  public async openAdvancedWorktree(): Promise<void> {
    this.openPanel()
    if (!this.panel || !(await this.waitForPanelActive(this.panel)) || !(await this.waitForPanelReady(this.panel)))
      return
    await this.waitForStateReady("openAdvancedWorktree")
    queueMicrotask(() => this.postToWebview({ type: "action", action: "advancedWorktree" }))
  }

  /** Show the worktree-health diagnostics report for the active project. */
  public diagnose(): Promise<void> {
    return runDoctor(this.context, {
      reconcile: (ctx) => reconcileProject(ctx, (...args: unknown[]) => this.log(...args)),
      quarantined: () => [...this.prBridge.poller.paused(), ...this.statsPoller.paused()],
      out: this.outputChannel,
      log: (...args) => this.log(...args),
    })
  }

  public postMessage(message: unknown): void {
    this.panel?.postMessage(message)
  }

  public shutdown(): Promise<void> {
    if (!this.closing) this.closing = this.disposeAsync()
    return this.closing
  }

  public dispose(): void {
    void this.shutdown()
  }

  public refreshBrowserAutomation(): void {
    if (!this.host.browserAutomation()) void this.browserLifecycle.closeAll()
    if (!this.context) {
      return this.pushEmptyState()
    }
    this.pushState()
  }

  protected async disposeAsync(): Promise<void> {
    await this.stateReady?.catch((err) => this.log("dispose: stateReady rejected:", err))
    await this.contexts.dispose()
    await this.browserLifecycle.dispose()
    this.unsubTool?.()
    this.activity.dispose()
    this.unsubFont?.()
    this.unsubProjects?.()
    this.unsubDestination?.()
    await this.scripts.dispose()
    this.orchestration.dispose()
    this.visiblePresence.clear()
    this.diffs.stop()
    this.diffCatalog.dispose()
    this.naming.dispose()
    this.healthScheduler.dispose()
    this.statsPoller.stop()
    this.projectPollers.dispose()
    this.gitOps.dispose()
    this.prBridge.poller.stop()
    this.run.dispose()
    this.terminalManager.dispose()
    await this.terminalRouter.dispose()
    const panel = this.panel
    this.panel = undefined
    panel?.dispose()
    this.outputChannel.dispose()
    this.host.dispose()
  }
}
