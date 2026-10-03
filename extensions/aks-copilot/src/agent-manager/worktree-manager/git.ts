import { resolveGitDir } from "../constants"
import * as fs from "fs"
import * as path from "path"
import { execWithShellEnv } from "../shell-env"
import { BUDGET } from "../command-budget"
import { parseForEachRefOutput, buildBranchList, checkedOutBranchesFromWorktreeList, validateGitRef, type BranchListItem } from "../git-import"
import { type GitOps, isKiloOwnedSshCommand, nonInteractiveEnv } from "../GitOps"
import { NO_COMMITS_MESSAGE, directory, fetchCache, FETCH_CACHE_TTL, LFS_PROBE_TTL } from "./shared"
import { WorktreeManagerBase } from "./base"
import { MISSING_GIT } from "../git-errors"


export abstract class WorktreeGitBase extends WorktreeManagerBase {

  protected  ops!: GitOps | undefined
  protected lfsAvailable: boolean | undefined
  /** When the last negative git-lfs probe ran, so a later install is picked up. */
  protected lfsProbed = 0 // 1 minute
  protected gitAvailable = false



  /**
   * Resolve the primary remote name for this repo.
   * Uses `GitOps.resolveRemote` when available, otherwise checks for "origin".
   * Returns `undefined` when no remote exists (local-only repo).
   */
  async resolveRemote(): Promise<string | undefined> {
    if (this.ops) {
      const name = await this.ops.resolveRemote(this.root).catch(() => "origin")
      const remotes = await this.git.getRemotes().catch(() => [])
      return remotes.some((r: { name: string }) => r.name === name) ? name : undefined
    }
    const remotes = await this.git.getRemotes().catch(() => [])
    return remotes.some((r) => r.name === "origin") ? "origin" : undefined
  }

  async refExistsLocally(ref: string): Promise<boolean> {
    try {
      await this.git.raw(["rev-parse", "--verify", `${ref}^{commit}`])
      return true
    } catch {
      // ref does not exist
      return false
    }
  }

  async derivedFallbackBranches(): Promise<string[]> {
    const defaults = []
    try {
      defaults.push(await this.defaultBranch())
    } catch (e) {
      this.log(`derivedFallbackBranches: failed to determine default branch: ${e}`)
    }
    return defaults
  }

  async repoUsesLfs(): Promise<boolean> {
    // Check .git/lfs/ directory
    const gitDir = await resolveGitDir(this.root)
    if (fs.existsSync(path.join(gitDir, "lfs"))) return true

    // Check .gitattributes
    try {
      const attributes = await fs.promises.readFile(path.join(this.root, ".gitattributes"), "utf-8")
      if (attributes.includes("filter=lfs")) return true
    } catch (e) {
      this.log(`repoUsesLfs: failed to read .gitattributes: ${e}`)
    }

    // Check .git/info/attributes
    try {
      const infoAttributes = await fs.promises.readFile(path.join(gitDir, "info", "attributes"), "utf-8")
      if (infoAttributes.includes("filter=lfs")) return true
    } catch (e) {
      this.log(`repoUsesLfs: failed to read info/attributes: ${e}`)
    }

    return false
  }

  async checkLfsAvailable(): Promise<boolean> {
    if (this.lfsAvailable) return true
    // A negative verdict expires: installing git-lfs mid-session used to require a window reload.
    if (this.lfsAvailable === false && Date.now() - this.lfsProbed < LFS_PROBE_TTL) return false
    try {
      await execWithShellEnv(this.binary, ["lfs", "version"], { cwd: this.root, timeout: BUDGET.probe })
      this.lfsAvailable = true
      return true
    } catch {
      this.lfsAvailable = false
      this.lfsProbed = Date.now()
      // git-lfs not installed
      return false
    }
  }

  async currentBranch(): Promise<string> {
    if (this.ops) {
      const branch = await this.ops.currentBranch(this.root)
      if (!branch) throw new Error("Failed to determine current branch")
      return branch
    }
    return (await this.git.revparse(["--abbrev-ref", "HEAD"])).trim()
  }

  async branchExists(name: string): Promise<boolean> {
    try {
      const branches = await this.git.branch()
      return branches.all.includes(name) || branches.all.includes(`remotes/origin/${name}`)
    } catch (e) {
      this.log(`branchExists: failed to list branches: ${e}`)
      return false
    }
  }

  /**
   * Resolve the base branch and remote for diffs and comparisons.
   * Returns a bare branch name + remote name so callers can construct
   * `${remote}/${branch}` at diff time (mirroring what a PR would show).
   */
  async resolveBaseBranch(): Promise<{ branch: string; remote?: string }> {
    const branch = await this.defaultBranch()
    const remote = await this.resolveRemote()
    if (remote && (await this.refExistsLocally(`${remote}/${branch}`))) {
      return { branch, remote }
    }
    return { branch }
  }

