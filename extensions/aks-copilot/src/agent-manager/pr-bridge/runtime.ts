import type { PRReviewContext } from "../pr/review-context"
import { addCommentReaction, removeCommentReaction, replyComment, resolveComment, unresolveComment } from "../pr/PRActions"
import { mutateComment } from "../pr/mutate-comment"
import { hasComment, reactionRequest } from "./glue"
import { ghErrorReason } from "../pr/am-pr-utils"
import type { PRBridgeHost } from "./glue"
import type { AgentManagerOutMessage } from "../types"
import { PRStatusPoller } from "../PRStatusPoller"


export abstract class PRBridgeRuntime {

  protected  host!: PRBridgeHost
  protected readonly cache = new Map<string, AgentManagerOutMessage>()
  /** Branch each cached PR was found on, so a branch switch still clears it. */
  protected readonly branches = new Map<string, string>()
   poller!: PRStatusPoller
  protected constructor() {}



  protected context(m: Record<string, unknown>): PRReviewContext {
    const projectId = this.host.projectId?.()
    if (m.projectId !== undefined && m.projectId !== projectId)
      throw new Error("Project changed. Reopen the PR review.")
    const wt = this.host.getWorktrees().find((item) => item.id === m.worktreeId)
    const cached = wt && this.cache.get(wt.id)
    if (!wt || this.branches.get(wt.id) !== wt.branch || cached?.type !== "agentManager.prStatus" || !cached.pr) {
      throw new Error("Pull request not found in this worktree.")
    }
    if (m.prNumber !== cached.pr.number || m.prUrl !== cached.pr.url)
      throw new Error("Pull request changed. Refresh and try again.")
    return { pr: cached.pr, directory: wt.path, worktreeId: wt.id, projectId, branch: wt.branch, remote: wt.remote }
  }

  protected action(m: Record<string, unknown>): Promise<void> | undefined {
    const id = m.worktreeId as string
    const threadId = m.threadId as string
    const wt = this.host.getWorktrees().find((w) => w.id === id)
    if (m.type === "agentManager.resolveComment" || m.type === "agentManager.unresolveComment") {
      // Only legacy resolve actions may fall back to the workspace directory.
      const cwd = wt?.path ?? this.host.getWorkspaceRoot()
      if (!cwd) {
        this.host.log("resolveComment: no cwd for worktree", id)
        return
      }
      const action = m.type === "agentManager.resolveComment" ? resolveComment : unresolveComment
      return action(threadId, cwd)
    }
    if (m.type === "agentManager.replyComment" && (typeof m.body !== "string" || !m.body.trim()))
      throw new Error("Reply cannot be blank.")
    const cached = this.cache.get(id)
    const pr = cached?.type === "agentManager.prStatus" ? cached.pr : undefined
    if (!wt || this.branches.get(id) !== wt.branch || !pr) {
      throw new Error(
        m.type === "agentManager.replyComment"
          ? "Review thread not found in this worktree."
          : "Pull request not found in this worktree.",
      )
    }
    if (m.type === "agentManager.mutateComment") return mutateComment(m, pr, wt.path)
    if (!pr.comments?.comments.some((comment) => comment.threadId === threadId))
      throw new Error("Review thread not found in this worktree.")
    return replyComment(threadId, m.body as string, wt.path)
  }

  protected error(err: "gh_missing" | "gh_auth" | "fetch_failed"): void {
    const project = this.host.projectId?.()
    this.host.postToWebview({
      type: "agentManager.prError",
      error: err,
      ...(project ? { projectId: project } : undefined),
    })
  }

  protected handleReaction(m: Record<string, unknown>): boolean {
    if (typeof m.projectId === "string" && m.projectId !== this.host.projectId?.()) return true
    const request = reactionRequest(m)
    if (!request) return true
    const { id, commentId, content, add } = request
    const projectId = typeof m.projectId === "string" ? m.projectId : this.host.projectId?.()
    const result = (success: boolean, error?: string) => {
      this.host.postToWebview({
        type: "agentManager.commentReactionResult",
        ...(projectId ? { projectId } : {}),
        worktreeId: id,
        commentId,
        reaction: content,
        add,
        success,
        ...(error ? { error } : {}),
      })
    }
    const wt = this.host.getWorktrees().find((item) => item.id === id)
    const cached = this.cache.get(id)
    const pr = cached?.type === "agentManager.prStatus" ? cached.pr : undefined
    if (!wt || this.branches.get(id) !== wt.branch || !pr || !hasComment(pr, commentId)) {
      result(false, "PR comment not found. Refresh and try again.")
      return true
    }
    const action = add ? addCommentReaction : removeCommentReaction
    action(commentId, content, wt.path).then(
      () => {
        result(true)
        if (this.host.projectId?.() === projectId) this.poller.refresh(id)
      },
      (err: unknown) => {
        const message = err instanceof Error ? err.message : String(err)
        this.host.log(`commentReaction failed: ${message}`)
        result(false, ghErrorReason(message))
      },
    )
    return true
  }

  protected comment(
    m: Record<string, unknown>,
    type:
      | "agentManager.replyCommentResult"
      | "agentManager.mutateCommentResult"
      | "agentManager.resolveCommentResult"
      | "agentManager.unresolveCommentResult",
  ): boolean {
    const explicit =
      m.type === "agentManager.mutateComment" ? m.projectId !== undefined : typeof m.projectId === "string"
    const id = m.worktreeId as string
    const current = this.host.projectId?.()
    const requested = typeof m.projectId === "string" ? m.projectId : undefined
    const projectId = explicit ? requested : current
    const result = (success: boolean, error?: string) => {
      const route = {
        ...(projectId ? { projectId } : {}),
        worktreeId: id,
        success,
        ...(error ? { error } : {}),
      }
      const requestId = m.requestId as string
      const threadId = m.threadId as string
      this.host.postToWebview(
        type === "agentManager.mutateCommentResult"
          ? { ...route, type, requestId }
          : type === "agentManager.replyCommentResult"
            ? { ...route, type, requestId, threadId }
            : { ...route, type, threadId },
      )
    }
    if (explicit && requested !== current) {
      result(false, "Project changed. Reopen the PR review.")
      return true
    }
    const fail = (err: unknown) => {
      const message = err instanceof Error ? err.message : String(err)
      this.host.log(`${type} failed: ${message}`)
      result(false, ghErrorReason(message))
    }
    try {
      const task = this.action(m)
      if (!task) result(false)
      task?.then(() => {
        result(true)
        if (this.host.projectId?.() === projectId) this.poller.refresh(id)
      }, fail)
    } catch (err) {
      fail(err)
    }
    return true
  }}
