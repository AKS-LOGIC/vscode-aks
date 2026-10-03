/**
 * WorktreeManager - Manages git worktrees for agent sessions.
 *
 * Ported from aks-copilot/src/core/aks-copilot/agent-manager/WorktreeManager.ts.
 * Handles creation, discovery, and cleanup of worktrees stored in
 * {projectRoot}/.kilo/worktrees/
 */

import * as path from "path"
import * as fs from "fs"
import { createHash, randomUUID } from "crypto"
import simpleGit, { type SimpleGit } from "simple-git"
import { generateBranchName, sanitizeBranchName } from "./branch-name"
import { type GitOps, isKiloOwnedSshCommand, nonInteractiveEnv } from "./GitOps"
import { execWithShellEnv } from "./shell-env"
import { execGhRead } from "./gh"
import { markNoIndex } from "../util/spotlight"
import { BUDGET, isTimeout } from "./command-budget"
import { WorktreePool, type PoolStart } from "./worktree-pool"
import {
  parsePRUrl,
  localBranchName,
  parseForEachRefOutput,
  buildBranchList,
  parseWorktreeList,
  checkedOutBranchesFromWorktreeList,
  classifyPRError,
  validateGitRef,
  normalizePath,
  unregisteredWorktree,
  type PRInfo,
  type BranchListItem,
} from "./git-import"
import { pathKey } from "./project/paths"
import { MISSING_GIT } from "./git-errors"
import { Semaphore } from "./semaphore"
import type { WorktreeProbeReason, WorktreeProbe, WorktreeInfo, StartPointSource, StartPointResult, WorktreeProgressStep, CreateWorktreeResult, Metadata } from "./worktree-manager/types"
import { TEMP_PREFIX, RM_OPTS, NO_COMMITS_MESSAGE, directory, stripRemotePrefix, SESSION_ID_FILE, METADATA_FILE, GIT_METADATA_FILE } from "./worktree-manager/shared"
import { WorktreeGitBase } from "./worktree-manager/git"
import { WorktreeScanBase } from "./worktree-manager/scan"
import { WorktreeOpsBase } from "./worktree-manager/ops"
import { WorktreeCreationBase } from "./worktree-manager/creation"
export { TEMP_PREFIX, RM_OPTS, NO_COMMITS_MESSAGE, directory, stripRemotePrefix, SESSION_ID_FILE, METADATA_FILE, GIT_METADATA_FILE } from "./worktree-manager/shared"
export type { WorktreeProbeReason, WorktreeProbe, WorktreeInfo, StartPointSource, StartPointResult, WorktreeProgressStep, CreateWorktreeResult, Metadata } from "./worktree-manager/types"

import { KILO_DIR, LEGACY_DIR, migrateAgentManagerData, resolveGitDir } from "./constants"

export class WorktreeManager extends WorktreeCreationBase {

  constructor(root: string, log: (msg: string) => void, ops?: GitOps, binary?: string, poolSize: number | (() => number) = 1) { super();
    this.root = root
    this.dir = path.join(root, KILO_DIR, "worktrees")
    this.ops = ops
    this.binary = binary ?? ops?.path ?? "git"
    this.git = this.client(root)
    this.log = log
    this.pool = new WorktreePool({
      root,
      dir: this.dir,
      poolSize,
      log,
      client: (cwd) => this.client(cwd),
      lock: (fn) => this.withGitLock(fn),
      gitdir: (wtPath) => this.worktreeGitDir(wtPath),
      start: (base) => this.poolStart(base),
    })
  }

  // ---------------------------------------------------------------------------
  // Per-project git operation mutex
  // ---------------------------------------------------------------------------

  // Serializes git-writing operations per repository root so concurrent
  // callers (e.g. multi-version worktree creation) don't hit index.lock
  // conflicts. Operations on different repositories proceed in parallel.

  // Cache for fetched refs: avoids redundant git fetch calls when creating
  // multiple worktrees from the same base branch (e.g., multi-version mode).
  // Key: `${root}:${remote}:${branch}`, Value: timestamp when fetch was done

  // ---------------------------------------------------------------------------
  // Public API (acquires git lock)
  // ---------------------------------------------------------------------------

  async createWorktree(params: {
    prompt?: string
    existingBranch?: string
    baseBranch?: string
    baseRef?: string
    branchName?: string
    onProgress?: (step: WorktreeProgressStep, message: string, detail?: string) => void
  }): Promise<CreateWorktreeResult> {
    await this.ensureMigrated()
    return this.withGitLock(() => this.createWorktreeImpl(params))
  }

  /** Start the remote base refresh before creation reaches the git mutex. */
  async prefetchBase(branch?: string): Promise<void> {
    await this.ensureMigrated()
    const base = branch || (await this.defaultBranch())
    await this.withGitLock(() => this.refreshBase(base))
  }

  /**
   * Fire-and-forget warm-up of pooled worktrees. Idempotent, at most one warm
   * in flight, and never blocks callers. `poolSize` 0 disables the pool.
   */
  warmPool(base?: string): void {
    this.pool.warm(base)
  }

  /** Adopt leftover pooled slots at startup and discard broken ones. */
  async reconcilePool(): Promise<void> {
    await this.ensureMigrated()
    // With the pool disabled there is nothing to warm, so never create the
    // directory. Leftover pooled slots are still adopted and removed.
    if (!this.pool.enabled()) return this.pool.reconcile()
    // Exclude before creating anything: a repository that cannot be excluded
    // must not leave an untracked `.kilo/worktrees` directory behind.
    await this.ensureGitExclude()
    await this.ensureDir()
    return this.pool.reconcile()
  }

  /** Remove idle pooled slots when the feature is turned off. */
  async disposePool(): Promise<void> {
    return this.pool.dispose()
  }

  async renameBranch(worktreePath: string, current: string, requested: string): Promise<string> {
    await this.ensureMigrated()
    return this.withGitLock(() => this.renameBranchImpl(worktreePath, current, requested))
  }
}
