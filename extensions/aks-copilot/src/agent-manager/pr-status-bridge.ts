/**
 * Bridges the PRStatusPoller with the AgentManagerProvider.
 *
 * Owns the poller instance, the cached PR messages, and all message/panel handling
 * so the provider only needs thin delegation calls.
 */
import type { Worktree } from "./WorktreeStateManager"
import type { AgentManagerOutMessage, PRMergeMethod, PRStatus } from "./types"
import type { Semaphore } from "./semaphore"
import { PRStatusPoller } from "./PRStatusPoller"
import { addCommentReaction, removeCommentReaction, replyComment, resolveComment, unresolveComment } from "./pr/PRActions"
import { ghErrorReason } from "./pr/am-pr-utils"
import { mutateComment } from "./pr/mutate-comment"
import { PRReviewActions } from "./pr/review-actions"
import { PRMergeActions } from "./pr/merge-actions"
import { PRSuggestionActions } from "./pr/suggestion-actions"
import type { PRReviewContext, PRReviewHost } from "./pr/review-context"
import type { PRBridgeHost, PanelLike } from "./pr-bridge/glue"
import { bridgePollerOpts, hasComment, reactionRequest } from "./pr-bridge/glue"
import { PRBridgeRuntime } from "./pr-bridge/runtime"

export class PRStatusBridge extends PRBridgeRuntime {
  private reviews: PRReviewActions
  private merges: PRMergeActions
  private suggestions: PRSuggestionActions
  private readonly actionHost: PRReviewHost
  private lastErrorNotified: "gh_missing" | "gh_auth" | "fetch_failed" | undefined

  constructor(host: PRBridgeHost) { super();
    this.host = host
    this.poller = new PRStatusPoller(bridgePollerOpts(this, host))
    const actions: PRReviewHost = {
      context: (message) => this.context(message),
      post: (message) => host.postToWebview(message),
      refresh: (context, settle) => {
        if (host.projectId?.() === context.projectId) this.poller.refresh(context.worktreeId, settle)
      },
      dirtyFiles: () => host.dirtyFiles?.() ?? [],
      conflicts: async (context, base, head) =>
        (await host.conflicts?.(context.directory, context.remote ?? "origin", base, head)) ?? [],
      getPRMergeMethod: host.getPRMergeMethod,
      savePRMergeMethod: host.savePRMergeMethod,
    }
    this.actionHost = actions
    this.reviews = new PRReviewActions(actions)
    this.merges = new PRMergeActions(actions)
    this.suggestions = new PRSuggestionActions(actions)
  }

  static create(opts: {
    getWorktrees: () => Worktree[]
    getWorkspaceRoot: () => string | undefined
    postToWebview: (msg: AgentManagerOutMessage) => void
    updateWorktreePR: (id: string, n?: number, u?: string, s?: string) => void
    hasPersistedPR: (id: string) => boolean
    openExternal: (url: string) => void
    log: (...args: unknown[]) => void
    semaphore?: Semaphore
    projectId?: () => string | undefined
    dirtyFiles?: () => string[]
    conflicts?: (cwd: string, remote: string, base: string, head: string) => Promise<string[]>
    getPRMergeMethod?: (repo: string) => PRMergeMethod | undefined
    savePRMergeMethod?: (repo: string, method: PRMergeMethod) => Promise<void>
    isUnhealthy?: (worktreeId: string) => boolean
  }): PRStatusBridge {
    return new PRStatusBridge(opts)
  }

  /** Wire visibility tracking to a panel — pauses polling when hidden. */
  attachPanel(panel: PanelLike): void {
    this.poller.setVisible(panel.visible)
    panel.onDidChangeVisibility((v) => {
      this.poller.setVisible(v)
    })
  }

  /** Replay cached PR statuses to a freshly-connected webview. */
  replay(): void {
    this.cache.forEach((msg) => this.host.postToWebview(msg))
    if (this.lastErrorNotified === "gh_auth" || this.lastErrorNotified === "gh_missing")
      this.error(this.lastErrorNotified)
  }

  snapshot(): Map<string, PRStatus> {
    const result = new Map<string, PRStatus>()
    for (const [id, msg] of this.cache) {
      if (msg.type === "agentManager.prStatus" && msg.pr) result.set(id, msg.pr)
    }
    return result
  }

  /** Handle an incoming webview message. Returns true if handled. */
  handleMessage(m: Record<string, unknown>): boolean {
    if (this.actions(m)) return true
    if (m.type === "agentManager.refreshPR") {
      if (typeof m.projectId === "string" && m.projectId !== this.host.projectId?.()) return true
      this.poller.refresh(m.worktreeId as string)
      return true
    }
    if (m.type === "agentManager.openPR") {
      const explicit = typeof m.url === "string" ? m.url : undefined
      if (explicit) {
        this.host.openExternal(explicit)
        return true
      }
      if (typeof m.projectId === "string" && m.projectId !== this.host.projectId?.()) return true
      const url = this.host.getWorktrees().find((w: Worktree) => w.id === m.worktreeId)?.prUrl
      if (url) this.host.openExternal(url)
      return true
    }
    if (m.type === "agentManager.commentReaction") return this.handleReaction(m)
    if (
      m.type === "agentManager.replyComment" ||
      m.type === "agentManager.mutateComment" ||
      m.type === "agentManager.resolveComment" ||
      m.type === "agentManager.unresolveComment"
    )
      return this.comment(m, `${m.type}Result`)
    return false
  }

  private actions(m: Record<string, unknown>): boolean {
    return this.reviews.handle(m) || this.merges.handle(m) || this.suggestions.handle(m)
  }

  /** Remove cached status for a deleted worktree. */
  remove(worktreeId: string): void {
    this.cache.delete(worktreeId)
    this.branches.delete(worktreeId)
  }

  reset(): void {
    this.poller.stop()
    this.suggestions.dispose()
    this.reviews = new PRReviewActions(this.actionHost)
    this.merges = new PRMergeActions(this.actionHost)
    this.suggestions = new PRSuggestionActions(this.actionHost)
    this.cache.clear()
    this.branches.clear()
    this.lastErrorNotified = undefined
  }

  notifyError(err: "gh_missing" | "gh_auth" | "fetch_failed"): void {
    if (this.lastErrorNotified === err) return
    this.lastErrorNotified = err
    this.error(err)
  }
}

