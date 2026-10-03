import { KILO_DIR, LEGACY_DIR, migrateAgentManagerData } from "../constants"
import simpleGit, { type SimpleGit } from "simple-git"
import * as fs from "fs"
import { markNoIndex } from "../../util/spotlight"
import * as path from "path"
import { parseWorktreeList, normalizePath } from "../git-import"
import { execWithShellEnv } from "../shell-env"
import { execGhRead } from "../gh"
import { pathKey } from "../project/paths"
import { TEMP_PREFIX, RM_OPTS, SESSION_ID_FILE, METADATA_FILE, GIT_METADATA_FILE, locks, fetchCache, FETCH_CACHE_TTL, LFS_PROBE_TTL } from "./shared"
import type { Metadata } from "./types"
import { randomUUID } from "crypto"
import { WorktreePool } from "../worktree-pool"


export abstract class WorktreeManagerBase {

  protected migrated = false
  protected  root!: string
  protected  log!: (msg: string) => void
  protected  dir!: string
  protected probeFailed = false
  protected  binary!: string
  protected  git!: SimpleGit
  /** Deferred git bookkeeping from `detachWorktree`, flushed by `settle()`. */
  protected readonly pending = new Set<Promise<void>>()
  protected  pool!: WorktreePool
  protected constructor() {}



  /** Run once before first read/write to migrate Agent Manager data from .aks-copilot → .kilo. */
  protected async ensureMigrated(): Promise<void> {
    if (this.migrated) return
    this.migrated = true
    await migrateAgentManagerData(this.root, this.log)
  }

  /** Repository root this manager operates on. */
  get repo(): string {
    return this.root
  }

  /** Absolute `.kilo/worktrees` directory this manager owns. */
  get worktreesDir(): string {
    return this.dir
  }

  /**
   * True only when a `git --version` probe failed to spawn. Callers use this to decide whether a
   * downstream `ENOENT` really means "git is missing" instead of "that directory is gone".
   */
  get gitProbeFailed(): boolean {
    return this.probeFailed
  }

  protected withGitLock<T>(fn: () => Promise<T>): Promise<T> {
    const key = this.root
    const prev = locks.get(key) ?? Promise.resolve()
    const result = prev.then(fn)
    const barrier = result.then(
      () => {},
      () => {},
    )
    locks.set(key, barrier)
    return result
  }

  protected client(cwd: string, ssh = false): SimpleGit {
    return simpleGit(cwd, {
      binary: this.binary,
      unsafe: {
        allowUnsafeCustomBinary: this.binary !== "git",
        allowUnsafeSshCommand: ssh,
      },
    })
  }

  // ---------------------------------------------------------------------------
  // Helpers
  // ---------------------------------------------------------------------------

  protected async ensureDir(): Promise<void> {
    if (!fs.existsSync(this.dir)) {
      await fs.promises.mkdir(this.dir, { recursive: true })
    }
    await markNoIndex(this.dir, this.log)
  }

  /**
   * Returns true when target is strictly inside the managed worktrees directory.
   * Prevents sibling-prefix confusion such as "/worktrees-evil".
   */
  protected isManagedPath(target: string): boolean {
    const root = path.resolve(this.dir)
    const child = path.resolve(target)
    const rel = normalizePath(path.relative(root, child))
    if (!rel || rel === ".") return false
    if (rel.startsWith("../")) return false
    if (path.isAbsolute(rel)) return false
    return true
  }

  protected async exec(cmd: string, args: string[], timeout = 120000): Promise<string> {
    const { stdout } = await execWithShellEnv(cmd, args, { cwd: this.root, timeout })
    return stdout
  }

  protected async gh(args: string[], timeout = 120000): Promise<string> {
    const { stdout } = await execGhRead(args, { cwd: this.root, timeout })
    return stdout
  }

  protected async gitExec(args: string[]): Promise<void> {
    await this.exec(this.binary, args)
  }

  protected async gitTry(args: string[]): Promise<boolean> {
    try {
      await this.gitExec(args)
      return true
    } catch {
      // Command failed — caller handles false return
      return false
    }
  }

  protected async deleteBranch(branch: string): Promise<void> {
    try {
      await this.git.raw(["branch", "-D", branch])
      this.log(`Deleted branch: ${branch}`)
    } catch {
      this.log(`Failed to delete branch (may still be referenced): ${branch}`)
    }
  }

