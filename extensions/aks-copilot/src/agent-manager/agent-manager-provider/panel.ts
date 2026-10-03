import { handleSessionLifecycle } from "../session-lifecycle"
import { healthMetrics, initContextState, registerProjectSessions } from "../project/init"
import { pruneSubagents } from "../prune-subagents"
import { focusPanelPrompt, revealPanel } from "../focus-panel"
import { PLATFORM } from "../constants"
import type { PanelContext } from "../host"
import type { ProjectContext } from "../project/context"
import { ProjectHostsLayer } from "./project-hosts"

/** Panel lifecycle: opening, attaching, deserializing and state initialization. */
export abstract class PanelLayer extends ProjectHostsLayer {
  /**
   * Keep each project's cached sidebar session list in sync with backend
   * session lifecycle events, so sessions created outside this panel (another
   * window, the CLI, the API) appear without waiting for a full re-list.
   */
  protected onSessionLifecycle(event: unknown): void {
    handleSessionLifecycle(event, {
      busy: this.busySessions,
      removed: this.removedSessions,
      contexts: this.contexts,
      closeBrowser: (id) => this.browserLifecycle.close(id),
      post: (message) => this.postToWebview(message),
    })
  }

  protected onSessionStatus(event: unknown): void {
    const props = (event as { properties?: { sessionID?: string; status?: { type?: string } } }).properties
    const sid = props?.sessionID
    const type = props?.status?.type
    if (!sid || !type || this.removedSessions.has(sid)) return
    if (type === "idle") {
      this.busySessions.delete(sid)
      this.naming.idle(sid)
      return
    }
    this.busySessions.add(sid)
    this.naming.busy(sid)
  }

  public openPanel(preserveFocus?: boolean): void {
    if (this.panel) {
      this.log("Panel already open, revealing")
      const panel = this.panel
      revealPanel(panel, preserveFocus, () =>
        focusPanelPrompt(panel, this.waitForPanelReady(panel), this.waitForPanelActive(panel)),
      )
      return
    }
    this.log("Opening Agent Manager panel")
    this.host.capture("Agent Manager Opened", { source: PLATFORM })
    const panel = this.host.openPanel({
      onBeforeMessage: (msg) => this.onMessage(msg),
      worktreeDirectories: () => this.getWorktreeDirectories(),
      workspaceRoot: () => this.getRoot(),
      projectId: () => this.contexts.active()?.id,
    })
    this.attachPanel(panel)
    if (!preserveFocus) focusPanelPrompt(panel, this.waitForPanelReady(panel), this.waitForPanelActive(panel))
  }

  public onPanelVisibilityChange(cb: (visible: boolean) => void): void {
    this.onVisibilityChange = cb
  }

  protected async waitForPanel(panel: PanelContext, promise: Promise<void>): Promise<boolean> {
    const done = promise.then(() => true)
    let sub: { dispose(): void } | undefined
    const disposed = new Promise<false>((resolve) => {
      sub = panel.onDidDispose(() => {
        sub?.dispose()
        resolve(false)
      })
    })
    void done.finally(() => sub?.dispose())
    const ok = await Promise.race([done, disposed])
    return ok && this.panel === panel
  }

  protected waitForPanelReady(panel: PanelContext): Promise<boolean> {
    return this.waitForPanel(panel, panel.waitForReady())
  }

  protected waitForPanelActive(panel: PanelContext): Promise<boolean> {
    return this.waitForPanel(panel, panel.waitForActive())
  }

  /** Wait for the current panel's webview to be ready before posting to it. False if there is no panel or it closed while waiting. */
  public waitForReady(): Promise<boolean> {
    const panel = this.panel
    if (!panel) return Promise.resolve(false)
    return this.waitForPanelReady(panel)
  }

  /** Restore the Agent Manager panel from a previously serialized state.
   *  The caller (extension.ts / vscode-host.ts) wraps the raw panel before passing it. */
  public deserializePanel(ctx: PanelContext): void {
    if (this.panel) {
      this.log("Panel already exists during deserialization, disposing duplicate")
      ctx.dispose()
      return
    }
    this.log("Deserializing Agent Manager panel")
    this.attachPanel(ctx)
  }

  /** Message interceptor — exposed for the deserialization path in extension.ts. */
  public handleMessage(msg: Record<string, unknown>): Promise<Record<string, unknown> | null> {
    return this.onMessage(msg)
  }

