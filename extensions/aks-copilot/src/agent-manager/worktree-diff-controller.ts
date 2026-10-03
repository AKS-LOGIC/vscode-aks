import { SourceController } from "../diff/SourceController"
import { resolveLocalDiffTarget } from "../diff/shared/target"
import { WorktreeDiffReverter, type StatusResolver } from "../diff/shared/reverter"
import type { DiffFile, PanelContext } from "../diff/types"
import type { DiffSource } from "../diff/sources/types"
import type { DiffSourceCatalog } from "../diff/sources/catalog"
import type { ApplyConflict, GitOps } from "./GitOps"
import { shouldStopDiffPolling } from "./delete-worktree"
import { remoteRef, type ManagedSession, type WorktreeStateManager } from "./WorktreeStateManager"
import { parseDiffId, scopeToSourceId } from "./diff-scope"
import { readDocument } from "../documents/document-reader"
import type { AgentManagerOutMessage, WorktreeDiffEntry } from "./types"
import { selectedDiffFiles } from "./worktree-diff-controller/files"
import { WorktreeDiffRuntime, LOCAL_DIFF_ID } from "./worktree-diff-controller/runtime"
import type { Target, AgentManagerDiffFile } from "./worktree-diff-controller/types"
export type { Target, AgentManagerDiffFile } from "./worktree-diff-controller/types"
export { selectedDiffFiles } from "./worktree-diff-controller/files"


export interface WorktreeDiffControllerContext {
  getState: () => WorktreeStateManager | undefined
  getRoot: () => string | undefined
  getStateReady: () => Promise<void> | undefined
  /** Builds the underlying per-scope diff sources (workspace/staged/unstaged/session). */
  catalog: DiffSourceCatalog
  /** Shared git ops, injected into sources so they don't spawn their own channels. */
  git: GitOps
  /** In-process single-file diff (replaces client.worktree.diffFile). Used by revert. */
  localDiffFile: (dir: string, base: string, file: string) => Promise<WorktreeDiffEntry | null>
  post: (msg: AgentManagerOutMessage) => void
  log: (...args: unknown[]) => void
  projectId?: () => string | undefined
}

export class WorktreeDiffController extends WorktreeDiffRuntime {

  constructor(ctx: WorktreeDiffControllerContext) { super(ctx);
    this.controller = new SourceController(
      (id, ctx) => this.source(id, ctx),
      () => [],
      (msg) => this.ctx.post(msg as AgentManagerOutMessage),
      {
        available: (_, sessionId) => ({
          type: "agentManager.worktreeDiffLoading",
          projectId: this.owner,
          sessionId,
          loading: true,
          reset: true,
        }),
        loading: (source, loading) => ({
          type: "agentManager.worktreeDiffLoading",
          projectId: this.owner,
          sessionId: source.descriptor.id,
          loading,
        }),
        notice: (source, notice) => ({
          type: "agentManager.worktreeDiffNotice",
          projectId: this.owner,
          sessionId: source.descriptor.id,
          notice,
        }),
        diffs: (source, diffs) => ({
          type: "agentManager.worktreeDiff",
          projectId: this.owner,
          sessionId: source.descriptor.id,
          diffs: diffs as AgentManagerDiffFile[],
        }),
        diffFile: (source, file, diff) => ({
          type: "agentManager.worktreeDiffFile",
          projectId: this.owner,
          sessionId: source?.descriptor.id ?? "",
          file,
          diff: diff as AgentManagerDiffFile | null,
        }),
        revertFileResult: (source, file, result) => ({
          type: "agentManager.revertWorktreeFileResult",
          projectId: this.owner,
          sessionId: source?.descriptor.id ?? "",
          file,
          status: result.ok ? "success" : "error",
          message: result.message,
        }),
        unsupportedRevert: (source, file) => ({
          type: "agentManager.revertWorktreeFileResult",
          projectId: this.owner,
          sessionId: source?.descriptor.id ?? "",
          file,
          status: "error",
          message: "Revert is not supported for the current source",
        }),
      },
    )
    this.controller.setContext({ workspaceRoot: this.ctx.getRoot() })
  }

  public async revert(id: string, file: string): Promise<void> {
    if (!file) return
    if (this.controller.currentId !== id) {
      const result = await this.revertFile(id, file)
      this.postRevertResult(id, file, result)
      return
    }
    await this.controller.revertFile(file)
  }

  public async request(id: string): Promise<void> {
    if (this.controller.currentId !== id || this.owner !== this.ctx.projectId?.()) {
      await this.activate(id, false, true)
      return
    }
    this.target = undefined
    await this.controller.refresh()
  }

