import type { ExecFileOptionsWithStringEncoding } from "child_process"
import { existsSync } from "fs"
import type { Worktree } from "./WorktreeStateManager"
import type { PRMergeMethod, PRStatus, PRCheck, PRReviewer, PRTimelineItem } from "./types"
import { execWithShellEnv } from "./shell-env"
import { execGhRead } from "./gh"
import { classifyPRError, type PRErrorKind } from "./git-import"
import { BUDGET, isTimeout } from "./command-budget"
import { Quarantine } from "./quarantine"
import type { Semaphore } from "./semaphore"
import {
  parsePRResult,
  checkStatus,
  signature,
  formatCheckDuration,
  parseComments,
  parseReviewers,
  related,
  summarize,
} from "./pr/am-pr-utils"
import { TIMELINE_QUERY, parseTimeline } from "./pr/timeline"
import { seed } from "./pr/am-pr-seed"
import type { SeedHost, Seeds } from "./pr/am-pr-seed"
import type { PRResult, GhThread, GhReviewRequest, GhReview, GhTimelineItem } from "./pr/am-pr-types"
import { withContext } from "./pr/pr-comment-context"
import { oid } from "../shared/pr-comment-preview"
import type { PRStatusPollerOptions, RepoInfo } from "./pr-status-poller/types"
import { advance, threads, settled, parseConversationPayload, mergeStatus } from "./pr-status-poller/helpers"
import { PollerApi } from "./pr-status-poller/api"
import { PollerWork } from "./pr-status-poller/work"
export { advance, threads, settled, parseConversationPayload, mergeStatus } from "./pr-status-poller/helpers"
export type { PRStatusPollerOptions, RepoInfo } from "./pr-status-poller/types"
import { GH_PROBE_TTL, GH_PROBE_FAILURE_TTL, MAX_BACKOFF, BACKOFF_MULTIPLIER, PR_LOOKUP_TTL, FULL_SYNC_INTERVAL, FULL_SYNC_CONCURRENCY } from "./pr-status-poller/types"
export { GH_PROBE_TTL, GH_PROBE_FAILURE_TTL, MAX_BACKOFF, BACKOFF_MULTIPLIER, PR_LOOKUP_TTL, FULL_SYNC_INTERVAL, FULL_SYNC_CONCURRENCY } from "./pr-status-poller/types" // max parallel gh processes during a full sync (caps the burst)

export class PRStatusPoller extends PollerWork {

  constructor(options: PRStatusPollerOptions) { super(options);
    this.intervalMs = options.intervalMs ?? 15_000
    this.semaphore = options.semaphore
  }

  setEnabled(enabled: boolean): void {
    if (enabled) {
      if (this.active) return
      this.start()
      return
    }
    this.stop()
  }

  /** Pause/resume polling based on panel visibility. */
  setVisible(visible: boolean): void {
    if (this.visible === visible) return
    this.visible = visible
    if (!this.active) return
    if (visible) {
      // Resume — expire all PR caches and fetch all worktrees once to catch up,
      // then resume the normal active-only poll cycle.
      if (this.timer) clearTimeout(this.timer)
      this.timer = undefined
      this.prCache.clear()
      this.lastHash.clear()
      this.lastFullSync = 0
      void this.poll()
      return
    }
    // Pause — cancel pending timer
    if (this.timer) {
      clearTimeout(this.timer)
      this.timer = undefined
    }
    this.clearRefreshTimers()
  }

  stop(): void {
    this.generation++
    this.active = false
    if (this.timer) {
      clearTimeout(this.timer)
      this.timer = undefined
    }
    this.busy = false
    this.lastHash.clear()
    this.lastError = undefined
    this.failures = 0
    this.ghAvailable = undefined
    this.ghProbeTime = 0
    this.rich = true
    this.cachedRepo = undefined
    this.repoRequest = undefined
    this.prCache.clear()
    this.avatars.clear()
    this.resolvedAvatars.clear()
    this.lastFullSync = 0
    this.quarantine.reset()
    this.clearRefreshTimers()
  }

  /**
   * Worktrees currently skipped because they kept failing. Reported by the diagnostics command.
   *
   * Reads with `peek` so generating a report does not release the quarantines it is reporting.
   */
  paused(): string[] {
    return this.options
      .getWorktrees()
      .map((wt) => wt.id)
      .filter((id) => this.quarantine.peek(id))
  }

  /** Force-refresh a specific worktree immediately, bypassing the PR cache. */
  refresh(worktreeId: string, settle = false): void {
    this.clearRefreshTimers(worktreeId)
    const wt = this.options.getWorktrees().find((w) => w.id === worktreeId)
    if (wt) this.prCache.delete(this.key(wt.branch, wt.path))
    this.lastHash.delete(worktreeId)
    // An explicit refresh outranks a quarantine: the user asked for this one now.
    this.quarantine.clear(worktreeId)
    if (!this.active) return
    const generation = this.generation
    void this.fetchOne(worktreeId, generation, true).catch(() => undefined)
    if (!settle || !this.visible) return
    const delays = [2_000, 8_000]
    this.refreshTimers.set(
      worktreeId,
      delays.map((delay) =>
        setTimeout(() => {
          if (!this.active || !this.visible || this.stale(generation)) return
          const current = this.options.getWorktrees().find((w) => w.id === worktreeId)
          if (current) this.prCache.delete(this.key(current.branch, current.path))
          this.lastHash.delete(worktreeId)
          void this.fetchOne(worktreeId, generation, true).catch(() => undefined)
        }, delay),
      ),
    )
  }

  setActiveWorktreeId(id: string | undefined): void {
    const prev = this.activeWorktreeId
    this.activeWorktreeId = id
    // When switching to a different worktree, fetch it immediately so the
    // badge updates without waiting for the next poll cycle.
    if (id && id !== prev && this.active) void this.fetchOne(id)
  }

  private start(): void {
    this.stop()
    this.active = true
    // Don't override this.visible — it may already be set to false by
    // setVisible() before setEnabled(true) is called.
    void this.poll()
  }

}
