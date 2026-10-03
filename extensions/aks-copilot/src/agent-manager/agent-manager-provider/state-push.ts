import type { Session } from "./base"
import { applyPresence, healthPayload, needsReconcile, staleForState } from "../worktree-health"
import type { WorktreePresenceResult } from "../GitStatsPoller"
import { isRestrictedRoot } from "../home-workspace"
import { readTerminalFont } from "../terminal-font"
import { getDiffMarkdownRender } from "../../review-settings"
import { pushProjectSessions } from "../project/init"
import type { ProjectContext } from "../project/context"
import type { Worktree } from "../WorktreeStateManager"
import { LifecycleActionsLayer } from "./lifecycle-actions"

/** State registration and payload pushing for the webview. */
export abstract class StatePushLayer extends LifecycleActionsLayer {
  protected registerWorktreeSession(sessionId: string, directory: string): void {
    const worktree = this.state?.findWorktreeByPath(directory)
    if (worktree) this.writeMetadata(sessionId, worktree)

    if (!this.panel) return
    this.panel.sessions.setSessionDirectory(sessionId, directory)
    this.panel.sessions.trackSession(sessionId)
    // Recover any permission/question prompts that arrived before the session
    // was tracked. The CLI backend may have emitted permission.asked between
    // session.create() returning and this registration completing.
    this.panel.sessions.recoverPendingPrompts()
  }

  protected writeMetadata(sessionId: string, worktree: Worktree): void {
    const manager = this.getWorktreeManager()
    if (!manager) return
    void manager
      .writeMetadata(worktree.path, sessionId, worktree.parentBranch, worktree.remote)
      .catch((err) => this.log(`Failed to write worktree metadata for ${worktree.id}:`, err))
  }

  /** Route a plan follow-up session to its worktree instead of LOCAL. */
  protected adoptFollowupInWorktree(session: Session, directory: string): void {
    const state = this.getStateManager()
    if (!state) return
    const worktree = state.findWorktreeByPath(directory)
    if (!worktree) return

    state.addSession(session.id, worktree.id)
    this.registerWorktreeSession(session.id, directory)
    this.pushState()
    this.postToWebview({
      type: "agentManager.sessionAdded",
      projectId: this.context?.id,
      sessionId: session.id,
      worktreeId: worktree.id,
    })
    this.log(`Adopted follow-up session ${session.id} into worktree ${worktree.id}`)
  }

  protected onWorktreePresence(result: WorktreePresenceResult): void {
    const state = this.state
    if (!state) return
    const sync = (id: string, branch: string) => state.updateWorktreeBranch(id, branch)
    const applied = applyPresence(result, this.staleWorktreeIds, state.getWorktrees(), sync)
    if (applied.degraded) return this.log("Skipping stale worktree update: degraded worktree probe")
    if (applied.staleChanged || applied.branchChanged) this.pushState()
    if (this.context && needsReconcile(applied, this.context.report)) this.healthScheduler.schedule(this.context)
  }

  /** Sync the poller's skip set with currently collapsed sections. */
  protected syncPollerSkips(): void {
    const state = this.state
    if (!state) return
    const skipped = new Set<string>()
    for (const sec of state.getSections()) {
      if (!sec.collapsed) continue
      for (const id of state.getWorktreesInSection(sec.id)) skipped.add(id)
    }
    const stats = this.statsPoller.syncSkips(skipped)
    if (!stats) return
    const msg = { type: "agentManager.worktreeStats" as const, projectId: this.contexts.active()?.id, stats }
    this.cachedWorktreeStats = msg
    this.postToWebview(msg)
  }

  protected pushState(ctx?: ProjectContext): void {
    const target = ctx ?? this.context
    const state = target?.peekState()
    if (!target || !state) {
      this.log(`pushState skipped: target=${target?.id ?? "none"}, state=${state ? "ok" : "missing"}`)
      return
    }
    const active = this.contexts.active()?.id === target.id
    const worktrees = state.getWorktrees()
    this.postToWebview({
      type: "agentManager.state",
      projectId: target.id,
      worktrees,
      sessions: state.getSessions(),
      sections: state.getSections(),
      staleWorktreeIds: active ? staleForState(this.staleWorktreeIds, worktrees) : [],
      ...healthPayload(target.report, worktrees),
      tabOrder: state.getTabOrder(),
      pinnedTabs: state.getPinnedTabs(),
      worktreeOrder: state.getWorktreeOrder(),
      sessionsCollapsed: state.getSessionsCollapsed(),
      sidebarCollapsed: state.getSidebarCollapsed(),
      reviewDiffStyle: state.getReviewDiffStyle(),
      reviewMarkdownRender: getDiffMarkdownRender(),
      terminalDestination: this.destination.value(),
      terminalFont: readTerminalFont(),
      browserAutomation: this.host.browserAutomation(),
      isGitRepo: true,
      restricted: isRestrictedRoot(target.root),
      defaultBaseBranch: state.getDefaultBaseBranch(),
      activeTarget: state.getActiveTarget(),
      ...(active ? this.runStateFor(target) : {}),
    })
    void this.activity.sync()
    void pushProjectSessions(target, this.panel?.sessions, (message) => this.postToWebview(message))
    if (!active) return

    // Sync skip set before enabling the poller so the first poll cycle
    // already excludes worktrees in collapsed sections.
    this.syncPollerSkips()
    this.statsPoller.setEnabled(worktrees.length > 0 || this.panel !== undefined)
    // Start PR polling during state hydration so persisted badges get live status.
    this.prBridge.poller.setEnabled(this.panel !== undefined)
  }

  /** Push empty state when the folder is not a git repo or has no folder open. */
  protected pushEmptyState(): void {
    void this.activity.sync()
    this.staleWorktreeIds.clear()
    this.postToWebview({
      type: "agentManager.state",
      worktrees: [],
      sessions: [],
      staleWorktreeIds: [],
      reviewDiffStyle: "unified",
      reviewMarkdownRender: getDiffMarkdownRender(),
      terminalDestination: this.destination.value(),
      terminalFont: readTerminalFont(),
      isGitRepo: false,
      restricted: isRestrictedRoot(this.contexts.active()?.root),
      runStatuses: [],
      runScriptConfigured: false,
      browserAutomation: this.host.browserAutomation(),
    })
  }
}