  async defaultBranch(): Promise<string> {
    const remote = await this.resolveRemote()

    // 1. Prefer the shared resolver, which verifies the remote's current HEAD.
    if (this.ops && remote) {
      const ref = await this.ops.resolveDefaultBranch(this.root).catch((e) => {
        this.log(`defaultBranch: shared resolver failed: ${e}`)
        return undefined
      })
      if (ref?.startsWith(`${remote}/`)) return ref.slice(remote.length + 1)
    }

    // 2. Try local symbolic-ref against the resolved remote (not hardcoded "origin")
    if (remote) {
      try {
        const head = await this.git.raw(["symbolic-ref", `refs/remotes/${remote}/HEAD`])
        const prefix = `refs/remotes/${remote}/`
        const trimmed = head.trim()
        if (trimmed.startsWith(prefix)) return trimmed.slice(prefix.length)
      } catch (e) {
        this.log(`defaultBranch: symbolic-ref for ${remote} failed: ${e}`)
      }
    }

    // 3. Try current branch (if not detached)
    try {
      const current = await this.currentBranch()
      if (current && current !== "HEAD") return current
    } catch (e) {
      this.log(`defaultBranch: currentBranch failed: ${e}`)
    }

    // 4. Try first local branch
    try {
      const branches = await this.git.branchLocal()
      if (branches.all.length > 0) return branches.all[0]
    } catch (e) {
      this.log(`defaultBranch: branchLocal failed: ${e}`)
    }

    // Check if this is an empty repo with no commits (unborn branch).
    await this.ensureCommit()

    throw new Error("Could not determine default branch")
  }

  // ---------------------------------------------------------------------------
  // Import
  // ---------------------------------------------------------------------------

  async listBranches(): Promise<{ branches: BranchListItem[]; defaultBranch: string }> {
    const defBranch = await this.defaultBranch()
    const raw = await this.git.raw([
      "for-each-ref",
      "--sort=-committerdate",
      "--format=%(refname)\t%(committerdate:iso-strict)",
      "refs/heads/",
      "refs/remotes/origin/",
    ])
    const { locals, remotes, dates } = parseForEachRefOutput(raw)
    return { branches: buildBranchList(locals, remotes, dates, defBranch), defaultBranch: defBranch }
  }

  async checkedOutBranches(): Promise<Set<string>> {
    try {
      const raw = await this.git.raw(["worktree", "list", "--porcelain"])
      return checkedOutBranchesFromWorktreeList(raw)
    } catch (error) {
      this.log(`Failed to list worktree branches: ${error}`)
      const result = new Set<string>()
      try {
        result.add(await this.currentBranch())
      } catch (inner) {
        this.log(`Failed to get current branch: ${inner}`)
      }
      return result
    }
  }

  protected async refreshBase(branch: string, requested?: string): Promise<void> {
    const remote = requested ?? (await this.resolveRemote())
    if (!remote) return
    validateGitRef(remote, "remote")
    validateGitRef(branch, "branch")
    const key = `${this.root}:${remote}:${branch}`
    const cached = fetchCache.get(key)
    if (cached && Date.now() - cached < FETCH_CACHE_TTL) return

    // Only opt into simple-git's allowUnsafeSshCommand when the SSH command
    // is the fixed value aks_copilot injects — never for an inherited one, which
    // could be attacker-controlled.
    const env = nonInteractiveEnv()
    await this.client(this.root, isKiloOwnedSshCommand(env))
      .env(env)
      .raw(["fetch", "--quiet", "--no-tags", remote, `+refs/heads/${branch}:refs/remotes/${remote}/${branch}`])
    fetchCache.set(key, Date.now())
  }

  protected async ensureCommit(): Promise<void> {
    // Fast path: HEAD resolves to a commit in the common case.
    const head = await this.git.raw(["rev-parse", "--verify", "--quiet", "HEAD^{commit}"]).catch(() => "")
    if (head.trim()) return

    // HEAD can be unborn while other refs still hold commits (orphan checkout),
    // so only treat the repository as empty when no ref has a commit.
    const any = await this.git.raw(["rev-list", "-n", "1", "--all"]).catch(() => "")
    if (!any.trim()) throw new Error(NO_COMMITS_MESSAGE)
  }

  protected async ensureGitAvailable(): Promise<void> {
    if (this.gitAvailable) return
    try {
      // Bounded: an unbounded probe turns a wedged git into a hang with no error to report.
      await execWithShellEnv(this.binary, ["--version"], { timeout: BUDGET.probe })
      this.gitAvailable = true
      this.probeFailed = false
    } catch (error) {
      this.gitAvailable = false
      if (error instanceof Error && "code" in error && (error as NodeJS.ErrnoException).code === "ENOENT") {
        // The probe runs without a cwd, so ENOENT here can only mean the binary is missing.
        this.probeFailed = true
        throw new Error(MISSING_GIT)
      }
      throw error
    }
  }

  protected availableBranch(base: string, existing: string[]): string {
    const branches = new Set(existing)
    const available = (branch: string) => {
      const dir = path.join(this.dir, directory(branch))
      return !branches.has(branch) && !fs.existsSync(dir)
    }
    if (available(base)) return base
    for (let suffix = 2; ; suffix++) {
      const branch = `${base}-${suffix}`
      if (available(branch)) return branch
    }
  }}
