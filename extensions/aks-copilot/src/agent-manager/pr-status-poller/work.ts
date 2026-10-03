import type { PRResult, GhReviewRequest, GhReview } from "../pr/am-pr-types"
import { threads, settled, mergeStatus } from "./helpers"
import type { PRStatus, PRCheck, PRReviewer } from "../types"
import { checkStatus, signature, formatCheckDuration, parseReviewers, summarize } from "../pr/am-pr-utils"
import type { Worktree } from "../WorktreeStateManager"
import type { PRStatusPollerOptions } from "./types"
import { existsSync } from "fs"
import { classifyPRError, type PRErrorKind } from "../git-import"
import { BUDGET, isTimeout } from "../command-budget"
import { GH_PROBE_TTL, GH_PROBE_FAILURE_TTL, MAX_BACKOFF, BACKOFF_MULTIPLIER, FULL_SYNC_INTERVAL, FULL_SYNC_CONCURRENCY } from "./types"
import type { SeedHost, Seeds } from "../pr/am-pr-seed"
import { seed } from "../pr/am-pr-seed"
import { Quarantine } from "../quarantine"
import { PollerChecks } from "./checks"


export abstract class PollerWork extends PollerChecks {

  protected activeWorktreeId: string | undefined
  /** Per-worktree failure isolation, so one broken worktree cannot back off the whole loop. */
  protected readonly quarantine = new Quarantine()
  protected lastHash = new Map<string, string>() // consecutive failure count for backoff
  protected ghAvailable: boolean | undefined
  protected ghProbeTime = 0
  protected lastError: string | undefined // tracks global error state for de-duplication
  protected failures = 0
  protected lastFullSync = 0
  protected active = false
  protected visible = true
  protected busy = false
  protected timer: ReturnType<typeof setTimeout> | undefined // timestamp of last full (all-worktree) sync
  protected  intervalMs!: number
  protected readonly refreshTimers = new Map<string, ReturnType<typeof setTimeout>[]>()
  protected constructor(options: PRStatusPollerOptions) { super(options) }



  protected async fetchOne(
    worktreeId: string,
    generation = this.generation,
    full = this.activeWorktreeId === worktreeId,
    seeded?: PRResult | null,
  ): Promise<void> {
    const wt = this.target(worktreeId)
    if (!wt) return

    let branch: string | undefined
    try {
      branch = this.options.getBranch ? await this.options.getBranch(wt) : wt.branch
      if (this.stale(generation)) return
      const found = seeded === undefined ? await this.cachedFetchPR(branch ?? wt.branch, wt.path) : seeded
      if (this.stale(generation)) return
      const pr = await this.claimed(found, wt.path)
      if (this.stale(generation)) return
      if (!pr) return this.empty(worktreeId, branch ?? wt.branch, branch)

      const repo = await this.getRepoInfo(wt.path)
      const [checks, reviewers, threads] = await Promise.all([
        ...this.extras(pr, wt.path),
        this.fetchThreads(pr.number, wt.path, full),
      ])
      if (this.stale(generation)) return
      this.invalidateThreadCache(pr, threads, branch ?? wt.branch, wt.path)

      const merge = mergeStatus(pr.merge, repo, this.options.getPRMergeMethod?.(`${repo.owner}/${repo.name}`))
      const status: PRStatus = {
        id: pr.id,
        number: pr.number,
        baseRefOid: pr.baseRefOid,
        headRefOid: pr.headRefOid,
        title: pr.title,
        body: pr.body,
        author: pr.author,
        createdAt: pr.createdAt,
        url: pr.url,
        state: pr.state,
        review: pr.review,
        ...(merge ? { merge } : {}),
        checks,
        reviewers,
        ...threads,
        additions: pr.additions,
        deletions: pr.deletions,
        files: pr.files,
      }

      this.quarantine.clear(worktreeId)
      const hash = `${worktreeId}:${branch ?? wt.branch}:${signature(status)}`
      if (this.lastHash.get(worktreeId) === hash) return
      this.lastHash.set(worktreeId, hash)

      this.options.onStatus(worktreeId, status, undefined, branch)
    } catch (err) {
      if (this.stale(generation)) return
      this.handleError(worktreeId, branch, wt.path, err)
      throw err // propagate so fetchAll can track failures for backoff
    }
  }