  /** Resolve the base-branch choices for a context and push them to the webview. */
  public async postBranches(id: string): Promise<void> {
    const result = await this.branches(id).catch((err) => {
      this.ctx.log("Failed to list diff branches:", err instanceof Error ? err.message : String(err))
      return undefined
    })
    if (!result) return
    this.ctx.post({
      type: "agentManager.diffBranches",
      sessionId: id,
      branches: result.branches,
      defaultBranch: result.defaultBranch,
      autoBase: result.autoBase,
      currentBase: result.currentBase,
      isAuto: result.isAuto,
      currentBranch: result.currentBranch,
    })
  }

  /**
   * Read one file from a worktree for the document inspector. Reuses this
   * controller's state/root context because a document read is a worktree file
   * read, resolved against the same directory the diff for that context uses.
   */
  public document(sessionId: string, file: string, contextKey?: string): null {
    void this.ready("stateReady rejected, continuing document resolve:").then(() => {
      const state = this.ctx.getState()
      const worktree = sessionId === LOCAL_DIFF_ID ? undefined : state?.getWorktree(sessionId)
      const session = worktree || sessionId === LOCAL_DIFF_ID ? undefined : state?.getSession(sessionId)
      const root =
        sessionId === LOCAL_DIFF_ID
          ? this.ctx.getRoot()
          : (worktree?.path ??
            (session?.worktreeId
              ? state?.getWorktree(session.worktreeId)?.path
              : session
                ? this.ctx.getRoot()
                : undefined))
      const result = root ? readDocument(root, file) : { error: "The document context is no longer available." }
      this.ctx.post({ type: "agentManager.document", sessionId, file, requestedFile: file, contextKey, ...result })
    })
    return null
  }

  public start(id: string): void {
    if (this.controller.isPolling && this.controller.currentId === id && this.owner === this.ctx.projectId?.()) return
    this.ctx.log(`Starting diff polling for ${id}`)
    void this.activate(id, true, true)
  }

  /**
   * Set or clear an ephemeral base override for a context (worktree or local),
   * then re-activate the current source so it refetches against the new base.
   * Passing undefined clears the override and falls back to the recorded parent.
   */
  public async setBase(id: string, branch: string | undefined): Promise<void> {
    const { ctx } = parseDiffId(id)
    if (branch) this.baseOverrides.set(ctx, branch)
    else this.baseOverrides.delete(ctx)
    // Nothing to rebuild when the context isn't active; the override is
    // picked up the next time start()/request() resolves it.
    if (this.controller.currentId !== id) return
    // Route through activate() so the base is re-resolved and pushed via
    // setContext() — SourceController.reactivate() alone would rebuild the
    // source against the stale context captured by the last activate(). The
    // recorded poll intent preserves watch mode even when the initial fetch
    // is still in flight (isPolling only turns true once it resolves).
    await this.activate(id, this.poll, true)
  }

  private async activate(id: string, poll: boolean, fetch: boolean): Promise<void> {
    const generation = ++this.generation
    this.target = undefined
    this.poll = poll
    const owner = this.ctx.projectId?.()
    this.owner = owner
    await this.ready("stateReady rejected, continuing diff activate:")
    if (this.generation !== generation || this.owner !== owner || this.ctx.projectId?.() !== owner) return
    const { ctx } = parseDiffId(id)
    const resolved = await this.resolve(ctx)
    if (this.generation !== generation || this.owner !== owner || this.ctx.projectId?.() !== owner) return
    this.target = resolved ? { sessionId: id, ...resolved } : undefined
    // Clear any stale source notice up front; sources only push a notice when
    // one is active, so a swap away from a noticing source must reset it.
    this.ctx.post({
      type: "agentManager.worktreeDiffNotice",
      projectId: this.owner,
      sessionId: id,
      notice: undefined,
    })
    this.controller.setContext({
      workspaceRoot: this.ctx.getRoot(),
      dir: resolved?.directory,
      // The resolved base already bakes in any ephemeral override (see
      // resolve()), so pass it as the explicit base and leave
      // baseBranchOverride unset to avoid double resolution.
      baseBranch: resolved?.baseBranch,
      // Agent Manager always knows its intended directory (LOCAL resolves to
      // the root). Never fall back to the workspace root for an unresolvable
      // worktree context — return an empty diff instead.
      strictDir: true,
      git: this.ctx.git,
      log: (...args) => this.ctx.log(...args),
    })
    await this.controller.activate(id, { poll, fetch })
  }
}
