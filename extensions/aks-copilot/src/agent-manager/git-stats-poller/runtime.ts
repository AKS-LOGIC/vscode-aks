import { refOID, shortRef, type RefSnapshot, type GitStatsSource } from "../git-stats-snapshot"
import { remoteRef, type Worktree } from "../WorktreeStateManager"
import * as path from "path"
import type { WorktreeStats, LocalStats, WorktreePresence, WorktreePresenceResult, GitStatsPollerOptions, CachedStats } from "./types"
import * as fs from "fs"
import { findTrackedBranch } from "../project/paths"
import { Quarantine } from "../quarantine"
import type { GitOps } from "../GitOps"


export abstract class GitStatsPollerRuntime {

  protected visible = true
  protected  intervalMs!: number
  protected  hiddenIntervalMs!: number
  protected active = false
  protected timer: ReturnType<typeof setTimeout> | undefined
  protected busy = false
  protected generation = 0
  /** Per-worktree backoff, so one unmeasurable worktree does not fan out git on every tick. */
  protected readonly quarantine = new Quarantine()
  protected lastStats: Record<string, WorktreeStats> = {}
  protected readonly cache = new Map<string, CachedStats>()
  protected skipWorktreeIds = new Set<string>()
  protected lastHash: string | undefined
  protected  snapshots!: GitStatsSource
  protected  git!: GitOps
  protected  dormantIntervalMs!: number
  protected cursor = 0
  protected lastLocalHash: string | undefined
  protected lastLocalStats: LocalStats | undefined
  protected localCache: CachedStats | undefined
  protected constructor(protected readonly options: GitStatsPollerOptions) {}



  protected currentInterval(): number {
    return this.visible ? this.intervalMs : this.hiddenIntervalMs
  }

  protected schedule(delay: number): void {
    if (!this.active) return
    this.timer = setTimeout(() => {
      void this.poll()
    }, delay)
  }

  protected poll(): Promise<void> {
    if (!this.active) return Promise.resolve()
    if (this.busy) return Promise.resolve()
    this.busy = true
    const generation = this.generation
    return this.fetch(generation).finally(() => {
      // stop() already reset busy and bumped the generation, so a stale
      // fetch must not touch busy: a restarted poll may own it right now.
      if (generation !== this.generation) return
      this.busy = false
      this.schedule(this.currentInterval())
    })
  }

  protected async fetch(generation = this.generation): Promise<void> {
    const refs = await this.fetchRefs()
    await Promise.all([this.fetchWorktreeStats(false, generation, refs), this.fetchLocalStats(generation, refs)])
  }

  protected async fetchWorktreeStats(
    includeSkipped = false,
    generation = this.generation,
    refs?: RefSnapshot,
  ): Promise<void> {
    const worktrees = this.options.getWorktrees()
    if (worktrees.length === 0) return

    const presence = await this.probeWorktreePresence(worktrees, refs)
    if (generation !== this.generation) return
    this.options.onWorktreePresence?.(presence)

    const missing = new Set(
      presence.degraded ? [] : presence.worktrees.filter((item) => item.missing).map((item) => item.worktreeId),
    )
    const available = worktrees.filter((wt) => !missing.has(wt.id) && this.options.isUnhealthy?.(wt.id) !== true)
    const ids = new Set(available.map((wt) => wt.id))
    this.quarantine.retain(ids)
    for (const id of Object.keys(this.lastStats)) {
      if (!ids.has(id)) {
        delete this.lastStats[id]
        this.cache.delete(id)
      }
    }
    // A worktree whose status keeps failing is parked for a while. `unhealthy` covers the states the
    // reconcile can name, but a status scan can also fail for reasons it cannot see — a locked index,
    // a permission problem, an unmounted volume — and every one of those otherwise costs a full
    // status plus diff fan-out on every tick, forever.
    //
    // Two ways out, because a backoff nobody can clear is just a badge that stopped moving: any
    // successful measurement, and `revive`, which the recovery actions call. `includeSkipped` (a
    // refresh that asks for everything) also measures a parked worktree. An absent worktree is
    // filtered out above before it can ever be parked.
    const measurable = includeSkipped ? available : available.filter((wt) => !this.quarantine.blocked(wt.id))
    const candidates = includeSkipped ? measurable : measurable.filter((wt) => !this.skipWorktreeIds.has(wt.id))
    const active = includeSkipped ? candidates : this.select(candidates)
    if (active.length === 0) {
      if (available.length > 0) return
      if (this.lastHash === "") return
      this.lastHash = ""
      this.lastStats = {}
      this.options.onStats([])
      return
    }

    const stats = await this.fetchOptimized(active, refs, includeSkipped)
    if (generation !== this.generation) return

    for (const item of stats) this.lastStats[item.worktreeId] = item

    const visible = Object.values(this.lastStats).filter((item) => !this.skipWorktreeIds.has(item.worktreeId))
    if (visible.length === 0) return

    const hash = this.hash(visible)
    if (hash === this.lastHash) return
    this.lastHash = hash
    this.options.onStats(visible)
  }