  protected target(worktreeId: string): Worktree | undefined {
    if (!this.options.getWorkspaceRoot()) return
    const worktree = this.options.getWorktrees().find((item) => item.id === worktreeId)
    if (!worktree || !existsSync(worktree.path)) return
    // A directory that exists but is not a live worktree answers nothing useful; gh would run with a
    // cwd that is not a repository and fail once per poll, forever.
    if (this.options.isUnhealthy?.(worktreeId)) return
    if (this.quarantine.blocked(worktreeId)) return
    return worktree
  }

  protected empty(worktreeId: string, fallback: string, branch: string | undefined): void {
    this.quarantine.clear(worktreeId)
    const hash = `${worktreeId}:${fallback}:none`
    if (this.lastHash.get(worktreeId) === hash) return
    this.lastHash.set(worktreeId, hash)
    this.options.onStatus(worktreeId, null, undefined, branch)
  }

  protected invalidateThreadCache(
    pr: PRResult,
    threads: { baseRefOid?: string; headRefOid?: string } | undefined,
    branch: string,
    cwd: string,
  ): void {
    if (!threads) return
    if (threads.baseRefOid === pr.baseRefOid && threads.headRefOid === pr.headRefOid) return
    this.prCache.delete(this.key(branch, cwd))
  }

  protected handleError(worktreeId: string, branch: string | undefined, cwd: string, err: unknown): void {
    const msg = err instanceof Error ? err.message : String(err)
    // A missing cwd or a timeout says nothing about gh itself, so neither may be reported as a
    // missing gh install.
    const kind: PRErrorKind = isTimeout(err) ? "gh_timeout" : existsSync(cwd) ? classifyPRError(msg) : "unknown"
    this.options.log(`PR fetch failed for ${branch ?? "unknown"} (${kind}):`, msg)
    if (this.quarantine.fail(worktreeId)) {
      this.options.log(
        `PR polling paused for ${branch ?? worktreeId} after ${this.quarantine.failures(worktreeId)} consecutive failures`,
      )
    }
    const key = kind === "gh_missing" ? "gh_missing" : kind === "gh_auth" ? "gh_auth" : "fetch_failed"
    if (kind === "gh_missing") this.ghAvailable = false
    const hash = `${worktreeId}:${branch ?? ""}:error:${key}`
    if (this.lastHash.get(worktreeId) === hash) return
    this.lastHash.set(worktreeId, hash)
    this.options.onStatus(worktreeId, null, key, branch)
  }

  protected async probeGh(): Promise<boolean> {
    const now = Date.now()
    const ttl = this.ghAvailable === false ? GH_PROBE_FAILURE_TTL : GH_PROBE_TTL
    if (this.ghAvailable !== undefined && now - this.ghProbeTime < ttl) {
      return this.ghAvailable
    }
    try {
      await this.gh(["--version"], { timeout: 5_000 })
      this.ghAvailable = true
    } catch {
      this.ghAvailable = false
    }
    this.ghProbeTime = Date.now()
    return this.ghAvailable
  }

  /** Callbacks the batched seed needs, bound to one poll generation. */
  protected host(generation: number): SeedHost {
    return {
      branch: (wt) => (this.options.getBranch ? this.options.getBranch(wt) : Promise.resolve(wt.branch)),
      // The same budgets the per-worktree ladder runs on. A batch is one request for up to CHUNK
      // worktrees, so a wider budget here would only mean a longer stall before the fallback runs.
      git: (args, cwd) => this.shell("git", args, { cwd, timeout: BUDGET.probe }).then((r) => r.stdout),
      gh: (args, cwd) => this.gh(args, { cwd, timeout: BUDGET.gh }).then((r) => r.stdout),
      repo: (cwd) => this.getRepoInfo(cwd),
      // peek, not blocked: a worktree that is parked must stay out of the batch without spending the
      // single retry its elapsed window allows — that retry belongs to the per-worktree path, which
      // can attribute what happens to the worktree it polled.
      skip: (id) => this.options.isUnhealthy?.(id) === true || this.quarantine.peek(id),
      rich: () => this.rich,
      degrade: () => {
        this.rich = false
      },
      stale: () => this.stale(generation),
      log: (...args) => this.options.log(...args),
    }
  }

