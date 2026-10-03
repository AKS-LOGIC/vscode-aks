import { remoteRef, type ManagedSession } from "../WorktreeStateManager"
import { parseDiffId, scopeToSourceId } from "../diff-scope"
import { shouldStopDiffPolling } from "../delete-worktree"
import { selectedDiffFiles } from "./files"
import { resolveLocalDiffTarget } from "../../diff/shared/target"
import type { PanelContext } from "../../diff/types"
import type { DiffSource } from "../../diff/sources/types"
import { WorktreeDiffReverter, type StatusResolver } from "../../diff/shared/reverter"
import type { ApplyConflict } from "../GitOps"
import { SourceController } from "../../diff/SourceController"
import type { WorktreeDiffControllerContext } from "../worktree-diff-controller"
import type { Target } from "./types"


export const LOCAL_DIFF_ID = "local" as const

export abstract class WorktreeDiffRuntime {

  protected  controller!: SourceController
  protected target: Target | undefined
  protected applying: string | undefined
  protected generation = 0
  /** Intended watch mode for the active context; isPolling lags the initial fetch. */
  protected poll = false
  protected owner: string | undefined
  /** Ephemeral per-context base override, keyed by context id. */
  protected baseOverrides = new Map<string, string>()
  protected constructor(protected readonly ctx: WorktreeDiffControllerContext) {}



  public shouldStopForWorktree(path: string, sessions: ManagedSession[]): boolean {
    // The parsed context id is a worktree id (or `local`), so the
    // orphaned-session check matches sessions of the deleted worktree.
    const current = this.controller.currentId
    const ctxId = current ? parseDiffId(current).ctx : undefined
    return shouldStopDiffPolling(path, sessions, this.target, ctxId)
  }