  /** Track deferred bookkeeping so `settle()` can flush it. Never rejects. */
  protected defer(worktreePath: string, task: Promise<void>): Promise<void> {
    const tracked = task
      .catch((err: unknown) => this.log(`Deferred worktree bookkeeping failed for ${worktreePath}: ${err}`))
      .finally(() => this.pending.delete(tracked))
    this.pending.add(tracked)
    return tracked
  }

  /** Wait for deferred git bookkeeping from `detachWorktree` so a dispose does not orphan branches. */
  async settle(): Promise<void> {
    await Promise.all([...this.pending])
  }

  /**
   * Detect post-checkout hook failures in git error output.
   * Hooks like husky or lefthook run after `git worktree add` and can fail
   * with a non-zero exit code even though the worktree was created.
   */
  protected isHookError(msg: string): boolean {
    const lower = msg.toLowerCase()
    return (
      (lower.includes("hook") || lower.includes("husky") || lower.includes("lefthook")) &&
      (lower.includes("post-checkout") || lower.includes("post_checkout"))
    )
  }

  /**
   * Verify that git actually registered a worktree at the given path by
   * checking `git worktree list --porcelain`. Used to confirm that a
   * worktree was created despite a non-zero exit code (e.g., hook failure).
   */
  protected async worktreeRegistered(wtPath: string): Promise<boolean> {
    const registered = await this.registeredPaths()
    return registered?.has(pathKey(wtPath)) ?? false
  }

  /**
   * Normalized paths git currently tracks as worktrees, or undefined when the listing failed.
   *
   * One call answers "is this directory still a worktree?" for every directory at once, which is
   * what keeps discovery from spawning a `rev-parse` per directory.
   */
  async registeredPaths(): Promise<Set<string> | undefined> {
    try {
      const raw = await this.git.raw(["worktree", "list", "--porcelain"])
      return new Set(parseWorktreeList(raw).map((entry) => pathKey(entry.path)))
    } catch (err) {
      this.log(`registeredPaths: worktree list failed: ${err}`)
      return undefined
    }
  }

  protected async worktreeGitDir(worktreePath: string): Promise<string | undefined> {
    const gitPath = path.join(worktreePath, ".git")
    let stat: fs.Stats
    try {
      stat = await fs.promises.stat(gitPath)
    } catch {
      return undefined
    }
    if (stat.isDirectory()) return gitPath
    if (!stat.isFile()) return undefined

    const content = await fs.promises.readFile(gitPath, "utf-8")
    const match = content.match(/^gitdir:\s*(.+)$/m)
    if (!match) return undefined
    return path.resolve(worktreePath, match[1].trim())
  }

  protected async gitMetadataPath(worktreePath: string): Promise<string | undefined> {
    const dir = await this.worktreeGitDir(worktreePath)
    if (!dir) return undefined
    return path.join(dir, GIT_METADATA_FILE)
  }

  protected async readCurrentMetadata(worktreePath: string): Promise<Metadata | undefined> {
    try {
      const file = await this.gitMetadataPath(worktreePath)
      if (!file) return undefined
      const content = await fs.promises.readFile(file, "utf-8")
      const data = JSON.parse(content) as Partial<Metadata>
      if (data.pooled) {
        return {
          sessionId: data.sessionId ?? "",
          pooled: true,
          owner: data.owner,
          baseRef: data.baseRef,
          baseOid: data.baseOid,
          parentBranch: data.parentBranch,
          remote: data.remote,
        }
      }
      if (!data.sessionId) return undefined
      return {
        sessionId: data.sessionId,
        parentBranch: data.parentBranch,
        remote: data.remote,
      }
    } catch (e) {
      this.log(`readMetadata: git metadata unreadable in ${worktreePath}: ${e}`)
      return undefined
    }
  }

  protected async readMetadataFrom(worktreePath: string, dirName: string): Promise<Metadata | undefined> {
    const dir = path.join(worktreePath, dirName)

    // Try metadata.json first (has parentBranch + remote)
    try {
      const content = await fs.promises.readFile(path.join(dir, METADATA_FILE), "utf-8")
      const data = JSON.parse(content) as { sessionId?: string; parentBranch?: string; remote?: string }
      if (data.sessionId) {
        return {
          sessionId: data.sessionId,
          parentBranch: data.parentBranch,
          remote: data.remote,
        }
      }
    } catch (e) {
      this.log(`readMetadata: metadata.json unreadable in ${worktreePath}: ${e}`)
    }

    // Legacy: plain text session-id file
    try {
      const content = await fs.promises.readFile(path.join(dir, SESSION_ID_FILE), "utf-8")
      const id = content.trim()
      if (id) return { sessionId: id }
    } catch (e) {
      this.log(`readMetadata: session-id unreadable in ${worktreePath}: ${e}`)
    }

    return undefined
  }