  protected async fetchOptimized(worktrees: Worktree[], refs: RefSnapshot | undefined, refresh: boolean) {
    const rows = await Promise.all(
      worktrees.map(async (wt) => {
        const base = remoteRef(wt)
        const baseOID = refOID(refs, base)
        try {
          const status = await this.snapshots.status(wt.path)
          const cached = this.cache.get(wt.id)
          const same =
            !refresh &&
            !!baseOID &&
            cached?.base === base &&
            cached.baseOID === baseOID &&
            cached.fingerprint === status.fingerprint
          const diff = same ? cached.diff : await this.snapshots.diff(wt.path, base, status.untracked)
          const ahead =
            !refresh && baseOID && cached?.head === status.head && cached.baseOID === baseOID
              ? cached.ahead
              : await this.git.aheadBehind(wt.path, base)
          this.quarantine.clear(wt.id)
          return { wt, base, baseOID, status, diff, ahead }
        } catch (err) {
          this.options.log(`Failed to fetch worktree stats for ${wt.branch} (${wt.path}):`, err)
          if (this.quarantine.fail(wt.id)) {
            this.options.log(
              `Stats polling paused for ${wt.branch} after ${this.quarantine.failures(wt.id)} consecutive failures`,
            )
          }
          return { wt, prior: this.lastStats[wt.id] }
        }
      }),
    )
    return rows
      .map((row) => {
        if ("prior" in row) return row.prior
        const stats = { worktreeId: row.wt.id, ...row.diff, ...row.ahead }
        this.cache.set(row.wt.id, {
          base: row.base,
          baseOID: row.baseOID,
          head: row.status.head,
          fingerprint: row.status.fingerprint,
          diff: row.diff,
          dirty: row.status.dirty,
          clean: row.status.dirty ? 0 : (this.cache.get(row.wt.id)?.clean ?? 0) + 1,
          ahead: row.ahead,
        })
        return stats
      })
      .filter((item): item is WorktreeStats => !!item)
  }

  protected select(worktrees: Worktree[]): Worktree[] {
    if (!this.visible || worktrees.length === 0) return worktrees
    const hot = this.options.getHotWorktreeIds?.() ?? new Set<string>()
    const selected = worktrees.filter((wt) => {
      const cached = this.cache.get(wt.id)
      return hot.has(wt.id) || !cached || cached.dirty || cached.clean < 2
    })
    const ids = new Set(selected.map((wt) => wt.id))
    const dormant = worktrees.filter((wt) => !ids.has(wt.id))
    if (dormant.length === 0) return selected
    const ticks = Math.max(1, Math.ceil(this.dormantIntervalMs / this.intervalMs))
    const count = Math.max(1, Math.ceil(dormant.length / ticks))
    for (let i = 0; i < count; i++) {
      selected.push(dormant[(this.cursor + i) % dormant.length]!)
    }
    this.cursor = (this.cursor + count) % dormant.length
    return selected
  }

  protected hash(stats: WorktreeStats[]): string {
    return stats
      .map(
        (item) => `${item.worktreeId}:${item.files}:${item.additions}:${item.deletions}:${item.ahead}:${item.behind}`,
      )
      .join("|")
  }