  public async apply(worktreeId: string, value?: unknown): Promise<void> {
    if (this.applying) {
      this.postApplyResult(worktreeId, "error", "Another apply operation is already in progress")
      return
    }

    const files = selectedDiffFiles(value)
    if (files && files.length === 0) {
      this.postApplyResult(worktreeId, "error", "Select at least one file to apply")
      return
    }

    const state = this.ctx.getState()
    const root = this.ctx.getRoot()
    if (!state || !root) {
      this.postApplyResult(worktreeId, "error", "Open a git repository to apply changes")
      return
    }

    const worktree = state.getWorktree(worktreeId)
    if (!worktree) {
      this.postApplyResult(worktreeId, "error", "Worktree not found")
      return
    }

    this.applying = worktreeId

    try {
      this.postApplyResult(worktreeId, "checking", "Checking for conflicts...")
      const patch = await this.ctx.git.buildWorktreePatch(worktree.path, remoteRef(worktree), files)

      if (!patch.trim()) {
        this.postApplyResult(worktreeId, "success", "No changes to apply")
        return
      }

      const check = await this.ctx.git.checkApplyPatch(root, patch)
      if (!check.ok) {
        this.postApplyResult(worktreeId, "conflict", check.message, check.conflicts)
        return
      }

      this.postApplyResult(worktreeId, "applying", "Applying changes to local branch...")
      const applied = await this.ctx.git.applyPatch(root, patch)
      if (!applied.ok) {
        const conflict = applied.conflicts.length > 0
        const status = conflict ? "conflict" : "error"
        this.postApplyResult(worktreeId, status, applied.message, applied.conflicts)
        return
      }

      this.postApplyResult(worktreeId, "success", "Applied worktree changes to local branch")
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error)
      this.ctx.log("Failed to apply worktree diff:", msg)
      this.postApplyResult(worktreeId, "error", msg)
    } finally {
      this.applying = undefined
    }
  }

  public async requestFile(id: string, file: string): Promise<void> {
    if (!file || this.controller.currentId !== id) return
    await this.controller.requestFile(file)
  }

  public async setVisible(visible: boolean): Promise<void> {
    await this.controller.setVisible(visible)
  }

  public stop(): void {
    this.generation++
    this.controller.stop()
    this.target = undefined
    this.poll = false
    this.owner = undefined
  }

  /** Branch picker data for a context's directory, using any active override. */
  public async branches(id: string) {
    await this.ready("stateReady rejected, continuing diff branches resolve:")
    const { ctx } = parseDiffId(id)
    const target = await this.resolve(ctx)
    if (!target) return undefined
    return await this.ctx.catalog.listWorkspaceBranches(this.baseOverrides.get(ctx), target.directory)
  }

  protected async resolve(ctxId: string): Promise<{ directory: string; baseBranch: string } | undefined> {
    if (ctxId === LOCAL_DIFF_ID) return await this.resolveLocal()
    const state = this.ctx.getState()
    if (!state) {
      this.ctx.log(`resolveDiffTarget: no state manager for context ${ctxId}`)
      return undefined
    }

    // The context is the worktree itself (the sidebar selection), not one of
    // its sessions — resolution survives session churn inside the worktree.
    const worktree = state.getWorktree(ctxId)
    if (!worktree) {
      this.ctx.log(`resolveDiffTarget: worktree ${ctxId} not found`)
      return undefined
    }
    const base = this.baseOverrides.get(ctxId) ?? remoteRef(worktree)
    return { directory: worktree.path, baseBranch: base }
  }

  protected async resolveLocal(): Promise<{ directory: string; baseBranch: string } | undefined> {
    const root = this.ctx.getRoot()
    if (!root) return undefined
    const override = this.baseOverrides.get(LOCAL_DIFF_ID)
    if (override) {
      return { directory: root, baseBranch: override }
    }
    return await resolveLocalDiffTarget(this.ctx.git, (...args) => this.ctx.log(...args), root)
  }

  protected async ready(msg: string): Promise<void> {
    await this.ctx.getStateReady()?.catch((err) => this.ctx.log(msg, err))
  }

  /**
   * Build the active source for a composite id by delegating to the catalog.
   * The composite id (`ctx#scope`, or `ctx#session:<sid>` for the session
   * scope) is preserved as the descriptor id so the webview keys diff data by
   * context+scope. Context resolution (dir/base) already happened in
   * activate() and is carried by the PanelContext.
   */
  protected source(id: string, panelCtx: PanelContext): DiffSource {
    const { ctx, scope, sessionId } = parseDiffId(id)
    const built = this.ctx.catalog.build(scopeToSourceId(scope, ctx, sessionId), panelCtx)
    return {
      ...built,
      descriptor: { ...built.descriptor, id },
    }
  }

  protected async revertFile(id: string, file: string): Promise<{ ok: boolean; message: string }> {
    await this.ready("stateReady rejected, continuing revert resolve:")
    const { ctx } = parseDiffId(id)
    const target = await this.resolve(ctx)
    if (!target) return { ok: false, message: "Could not resolve diff target" }

    try {
      const status: StatusResolver = async (current, item) => {
        const diff = await this.ctx.localDiffFile(current.directory, current.baseBranch, item)
        return diff?.status
      }
      const diff = new WorktreeDiffReverter(this.ctx.git, status, (...args) => this.ctx.log(...args))
      return await diff.revertFile(target, file)
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error)
      this.ctx.log("Failed to revert worktree file:", msg)
      return { ok: false, message: msg }
    }
  }

  protected postRevertResult(sessionId: string, file: string, result: { ok: boolean; message: string }): void {
    this.ctx.post({
      type: "agentManager.revertWorktreeFileResult",
      projectId: this.owner,
      sessionId,
      file,
      status: result.ok ? "success" : "error",
      message: result.message,
    })
  }

  protected postApplyResult(
    worktreeId: string,
    status: "checking" | "applying" | "success" | "conflict" | "error",
    message: string,
    conflicts?: ApplyConflict[],
  ): void {
    this.ctx.post({
      type: "agentManager.applyWorktreeDiffResult",
      projectId: this.owner,
      worktreeId,
      status,
      message,
      conflicts,
    })
  }}
