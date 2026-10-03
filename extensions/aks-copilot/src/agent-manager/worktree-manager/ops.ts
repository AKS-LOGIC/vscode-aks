import * as path from "path"
import { TEMP_PREFIX, RM_OPTS, directory } from "./shared"
import * as fs from "fs"
import { parseWorktreeList, validateGitRef } from "../git-import"
import { pathKey } from "../project/paths"
import { generateBranchName } from "../branch-name"
import type { WorktreeProbe, WorktreeInfo } from "./types"
import { markNoIndex } from "../../util/spotlight"
import { Semaphore } from "../semaphore"
import { WorktreeScanBase } from "./scan"


export abstract class WorktreeOpsBase extends WorktreeScanBase {

  /**
   * Delay before a claimed slot is replaced. The replacement checkout competes for disk
   * and CPU with the first prompt of the new session (snapshot seed, backend warm-up),
   * so it waits until that startup work has normally finished.
   */
  rewarmDelay = 8_000
  /**
   * Gate for discovery fan-out only. Deliberately not the poller semaphore: startup discovery must
   * not queue behind PR polling, and polling must not stall behind a directory scan.
   */
  protected readonly scanGate = new Semaphore(4)



  /**
   * Run independent preflight checks in parallel. Validates the requested ref,
   * confirms commits exist for an explicit base, and resolves LFS and remote.
   */
  protected async preflight(
    params: { existingBranch?: string; branchName?: string; baseBranch?: string },
    requested: string | undefined,
  ): Promise<{ resolvedRemote: string | undefined }> {
    // Validate the literal ref first so --branch cannot expand checkout shorthand.
    const refFormat =
      requested === undefined
        ? Promise.resolve()
        : Promise.all([
            this.git.raw(["check-ref-format", `refs/heads/${requested}`]),
            this.git.raw(["check-ref-format", "--branch", requested]),
          ])
    // An explicit base branch skips defaultBranch(), so check repository state here.
    const commit = params.baseBranch ? this.ensureCommit() : Promise.resolve()
    const [, , usesLfs, resolvedRemote] = await Promise.all([
      refFormat,
      commit,
      this.repoUsesLfs(),
      this.resolveRemote(),
    ])
    if (usesLfs && !(await this.checkLfsAvailable())) {
      throw new Error(
        "This repository uses Git LFS, but git-lfs was not found. Please install Git LFS to use this repository.",
      )
    }
    return { resolvedRemote }
  }

  /** Claim a pooled slot for a new branch and schedule a replacement warm-up. */
  protected async tryClaimPool(
    branch: string,
    oid: string,
    auto: boolean,
    base?: string,
  ): Promise<{ path: string; branch: string } | undefined> {
    const slot = await this.pool.claim(branch, oid, auto)
    if (!slot) return undefined
    setTimeout(() => this.pool.warm(base), this.rewarmDelay)

    // Keep the folder name aligned with the branch, as the normal path does.
    const target = path.join(this.dir, directory(slot.branch))
    if (target === slot.path || fs.existsSync(target)) {
      this.log(`Reused pooled worktree: ${slot.path} (branch: ${slot.branch})`)
      return slot
    }
    const moved = await this.git
      .raw(["worktree", "move", slot.path, target])
      .then(() => true)
      .catch((error: unknown) => {
        this.log(`Pooled worktree move failed, keeping ${slot.path}: ${error}`)
        return false
      })
    const result = moved ? { path: target, branch: slot.branch } : slot
    this.log(`Reused pooled worktree: ${result.path} (branch: ${result.branch})`)
    return result
  }

  /** Whether the worktree has uncommitted changes or commits ahead of base.
   *  Used to defer automatic branch naming until the branch carries real work. */
  async hasWork(worktreePath: string, base: string): Promise<boolean> {
    if (!this.isManagedPath(worktreePath)) return false
    return this.withGitLock(async () => {
      const git = this.client(worktreePath)
      const status = await git.status()
      if (status.files.length > 0) return true
      return git
        .raw(["rev-list", "--count", `${base}..HEAD`])
        .then((count) => parseInt(count.trim(), 10) > 0)
        .catch((error) => {
          // An unresolvable base ref means no work to compare; other git
          // failures also fail safe to "no work", keeping the placeholder name.
          this.log(`hasWork rev-list failed: ${error}`)
          return false
        })
    })
  }

