import type { aks_copilot_client } from "@aks-copilot/sdk/v2/client"
import type { ManagedSession, WorktreeStateManager } from "../WorktreeStateManager"
import type { LocalStats, WorktreeStats } from "../GitStatsPoller"
import type { PRStatus } from "../types"



export type Activity = "idle" | "busy" | "retry" | "offline"
export type FilterState = Activity | "waiting"
export type FailureCode =
  | "cross_workspace"
  | "host_error"
  | "stale_session"
  | "unavailable_session"
  | "unknown_section"
  | "unknown_session"
  | "workspace_unavailable"

export interface OverviewFilter {
  sectionIDs?: string[]
  states?: FilterState[]
}

export interface SessionSummary {
  id: string
  name: string
  activity: Activity
  attention?: Array<"permission" | "question">
}

export interface GitSummary {
  additions: number
  deletions: number
  ahead: number
  behind: number
}

export interface PullRequestSummary {
  number: number
  state: "open" | "draft" | "merged" | "closed"
  checks: "success" | "failure" | "pending" | "none"
  review?: "approved" | "changes_requested" | "pending"
  unresolvedComments?: number
}

export interface WorktreeSummary {
  id: string
  name: string
  branch: string
  session?: SessionSummary
  sessions?: SessionSummary[]
  git?: GitSummary
  pullRequest?: PullRequestSummary
}

export interface Overview {
  sections: Array<{ id: string; name: string; worktrees: WorktreeSummary[] }>
  ungrouped: WorktreeSummary[]
  local?: { branch?: string; sessions: SessionSummary[]; git?: GitSummary }
}

export class OrchestrationError extends Error {
  constructor(
    readonly code: FailureCode,
    message: string,
  ) {
    super(message)
  }
}

export interface OverviewInput {
  client: aks_copilot_client
  root: string
  state: WorktreeStateManager
  titles: Map<string, string>
  filter?: OverviewFilter
  stats: { worktrees: WorktreeStats[]; local?: LocalStats }
  prs: Map<string, PRStatus>
}

export interface Target {
  client: aks_copilot_client
  root: string
  state: WorktreeStateManager
  sessionID: string
  managed?: ManagedSession
  directory?: string
}

export interface Located {
  dir: string
  name: string
}