  protected async fetchAll(generation = this.generation): Promise<void> {
    if (!(await this.probeGh())) {
      if (generation !== this.generation) return
      // De-duplicate: only emit gh_missing once, not every poll cycle
      if (this.lastError !== "gh_missing") {
        this.lastError = "gh_missing"
        for (const wt of this.options.getWorktrees()) {
          this.options.onStatus(wt.id, null, "gh_missing")
        }
      }
      this.failures++
      return
    }

    this.lastError = undefined

    // Most ticks only poll the active worktree for fast feedback. Every
    // FULL_SYNC_INTERVAL we poll ALL worktrees so badges stay current even
    // for sessions that aren't selected (e.g. CI results changing).
    // The very first poll (lastHash empty) also fetches everything.
    const worktrees = this.options.getWorktrees()
    const now = Date.now()
    const initial = this.lastHash.size === 0
    const full = initial || now - this.lastFullSync >= FULL_SYNC_INTERVAL
    const targets = full ? worktrees : worktrees.filter((wt) => wt.id === this.activeWorktreeId)
    if (full) this.lastFullSync = now

    if (targets.length === 0) {
      this.failures = 0
      return
    }

    // Full syncs resolve every worktree in one GraphQL request (see pr/am-pr-seed.ts)
    // so the per-worktree `fetchOne` calls below skip their own `gh` lookups. A seed
    // failure must never abort the sync; those worktrees just fall back to fetchOne.
    const seeds: Seeds = full
      ? await seed(targets, this.host(generation)).catch((err: unknown) => {
          this.options.log("Batched PR lookup failed:", err instanceof Error ? err.message : String(err))
          return new Map()
        })
      : new Map()
    if (this.stale(generation)) return

    const thunks = targets.map((wt) => () => this.fetchOne(wt.id, generation, undefined, seeds.get(wt.id)))
    const results = full
      ? await settled(thunks, FULL_SYNC_CONCURRENCY)
      : await Promise.allSettled(thunks.map((fn) => fn()))
    if (this.stale(generation)) return
    this.quarantine.retain(new Set(worktrees.map((wt) => wt.id)))
    // Cycle-level backoff must reflect the loop's health, not one worktree's. A worktree that keeps
    // failing is quarantined by handleError; counting it here would slow polling for every other
    // worktree until the whole panel felt broken. So exclude blocked targets from the count rather
    // than comparing two unrelated totals: a single long-parked worktree must not cancel out a
    // healthy worktree that just started failing.
    const failed = results.filter((r, i) => {
      if (r.status !== "rejected") return false
      const id = targets.at(i)?.id
      // peek: this is accounting, not a poll, so it must not spend the retry an elapsed window allows.
      return id === undefined || !this.quarantine.peek(id)
    }).length
    if (failed === 0) {
      this.failures = 0
      return
    }
    this.failures++
  }

  protected poll(): Promise<void> {
    if (!this.active || !this.visible) return Promise.resolve()
    if (this.busy) return Promise.resolve()
    this.busy = true
    const generation = this.generation
    return this.fetchAll(generation).finally(() => {
      // stop() already reset busy and bumped the generation, so a stale
      // fetch must not touch busy: a restarted poll may own it right now.
      if (this.stale(generation)) return
      this.busy = false
      this.schedule()
    })
  }

  protected schedule(): void {
    if (!this.active || !this.visible) return
    const delay = this.nextDelay()
    this.timer = setTimeout(() => {
      void this.poll()
    }, delay)
  }

  protected nextDelay(): number {
    if (this.failures === 0) return this.intervalMs
    return Math.min(this.intervalMs * Math.pow(BACKOFF_MULTIPLIER, this.failures), MAX_BACKOFF)
  }

  protected clearRefreshTimers(worktreeId?: string): void {
    if (worktreeId) {
      for (const timer of this.refreshTimers.get(worktreeId) ?? []) clearTimeout(timer)
      this.refreshTimers.delete(worktreeId)
      return
    }
    for (const timers of this.refreshTimers.values()) {
      for (const timer of timers) clearTimeout(timer)
    }
    this.refreshTimers.clear()
  }}