  protected async prepareWorktreePath(worktreePath: string, branch?: string): Promise<string> {
    if (!fs.existsSync(worktreePath)) return worktreePath
    if (!branch) throw new Error(`Worktree path already exists: ${worktreePath}`)
    const entries = parseWorktreeList(await this.git.raw(["worktree", "list", "--porcelain"]))
    // pathKey, not a lexical compare: git reports realpaths, and on a case-insensitive filesystem a
    // registration only differing in case would read as "this path is free" — then `worktree add`
    // fails on a directory this function was called to make usable.
    const registered = new Set(entries.map((entry) => pathKey(entry.path)))
    const canonical = pathKey(worktreePath)
    const entry = entries.find((entry) => pathKey(entry.path) === canonical)
    if (entry && (entry.branch !== branch || entry.detached || entry.bare)) {
      // A literal branch can match another ref's hashed directory name.
      const parent = await fs.promises.realpath(path.dirname(worktreePath))
      for (let suffix = 2; ; suffix++) {
        const candidate = `${worktreePath}-${suffix}`
        if (!fs.existsSync(candidate) && !registered.has(pathKey(path.join(parent, path.basename(candidate))))) {
          return candidate
        }
      }
    }
    this.log(`Worktree directory exists, cleaning up before re-creation: ${worktreePath}`)
    await this.removeWorktreeImpl(worktreePath)
    return worktreePath
  }

  protected async resolveBranch(params: {
    prompt?: string
    existingBranch?: string
    branchName?: string
  }): Promise<string> {
    if (params.existingBranch) {
      const exists = await this.branchExists(params.existingBranch)
      if (!exists) throw new Error(`Branch "${params.existingBranch}" does not exist`)
      return params.existingBranch
    }

    const existing = await this.git
      .raw(["for-each-ref", "--format=%(refname:lstrip=2)", "refs/heads"])
      .then((refs) => refs.trim().split(/\r?\n/).filter(Boolean))
      .catch(() => [] as string[])
    const branch = params.branchName ?? generateBranchName(params.prompt || "agent-task", existing)
    return this.availableBranch(branch, existing)
  }

