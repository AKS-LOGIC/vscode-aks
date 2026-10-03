import type { WorktreeProbe, StartPointResult, WorktreeProgressStep } from "./types"
import * as path from "path"
import * as fs from "fs"
import { pathKey } from "../project/paths"
import { stripRemotePrefix, fetchCache, FETCH_CACHE_TTL } from "./shared"
import { WorktreeGitBase } from "./git"
import { unregisteredWorktree } from "../git-import"
import { type PoolStart } from "../worktree-pool"


export abstract class WorktreeScanBase extends WorktreeGitBase {




  /**
   * Probe one directory. The failure reason is part of the result so callers can tell a leftover
   * directory from a broken worktree from a git that would not answer.
   */
  protected async worktreeInfo(wtPath: string, registered?: Set<string>): Promise<WorktreeProbe> {
    const gitFile = path.join(wtPath, ".git")
    if (!fs.existsSync(gitFile)) return { ok: false, path: wtPath, reason: "leftover" }

    try {
      const stat = await fs.promises.stat(gitFile)
      if (!stat.isFile()) return { ok: false, path: wtPath, reason: "leftover" }
    } catch {
      // .git path inaccessible — not a valid worktree
      return { ok: false, path: wtPath, reason: "leftover" }
    }

    // Cheap and decisive: git already told us which paths it tracks, so a directory missing from
    // that list is broken and does not deserve a git process of its own.
    if (registered && !registered.has(pathKey(wtPath))) {
      return { ok: false, path: wtPath, reason: "unregistered" }
    }

    try {
      const git = this.client(wtPath)
      const [branch, stat, meta] = await Promise.all([
        git.revparse(["--abbrev-ref", "HEAD"]),
        fs.promises.stat(wtPath),
        this.readMetadata(wtPath),
      ])
      // Pooled slots are internal warm-up worktrees, not user sessions.
      if (meta?.pooled) return { ok: false, path: wtPath, reason: "pooled" }
      // Use persisted metadata if available, fall back to resolveBaseBranch.
      // Backward compat: old metadata may store "origin/main" in parentBranch without
      // a separate remote field. Try to detect this by checking if the prefix is a known remote.
      const base =
        (await (async () => {
          if (!meta?.parentBranch) return undefined
          if (meta.remote) return { branch: meta.parentBranch, remote: meta.remote }
          // Backward compat: old metadata stored "origin/main" in parentBranch.
          // Only split when the prefix is a known remote name (not a branch like "release/1.0").
          const split = stripRemotePrefix(meta.parentBranch)
          if (split.remote) {
            const remotes = await this.git.getRemotes().catch(() => [])
            if (remotes.some((r) => r.name === split.remote)) return split
          }
          return { branch: meta.parentBranch }
        })()) ?? (await this.resolveBaseBranch())
      return {
        ok: true,
        info: {
          branch: branch.trim(),
          path: wtPath,
          parentBranch: base.branch,
          remote: base.remote,
          createdAt: stat.birthtimeMs,
          sessionId: meta?.sessionId,
        },
      }
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error)
      // Downgraded from a bare failure log: an unregistered worktree is an expected state with a
      // recovery path, not an unexplained error.
      const reason = unregisteredWorktree(msg) ? "unregistered" : "probe-failed"
      this.log(`Worktree ${wtPath} unavailable (${reason}): ${msg}`)
      return { ok: false, path: wtPath, reason }
    }
  }

  async resolveStartPoint(
    branch: string,
    onProgress?: (step: WorktreeProgressStep, message: string, detail?: string) => void,
    opts?: { allowFallback?: boolean },
  ): Promise<StartPointResult> {
    const { allowFallback = true } = opts || {}

    // 1. Remote fetch (with caching to avoid redundant fetches in multi-version mode)
    const remote = await this.resolveRemote()
    if (remote) {
      const cacheKey = `${this.root}:${remote}:${branch}`
      const cached = fetchCache.get(cacheKey)

      // Skip fetch if recently fetched (within TTL) AND ref exists locally
      if (cached && Date.now() - cached < FETCH_CACHE_TTL) {
        if (await this.refExistsLocally(`${remote}/${branch}`)) {
          return {
            ref: `${remote}/${branch}`,
            branch,
            remote,
            source: "remote",
          }
        }
        fetchCache.delete(cacheKey)
      }

      // Either not cached or cache is stale - do the fetch.
      // Use non-interactive env to prevent SSH passphrase popups.
      onProgress?.("fetching", `Fetching ${remote}/${branch}...`)
      try {
        await this.refreshBase(branch, remote)
        if (await this.refExistsLocally(`${remote}/${branch}`)) {
          return {
            ref: `${remote}/${branch}`,
            branch,
            remote,
            source: "remote",
          }
        }
      } catch (e) {
        this.log(`Failed to fetch ${remote}/${branch}: ${e}`)
      }
    }

    // 2. Stale local tracking ref (offline fallback)
    if (remote && (await this.refExistsLocally(`${remote}/${branch}`))) {
      return {
        ref: `${remote}/${branch}`,
        branch,
        remote,
        source: "local-tracking",
        warning: "Used stale remote tracking branch (fetch failed)",
      }
    }

    // 3. Local branch
    if (await this.refExistsLocally(branch)) {
      return {
        ref: branch,
        branch,
        source: "local-branch",
      }
    }

    // 4. Derived fallback
    if (allowFallback) {
      const fallbacks = await this.derivedFallbackBranches()
      for (const fallback of fallbacks) {
        if (fallback === branch) continue // already tried
        try {
          const res = await this.resolveStartPoint(fallback, onProgress, { allowFallback: false })
          return {
            ...res,
            source: "fallback",
            warning: `Branch "${branch}" not found, falling back to "${fallback}"`,
          }
        } catch (e) {
          this.log(`resolveStartPoint: fallback "${fallback}" failed: ${e}`)
        }
      }
    }

    throw new Error(`Could not resolve start point for branch "${branch}"`)
  }

  protected async poolStart(base?: string): Promise<PoolStart> {
    const branch = base || (await this.defaultBranch())
    const point = await this.resolveStartPoint(branch)
    return { ref: point.ref, branch: point.branch, remote: point.remote }
  }}