  /** Wire up a panel context (shared by openPanel and deserializePanel). */
  protected attachPanel(ctx: PanelContext): void {
    if (this.panel) {
      this.log("Disposing previous panel before attaching new one")
      const panel = this.panel
      this.panel = undefined
      panel.dispose()
    }
    this.panel = ctx
    this.browserLifecycle.replay()

    for (const poller of [this.statsPoller, this.projectPollers]) poller.setVisible(ctx.visible)
    this.diffs.setVisible(ctx.visible).catch((err) => this.log("Failed to update diff visibility:", err))
    this.onVisibilityChange?.(ctx.visible)
    ctx.onDidChangeVisibility((visible) => {
      for (const poller of [this.statsPoller, this.projectPollers]) poller.setVisible(visible)
      this.diffs.setVisible(visible).catch((err) => this.log("Failed to update diff visibility:", err))
      this.visiblePresence.flush()
    })

    ctx.sessions.onFollowupAdopted((session, directory) => {
      this.adoptFollowupInWorktree(session, directory)
    })

    this.stateReady = this.initializeState()
    this.pushProjects()
    void this.sendRepoInfo()
    this.sendKeybindings()
    void ctx.waitForReady().then(() => this.browserLifecycle.replay())
    this.prBridge.attachPanel(ctx)
    ctx.onDidDispose(() => {
      // Only clear if this is still the active panel — a newer panel may
      // have already replaced us via attachPanel.
      if (this.panel === ctx) {
        this.log("Panel disposed")
        const ids = [...this.panelSessions]
        if (this.activeSessionId) ids.push(this.activeSessionId)
        this.panelSessions.clear()
        this.busySessions.clear()
        void ctx.sessions.abortSessions(ids).catch((err) => this.log("Failed to abort sessions on panel close:", err))
        this.statsPoller.stop()
        this.projectPollers.dispose()
        this.prBridge.poller.stop()
        this.diffs.stop()
        this.activeSessionId = undefined
        this.visiblePresence.clear()
        this.panel = undefined
        void this.terminalRouter.dispose()
        this.onVisibilityChange?.(false)
      }
      ctx.sessions.dispose()
    })
  }

  protected async initializeState(): Promise<void> {
    const ctx = this.contexts.active()
    if (!ctx) {
      this.pushEmptyState()
      return
    }
    const state = ctx.stateManager()
    const init = await initContextState(ctx, (...args) => this.log(...args))
    if (!init.ok) {
      this.postToWebview({ type: "error", message: "Agent Manager state could not be recovered." })
      this.pushState()
      return
    }
    // Counts only — no paths, no branch names.
    if (init.health) this.host.capture("Agent Manager Worktree Health", healthMetrics(init.health))
    // When the .aks-copilot → .kilo migration rewrote git worktree refs, nudge
    // VS Code's git extension to re-discover them and avoid stale Source Control.
    if (init.refsFixed > 0) {
      this.log(`Migration fixed ${init.refsFixed} git worktree ref(s), refreshing git`)
      this.host.refreshGit()
    }

    registerProjectSessions(ctx, this.panel?.sessions)
    await pruneSubagents(state, this.panel?.sessions, (message) => this.log(message))
    for (const s of state.getSessions()) this.panel?.sessions.trackSession(s.id)
    this.pushState()
    // Always list sessions, even when the state tracks none: the backend may
    // still hold sessions for this project, and without the listing the
    // sessionsLoaded message never reaches the webview, leaving the sidebar
    // on skeletons forever.
    this.panel?.sessions.refreshSessions()

    // Recover any pending permission/question prompts that were missed during
    // panel recreation or SSE reconnection. Must run after all worktree sessions
    // are registered with their directory overrides so the recovery queries the
    // correct CLI backend Instances.
    this.panel?.sessions.recoverPendingPrompts()
  }

  /** Initialize an expanded background project and push its state (no panel wiring). */
  protected initExpanded(ctx: ProjectContext): void {
    void initContextState(ctx, (...args) => this.log(...args))
      .then((result) => {
        if (!result.current) return
        registerProjectSessions(ctx, this.panel?.sessions)
        this.pushState(ctx)
        this.projectPollers.sync(this.contexts)
      })
      .catch((err) => this.log("Failed to initialize expanded project:", err))
  }
}