  async readMetadata(worktreePath: string): Promise<Metadata | undefined> {
    const current = await this.readCurrentMetadata(worktreePath)
    if (current) return current

    // Check .kilo/ first, then legacy .aks-copilot/
    for (const dirName of [KILO_DIR, LEGACY_DIR]) {
      const result = await this.readMetadataFrom(worktreePath, dirName)
      if (result) return result
    }
    return undefined
  }

  async writeMetadata(worktreePath: string, sessionId: string, parentBranch: string, remote?: string): Promise<void> {
    const meta: Record<string, string> = { sessionId, parentBranch }
    if (remote) meta.remote = remote

    const file = await this.gitMetadataPath(worktreePath)
    if (!file) throw new Error(`Could not resolve git metadata directory for ${worktreePath}`)
    await fs.promises.writeFile(file, JSON.stringify(meta), "utf-8")
    this.log(`Wrote metadata for session ${sessionId} to ${worktreePath}`)
  }

  /** Remove orphaned .aks-copilot-delete-* temp dirs left by interrupted deletions. */
  cleanupOrphanedTempDirs(): void {
    if (!fs.existsSync(this.dir)) return
    fs.promises
      .readdir(this.dir, { withFileTypes: true })
      .then((entries) => {
        for (const e of entries) {
          if (e.isDirectory() && e.name.startsWith(TEMP_PREFIX)) {
            const stale = path.join(this.dir, e.name)
            fs.promises.rm(stale, RM_OPTS).catch((err) => {
              this.log(`Failed to clean orphaned temp dir ${stale}: ${err}`)
            })
          }
        }
      })
      .catch(() => {})
  }

  /**
   * Release the pool slot and atomically rename the worktree directory away so git and pollers
   * stop seeing it instantly. rename() is near-instant on the same filesystem (same parent dir
   * guarantees this). Returns the temp path, or undefined when the rename failed.
   */
  protected async detach(worktreePath: string): Promise<string | undefined> {
    this.pool.release(worktreePath)
    const temp = path.join(path.dirname(worktreePath), `${TEMP_PREFIX}${randomUUID()}`)
    return fs.promises.rename(worktreePath, temp).then(
      () => temp,
      (err: unknown) => {
        this.log(`Rename failed for ${worktreePath}: ${err}`)
        return undefined
      },
    )
  }

  /**
   * Background reap for a staged orphan directory, with one reappearance retry.
   *
   * A dev backend or the worktree pool can recreate a directory moments after it was renamed away
   * (e.g. `.aks-copilot-dev` from a running JetBrains dev instance). One retry self-heals that race without
   * looping forever: anything that survives the retry simply reappears in the next reconcile.
   */
  protected async reapOrphan(original: string, temp: string): Promise<void> {
    await fs.promises.rm(temp, RM_OPTS).catch((err: unknown) => {
      this.log(`Background cleanup failed for ${temp}: ${err}`)
    })
    if (!fs.existsSync(original)) return
    this.log(`Orphaned directory reappeared after removal, retrying once: ${original}`)
    const retry = await this.detach(original)
    if (!retry) return
    await fs.promises.rm(retry, RM_OPTS).catch((err: unknown) => {
      this.log(`Background cleanup failed for ${retry}: ${err}`)
    })
  }

  /** Git bookkeeping after a worktree directory was renamed away. Runs under the git lock. */
  protected async finishRemoval(worktreePath: string, temp: string, branch?: string): Promise<void> {
    // 2. Prune git metadata now that the directory is gone from the expected path
    await this.git.raw(["worktree", "prune", "--expire", "now"]).catch(() => {})
    this.log(`Removed worktree (rename+prune): ${worktreePath}`)

    // 3. Delete the local branch while we still hold the git lock
    if (branch) await this.deleteBranch(branch)

    // 4. Background delete — fire-and-forget, cross-platform
    fs.promises.rm(temp, RM_OPTS).catch((err) => {
      this.log(`Background cleanup failed for ${temp}: ${err}`)
    })
  }}
