import { type Worktree } from "../WorktreeStateManager"
import { type DiffStats, type GitStatsSource } from "../git-stats-snapshot"
import type { GitOps } from "../GitOps"
import type { Semaphore } from "../semaphore"



export interface WorktreeStats {
  worktreeId: string
  files: number
  additions: number
  deletions: number
  ahead: number
  behind: number
}

export interface LocalStats {
  branch: string
  files: number
  additions: number
  deletions: number
  ahead: number
  behind: number
}

export interface WorktreePresence {
  worktreeId: string
  missing: boolean
  /**
   * Why the worktree is missing, so the UI can say something true. `absent` means the directory is
   * gone; `unregistered` means it is still on disk but git no longer tracks it, which is a different
   * problem with a different fix.
   */
  reason?: "absent" | "unregistered"
  /** Current branch from `git worktree list`, if available. */
  branch?: string
}

export interface WorktreePresenceResult {
  worktrees: WorktreePresence[]
  degraded: boolean
}

export interface GitStatsPollerOptions {
  getWorktrees: () => Worktree[]
  getWorkspaceRoot: () => string | undefined
  getHotWorktreeIds?: () => Set<string>
  /** Override the real Git source in scheduler and failure-path tests. */
  source?: GitStatsSource
  git: GitOps
  onStats: (stats: WorktreeStats[]) => void
  onLocalStats: (stats: LocalStats) => void
  onWorktreePresence?: (result: WorktreePresenceResult) => void
  log: (...args: unknown[]) => void
  intervalMs?: number
  /** Shared concurrency gate for child process spawning. */
  semaphore?: Semaphore
  hiddenIntervalMs?: number
  dormantIntervalMs?: number
  /** True for worktrees the health reconcile says cannot answer; they are skipped, not measured. */
  isUnhealthy?: (worktreeId: string) => boolean
}

export interface CachedStats {
  base: string
  baseOID?: string
  head: string
  fingerprint: string
  diff: DiffStats
  dirty: boolean
  clean: number
  ahead: { ahead: number; behind: number }
}