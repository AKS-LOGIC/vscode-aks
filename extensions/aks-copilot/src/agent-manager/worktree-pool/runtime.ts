import * as fs from "fs"
import { normalizePath } from "../git-import"
import * as path from "path"
import { METADATA_FILE } from "./types"
import type { PoolDeps, PoolMeta } from "./types"


export abstract class WorktreePoolRuntime {

  protected  deps!: PoolDeps
  protected constructor() {}



  protected raw(args: string[]): Promise<string> {
    return this.deps.client(this.deps.root).raw(args)
  }

  protected async attempt(fn: () => Promise<unknown>, label: string): Promise<boolean> {
    try {
      await fn()
      return true
    } catch (e) {
      this.deps.log(`worktree pool: ${label}: ${e}`)
      return false
    }
  }

  protected async attemptValue<T>(fn: () => Promise<T>, label: string): Promise<T | undefined> {
    try {
      return await fn()
    } catch (e) {
      this.deps.log(`worktree pool: ${label}: ${e}`)
      return undefined
    }
  }

  /** Resolve symlinked temp paths (macOS /var) before comparing worktree paths. */
  protected async canonical(target: string): Promise<string> {
    return fs.promises.realpath(target).catch(() => normalizePath(target))
  }

  protected async dirNames(): Promise<string[]> {
    if (!fs.existsSync(this.deps.dir)) return []
    const entries = await fs.promises.readdir(this.deps.dir, { withFileTypes: true })
    return entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name)
  }

  protected async metaPath(wtPath: string): Promise<string | undefined> {
    const dir = await this.attemptValue(() => this.deps.gitdir(wtPath), `resolve gitdir ${wtPath}`)
    return dir ? path.join(dir, METADATA_FILE) : undefined
  }

  protected async writeMeta(wtPath: string, meta: PoolMeta): Promise<void> {
    const file = await this.metaPath(wtPath)
    if (!file) return
    await fs.promises.writeFile(file, JSON.stringify(meta), "utf-8")
  }

  protected async clearMeta(wtPath: string): Promise<void> {
    const file = await this.metaPath(wtPath)
    if (!file) return
    await fs.promises.writeFile(file, "{}", "utf-8")
  }

  protected async readMeta(wtPath: string): Promise<PoolMeta | undefined> {
    return this.readMetaFile(await this.metaPath(wtPath))
  }

  protected async readMetaFile(file: string | undefined): Promise<PoolMeta | undefined> {
    if (!file) return undefined
    // A missing file is the normal case for a non-pooled worktree, so stay quiet.
    const content = await fs.promises.readFile(file, "utf-8").catch((e: NodeJS.ErrnoException) => {
      if (e.code !== "ENOENT") this.deps.log(`worktree pool: read metadata ${file}: ${e}`)
      return undefined
    })
    if (content === undefined) return undefined
    return await Promise.resolve()
      .then(() => JSON.parse(content) as PoolMeta)
      .catch((e) => {
        this.deps.log(`worktree pool: parse metadata ${file}: ${e}`)
        return undefined
      })
  }

  protected alive(pid: number | undefined): boolean {
    if (pid === undefined) return false
    try {
      process.kill(pid, 0)
      return true
    } catch (e) {
      return (e as NodeJS.ErrnoException).code === "EPERM"
    }
  }

  protected async deleteBranch(branch: string): Promise<void> {
    await this.raw(["branch", "-D", branch]).catch((e) => {
      this.deps.log(`worktree pool: failed to delete branch ${branch}: ${e}`)
    })
  }

  protected async removePath(wtPath: string): Promise<void> {
    await this.raw(["worktree", "remove", "--force", "--force", wtPath]).catch((e) => {
      this.deps.log(`worktree pool: remove failed for ${wtPath}: ${e}`)
    })
    if (fs.existsSync(wtPath)) {
      await fs.promises.rm(wtPath, { recursive: true, force: true }).catch((e) => {
        this.deps.log(`worktree pool: rm failed for ${wtPath}: ${e}`)
      })
    }
    await this.raw(["worktree", "prune", "--expire", "now"]).catch((e) => {
      this.deps.log(`worktree pool: prune failed: ${e}`)
    })
  }}