  /**
   * Run `git worktree add` with post-checkout hook tolerance.
   *
   * Hooks like husky or lefthook run after `git worktree add` and can cause
   * a non-zero exit code even though the worktree was created successfully.
   * When a hook failure is detected, we verify the worktree was registered
   * via `git worktree list --porcelain` before treating it as a real error.
   */
  protected async runWorktreeAdd(args: string[], wtPath: string): Promise<void> {
    try {
      const workers = await this.git.getConfig("checkout.workers").catch((error: unknown) => {
        this.log(
          `Failed to inspect checkout worker configuration: ${error instanceof Error ? error.message : String(error)}`,
        )
        return undefined
      })
      await this.git.raw(workers?.value === null ? ["-c", "checkout.workers=4", ...args] : args)
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error)
      if (this.isHookError(msg) && (await this.worktreeRegistered(wtPath))) {
        this.log(`Ignoring post-checkout hook failure for ${wtPath}: ${msg}`)
        return
      }
      throw error
    }
  }

  /** Drop git metadata for worktrees whose directory is gone. */
  async pruneWorktrees(): Promise<void> {
    await this.withGitLock(async () => {
      await this.git.raw(["worktree", "prune"]).catch((err: unknown) => {
        this.log(`pruneWorktrees: prune failed: ${err}`)
      })
    })
  }

  /**
   * Directory names directly under `.kilo/worktrees/`, excluding in-flight deletions.
   *
   * Sorted: `readdir` order is filesystem-dependent (ext4 does not return alphabetical order the way
   * APFS/HFS+ tend to), and an orphan list that reorders itself between reconciles for no reason a
   * user can see is confusing in the UI and flaky in tests that assert on it.
   */
  async worktreeDirs(): Promise<string[]> {
    if (!fs.existsSync(this.dir)) return []
    const entries = await fs.promises.readdir(this.dir, { withFileTypes: true })
    return entries
      .filter((e) => e.isDirectory() && !e.name.startsWith(TEMP_PREFIX))
      .map((e) => e.name)
      .sort()
  }

  /**
   * Re-create a worktree directory that was deleted outside Agent Manager, reusing its branch.
   *
   * The branch still holds the work, so this is a recovery rather than a new worktree: same path,
   * same branch, no new branch created.
   */
  async restoreWorktree(worktreePath: string, branch: string): Promise<void> {
    if (!this.isManagedPath(worktreePath)) {
      throw new Error(`Refusing to restore a path outside the worktrees directory: ${worktreePath}`)
    }
    if (fs.existsSync(worktreePath)) throw new Error(`Path already exists: ${worktreePath}`)
    validateGitRef(branch, "branch")
    await this.ensureGitAvailable()
    await this.withGitLock(async () => {
      await this.ensureDir()
      // Prune first: a leftover registration for this path would fail the add. A failed prune is not
      // fatal, but it is the likely cause of any add failure that follows, so make it visible.
      await this.git
        .raw(["worktree", "prune"])
        .catch((err: unknown) => this.log(`restoreWorktree: prune failed: ${err}`))
      await this.git.raw(["worktree", "add", worktreePath, branch])
    })
    this.log(`Restored worktree ${worktreePath} from branch ${branch}`)
  }

  /**
   * Delete a directory under `.kilo/worktrees/` that git no longer tracks.
   *
   * Only ever called for a user-confirmed cleanup of an orphaned directory: there is no worktree
   * left to remove, so this stages the same rename-then-background-reap `detachWorktree` uses
   * instead of a blocking `fs.rm` — a large `.aks-copilot-dev`/`node_modules` tree cannot freeze the caller.
   * Guards are identical to the ones `removeWorktree` relies on for a real worktree: a managed-path
   * check, then a fail-closed `git worktree list` re-check immediately before the rename, because the
   * worktree pool creates and removes slot checkouts on a timer and a stale webview orphan list must
   * never be trusted over what git says right now.
   */
  async detachOrphanDirectory(target: string): Promise<{ done: Promise<void> }> {
    if (!this.isManagedPath(target)) {
      throw new Error(`Refusing to remove a path outside the worktrees directory: ${target}`)
    }
    const registered = await this.registeredPaths()
    if (!registered) {
      throw new Error(`Refusing to remove a worktree directory while git cannot list worktrees: ${target}`)
    }
    if (registered.has(pathKey(target))) {
      throw new Error(`Refusing to remove a live worktree: ${target}`)
    }
    const temp = await this.detach(target)
    if (!temp) throw new Error(`Refusing to remove ${target}: rename failed`)
    return { done: this.defer(target, this.reapOrphan(target, temp)) }
  }

  protected async removeWorktreeImpl(worktreePath: string, branch?: string): Promise<void> {
    if (!fs.existsSync(worktreePath)) {
      // Directory already gone — just prune stale metadata
      await this.git.raw(["worktree", "prune", "--expire", "now"]).catch(() => {})
      this.log(`Worktree directory already absent, pruned metadata: ${worktreePath}`)
      if (branch) await this.deleteBranch(branch)
      return
    }

    if (!this.isManagedPath(worktreePath)) {
      this.log(`Refusing to remove path outside worktrees directory: ${worktreePath}`)
      return
    }

    const temp = await this.detach(worktreePath)
    if (!temp) {
      this.log(`Rename failed, falling back to force remove: ${worktreePath}`)
      await this.git.raw(["worktree", "remove", "--force", worktreePath]).catch((error: unknown) => {
        this.log(`Git worktree removal failed for ${worktreePath}: ${error}`)
      })
      if (fs.existsSync(worktreePath)) await fs.promises.rm(worktreePath, RM_OPTS)
      await this.git.raw(["worktree", "prune", "--expire", "now"]).catch((error: unknown) => {
        this.log(`Failed to prune worktree metadata for ${worktreePath}: ${error}`)
      })
      if (branch) await this.deleteBranch(branch)
      return
    }

    await this.finishRemoval(worktreePath, temp, branch)
  }

  /**
   * Remove a worktree directory and its git bookkeeping.
   *
   * Uses a rename-prune-background-rm strategy for speed:
   * 1. Atomically rename the directory so git and pollers stop seeing it instantly
   * 2. Run `git worktree prune` to clean up .git/worktrees/ metadata
   * 3. Delete the renamed directory in the background (non-blocking)
   *
   * When `branch` is provided the local branch is also deleted after pruning.
   */
  async removeWorktree(worktreePath: string, branch?: string): Promise<void> {
    return this.withGitLock(() => this.removeWorktreeImpl(worktreePath, branch))
  }

  /**
   * Remove a worktree directory now and finish the git bookkeeping afterwards.
   *
   * The rename needs no repo git lock, so deletion stays instant while a pool refill or another
   * creation holds the lock (a `git worktree add` takes seconds in large repositories). The
   * returned `done` promise settles once the metadata prune and branch deletion ran under the
   * lock; it never rejects. Pending bookkeeping is awaited by `settle()` on dispose. Callers that
   * need the bookkeeping first use `removeWorktree`.
   */
  async detachWorktree(worktreePath: string, branch?: string): Promise<{ done: Promise<void> }> {
    if (!fs.existsSync(worktreePath) || !this.isManagedPath(worktreePath))
      return { done: this.defer(worktreePath, this.removeWorktree(worktreePath, branch)) }

    const temp = await this.detach(worktreePath)
    if (!temp) {
      await this.removeWorktree(worktreePath, branch)
      return { done: Promise.resolve() }
    }
    const done = this.withGitLock(() => this.finishRemoval(worktreePath, temp, branch))
    return { done: this.defer(worktreePath, done) }
  }

  async discoverWorktrees(): Promise<WorktreeInfo[]> {
    const probes = await this.scanWorktrees()
    return probes.flatMap((probe) => (probe.ok ? [probe.info] : []))
  }

  /**
   * Probe every directory under `.kilo/worktrees/`, keeping the reason a directory was skipped.
   *
   * Bounded on purpose: this used to fan out one `git rev-parse` per directory in a single
   * `Promise.all`, so a repository with dozens of leftover directories opened dozens of git
   * processes at startup — the same storm that makes every command look like it timed out.
   */
  async scanWorktrees(): Promise<WorktreeProbe[]> {
    await this.ensureMigrated()
    if (!fs.existsSync(this.dir)) return []
    await markNoIndex(this.dir, this.log)

    const names = await this.worktreeDirs()
    this.cleanupOrphanedTempDirs()
    const registered = await this.registeredPaths()
    return await Promise.all(
      names.map((name) => this.scanGate.run(() => this.worktreeInfo(path.join(this.dir, name), registered))),
    )
  }

  // ---------------------------------------------------------------------------
  // Git exclude management
  // ---------------------------------------------------------------------------

  async ensureGitExclude(): Promise<void> {
    const target = await this.excludeTarget()
    const items = [
      [".kilo/worktrees/", "aks-copilot agent worktrees"],
      [".kilo/agent-manager.json", "aks_copilot Agent Manager state"],
      [".kilo/setup-script", "aks-copilot worktree setup script"],
      [".kilo/setup-script.sh", "aks-copilot worktree setup script"],
      [".kilo/setup-script.ps1", "aks-copilot worktree setup script"],
      [".kilo/setup-script.cmd", "aks-copilot worktree setup script"],
      [".kilo/setup-script.bat", "aks-copilot worktree setup script"],
      [".aks-copilot/worktrees/", "aks-copilot legacy agent worktrees"],
      [".aks-copilot/agent-manager.json", "aks_copilot Agent Manager legacy state"],
      [".aks-copilot/setup-script", "aks-copilot legacy worktree setup script"],
      [".aks-copilot/setup-script.sh", "aks-copilot legacy worktree setup script"],
      [".aks-copilot/setup-script.ps1", "aks-copilot legacy worktree setup script"],
      [".aks-copilot/setup-script.cmd", "aks-copilot legacy worktree setup script"],
      [".aks-copilot/setup-script.bat", "aks-copilot legacy worktree setup script"],
    ] as const

    for (const [entry, comment] of items) {
      await this.addExcludeEntry(target.file, `${target.prefix}${entry}`, comment)
    }
  }

  /**
   * Resolve the repository exclude file and the repository-relative path to
   * this manager's root.
   *
   * Git answers both questions for a linked worktree and for a workspace that
   * is a subdirectory of a repository. `--show-prefix` is already relative and
   * uses forward slashes, so it avoids symlink mismatches such as macOS
   * `/var` versus `/protected/var`. The anchored ignore patterns then point at
   * the real `.kilo` directory instead of the repository root.
   *
   * `--git-path` is used without `--path-format=absolute`, because older Git
   * echoes unsupported rev-parse flags to stdout with exit code 0, which would
   * silently corrupt the path. Its result is relative to this command's cwd,
   * so it is resolved against this root.
   *
   * Failures propagate: callers decide whether to continue without excludes.
   * There is deliberately no silent fallback, because a guessed prefix would
   * write ignore patterns anchored to the wrong directory.
   */
  private async excludeTarget(): Promise<{ file: string; prefix: string }> {
    const exclude = (await this.git.raw(["rev-parse", "--git-path", "info/exclude"])).trim()
    if (!exclude || exclude.startsWith("--")) throw new Error("git rev-parse did not return an exclude path")
    const prefix = (await this.git.raw(["rev-parse", "--show-prefix"])).trim()
    return { file: path.resolve(this.root, exclude), prefix }
  }

  protected async addExcludeEntry(excludePath: string, entry: string, comment: string): Promise<void> {
    const infoDir = path.dirname(excludePath)
    if (!fs.existsSync(infoDir)) await fs.promises.mkdir(infoDir, { recursive: true })

    let content = ""
    if (fs.existsSync(excludePath)) {
      content = await fs.promises.readFile(excludePath, "utf-8")
      if (content.split(/\r?\n/).includes(entry)) return
    }

    const pad = content.endsWith("\n") || content === "" ? "" : "\n"
    await fs.promises.appendFile(excludePath, `${pad}\n# ${comment}\n${entry}\n`)
    this.log(`Added ${entry} to ${excludePath}`)
  }}
