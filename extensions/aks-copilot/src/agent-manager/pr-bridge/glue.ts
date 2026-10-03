import type { Worktree } from "../WorktreeStateManager"
import type { AgentManagerOutMessage, PRMergeMethod, PRStatus } from "../types"
import type { Disposable } from "../host"
import type { Semaphore } from "../semaphore"
import type { PRStatusBridge } from "../pr-status-bridge"
import { addCommentReaction, isPRReactionContent } from "../pr/PRActions"
import { mergePRStatus, retainPRStatus } from "../pr/am-pr-utils"

export interface PRBridgeHost {
  getWorktrees(): Worktree[]
  getWorkspaceRoot(): string | undefined
  postToWebview(msg: AgentManagerOutMessage): void
  updateWorktreePR(id: string, number?: number, url?: string, state?: string): void
  hasPersistedPR(id: string): boolean
  openExternal(url: string): void
  log(...args: unknown[]): void
  semaphore?: Semaphore
  projectId?: () => string | undefined
  dirtyFiles?: () => string[]
  conflicts?: (cwd: string, remote: string, base: string, head: string) => Promise<string[]>
  getPRMergeMethod?: (repo: string) => PRMergeMethod | undefined
  savePRMergeMethod?: (repo: string, method: PRMergeMethod) => Promise<void>
  /** Worktrees the health reconcile says cannot answer; skipped instead of polled. */
  isUnhealthy?: (worktreeId: string) => boolean
}

/** Minimal panel surface needed by the bridge (subset of PanelContext). */
export interface PanelLike {
  readonly visible: boolean
  onDidChangeVisibility(cb: (visible: boolean) => void): Disposable
}

interface ReactionRequest {
  id: string
  commentId: string
  content: Parameters<typeof addCommentReaction>[1]
  add: boolean
}

export function reactionRequest(m: Record<string, unknown>): ReactionRequest | undefined {
  if (typeof m.worktreeId !== "string") return
  if (typeof m.commentId !== "string") return
  if (!isPRReactionContent(m.reaction)) return
  if (typeof m.add !== "boolean") return
  return { id: m.worktreeId, commentId: m.commentId, content: m.reaction, add: m.add }
}

export function hasComment(pr: PRStatus, id: string): boolean {
  return (
    pr.comments?.comments.some((comment) => comment.id === id || comment.replies?.some((reply) => reply.id === id)) ||
    pr.conversation?.some((comment) => comment.id === id) ||
    false
  )
}

/** Build PRStatusPoller options that forward events through the bridge cache. */
export function bridgePollerOpts(bridge: PRStatusBridge, host: PRBridgeHost) {
  return {
    getWorktrees: () => host.getWorktrees(),
    getWorkspaceRoot: () => host.getWorkspaceRoot(),
    semaphore: host.semaphore,
    onStatus: (id: string, pr: PRStatus | null, err?: "gh_missing" | "gh_auth" | "fetch_failed") => {
      if (err) {
        reportError(bridge, host, id, err)
        return
      }
      accept(bridge, host, id, pr)
    },
    log: (...args: unknown[]) => host.log(...args),
    getPRMergeMethod: host.getPRMergeMethod,
    isUnhealthy: host.isUnhealthy,
  }
}

export function reportError(
  bridge: PRStatusBridge,
  host: PRBridgeHost,
  id: string,
  err: "gh_missing" | "gh_auth" | "fetch_failed",
): void {
  // Don't forward errors to the webview when we have prior PR data
  // (in-memory cache or persisted prNumber) — that would overwrite
  // the live badge with pr:null. Only forward when there's truly no
  // prior data (first poll failed, nothing persisted).
  if (!bridge["cache"].has(id) && !host.hasPersistedPR(id))
    host.postToWebview({
      type: "agentManager.prStatus",
      worktreeId: id,
      pr: null,
      error: err,
      ...(host.projectId?.() ? { projectId: host.projectId() } : {}),
    } as AgentManagerOutMessage)
  // Always forward auth/missing errors so the webview can show a toast,
  // regardless of whether prior data exists. Deduplicate per error type
  // so multiple failing worktrees don't produce multiple toasts.
  if (err === "gh_auth" || err === "gh_missing") bridge.notifyError(err)
}

export function accept(bridge: PRStatusBridge, host: PRBridgeHost, id: string, pr: PRStatus | null): void {
  const cached = bridge["cache"].get(id)
  const prev = cached?.type === "agentManager.prStatus" ? cached.pr : null
  const branch = host.getWorktrees().find((w: Worktree) => w.id === id)?.branch
  // `gh` answers "no pull request" for a rate limit, a network blip, or an
  // unresolvable fork ref exactly as it does for a branch that never had one. A
  // PR cannot leave a branch, so on the same branch the known PR is kept:
  // forwarding pr:null would unmount the panel and throw away the comment the
  // user is reading.
  if (prev && retainPRStatus(prev, bridge["branches"].get(id), branch, pr)) {
    host.log(`PR status: keeping PR #${prev.number} for ${id}, empty result on ${branch}`)
    return
  }
  const merged = pr && prev ? mergePRStatus(prev, pr) : pr
  const msg = {
    type: "agentManager.prStatus",
    worktreeId: id,
    pr: merged,
    ...(host.projectId?.() ? { projectId: host.projectId() } : {}),
  } as AgentManagerOutMessage
  bridge["cache"].set(id, msg)
  if (pr && branch !== undefined) bridge["branches"].set(id, branch)
  if (!pr) bridge["branches"].delete(id)
  bridge["lastErrorNotified"] = undefined
  host.postToWebview(msg)
  host.updateWorktreePR(id, pr?.number, pr?.url, pr?.state)
}
