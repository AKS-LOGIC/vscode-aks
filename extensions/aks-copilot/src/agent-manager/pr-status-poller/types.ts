import type { Worktree } from "../WorktreeStateManager"
import type { PRMergeMethod, PRStatus } from "../types"
import type { Semaphore } from "../semaphore"



export interface PRStatusPollerOptions {
  getWorktrees: () => Worktree[]
  getWorkspaceRoot: () => string | undefined
  onStatus: (
    worktreeId: string,
    pr: PRStatus | null,
    error?: "gh_missing" | "gh_auth" | "fetch_failed",
    branch?: string,
  ) => void
  log: (...args: unknown[]) => void
  intervalMs?: number
  /** Shared concurrency gate for child process spawning. */
  semaphore?: Semaphore
  getBranch?: (worktree: Worktree) => Promise<string | undefined>
  getPRMergeMethod?: (repo: string) => PRMergeMethod | undefined
  /** True for worktrees the health reconcile says cannot answer (absent, unregistered, unavailable). */
  isUnhealthy?: (worktreeId: string) => boolean
}

export interface RepoInfo {
  owner: string
  name: string
  root: string
  methods: PRMergeMethod[]
  autoAllowed: boolean
  canWrite: boolean
}

export const GH_PROBE_TTL = 300_000 // 5 minutes — gh installation state rarely changes at runtime
export const GH_PROBE_FAILURE_TTL = 30_000 // 30 seconds — retry faster after a failed probe
export const MAX_BACKOFF = 120_000 // 2 minutes — cap for exponential backoff on repeated errors
export const BACKOFF_MULTIPLIER = 2
export const PR_LOOKUP_TTL = 10_000 // 10 seconds — short TTL; only the active worktree polls so this stays cheap
export const FULL_SYNC_INTERVAL = 120_000 // 2 minutes — periodic sync of ALL worktrees (badges stay fresh)
export const FULL_SYNC_CONCURRENCY = 3

export const BASE_JSON_FIELDS =
  "id,number,title,body,url,state,isDraft,reviewDecision,additions,deletions,changedFiles,headRefName,baseRefOid,headRefOid,mergeCommit,author,createdAt"
export const PR_JSON_FIELDS = `${BASE_JSON_FIELDS},statusCheckRollup,reviewRequests,reviews,mergeable,mergeStateStatus,autoMergeRequest`