  protected async probeWorktreePresence(worktrees: Worktree[], refs?: RefSnapshot): Promise<WorktreePresenceResult> {
    const root = this.options.getWorkspaceRoot()
    if (!root) {
      return { worktrees: [], degraded: true }
    }

    const paths = refs?.worktreePaths
    if (paths) {
      const items = await Promise.all(worktrees.map((wt) => this.presence(wt, root, paths)))
      if (items.every((item) => !item.missing)) return { worktrees: items, degraded: false }
    }

    const tracked = await this.git.listWorktreePaths(root).catch((err) => {
      this.options.log("Failed to list worktree paths:", err)
      return undefined
    })
    if (!tracked) {
      return { worktrees: [], degraded: true }
    }

    const worktreeStatuses = await Promise.all(worktrees.map((wt) => this.presence(wt, root, tracked)))

    return { worktrees: worktreeStatuses, degraded: false }
  }

  protected async presence(wt: Worktree, root: string, paths: Map<string, string>): Promise<WorktreePresence> {
    const abs = path.isAbsolute(wt.path) ? wt.path : path.join(root, wt.path)
    const exists = await fs.promises.access(abs).then(
      () => true,
      () => false,
    )
    const branch = exists ? findTrackedBranch(paths, abs) : undefined
    if (!exists) return { worktreeId: wt.id, missing: true, reason: "absent" }
    if (branch === undefined) return { worktreeId: wt.id, missing: true, reason: "unregistered" }
    return { worktreeId: wt.id, missing: false, branch }
  }

  protected async fetchLocalStats(generation = this.generation, refs?: RefSnapshot, refresh = false): Promise<void> {
    const root = this.options.getWorkspaceRoot()
    if (!root) return

    try {
      const status = await this.snapshots.status(root)
      const branch = status.branch
      if (!branch || branch === "HEAD") return
      const stats = await this.local(root, branch, status, refs, refresh).catch((err) => {
        this.options.log("Failed to fetch local diff stats:", err)
        return undefined
      })
      if (!stats) return
      if (generation !== this.generation) return

      const hash = `local:${branch}:${stats.files}:${stats.additions}:${stats.deletions}:${stats.ahead}:${stats.behind}`
      if (hash === this.lastLocalHash) {
        this.options.log(`Local stats: unchanged (${hash})`)
        return
      }
      this.lastLocalHash = hash

      this.options.log(
        `Local stats: emitting files=${stats.files} +${stats.additions} -${stats.deletions} ↑${stats.ahead} ↓${stats.behind}`,
      )
      this.lastLocalStats = stats
      this.options.onLocalStats(stats)
    } catch (err) {
      this.options.log("Failed to fetch local stats:", err)
    }
  }

  protected async local(
    root: string,
    branch: string,
    status: Awaited<ReturnType<GitStatsSource["status"]>>,
    refs: RefSnapshot | undefined,
    refresh: boolean,
  ): Promise<LocalStats> {
    const trackingRef = refs?.upstreams.get(`refs/heads/${branch}`)
    const tracking = trackingRef ? shortRef(trackingRef) : await this.git.resolveTrackingBranch(root, branch)
    const base = tracking ?? (await this.git.resolveDefaultBranch(root, branch))
    if (!base) {
      const stats = await this.git.workingTreeStats(root)
      return { branch, ...stats, ahead: 0, behind: 0 }
    }
    const baseOID = refOID(refs, base)
    const cached = this.localCache
    const same =
      !refresh &&
      !!baseOID &&
      cached?.base === base &&
      cached.baseOID === baseOID &&
      cached.fingerprint === status.fingerprint
    const diff = same ? cached.diff : await this.snapshots.diff(root, base, status.untracked)
    const ahead =
      !refresh && baseOID && cached?.head === status.head && cached.baseOID === baseOID
        ? cached.ahead
        : await this.git.aheadBehind(root, base)
    this.localCache = {
      base,
      baseOID,
      head: status.head,
      fingerprint: status.fingerprint,
      diff,
      dirty: status.dirty,
      clean: status.dirty ? 0 : (cached?.clean ?? 0) + 1,
      ahead,
    }
    return { branch, ...diff, ...ahead }
  }

  protected async fetchRefs(): Promise<RefSnapshot | undefined> {
    const root = this.options.getWorkspaceRoot()
    if (!root) return undefined
    return this.snapshots.refs(root).catch((err) => {
      this.options.log("Failed to read project refs:", err)
      return undefined
    })
  }}
