import type { SidebarTarget } from "../project/route"
import * as path from "path"
import { type MigrationResult } from "../constants"



/** Accept a persisted sidebar target only when its shape matches a known kind. */
export function validTarget(value: unknown): SidebarTarget | undefined {
  if (!value || typeof value !== "object") return undefined
  const target = value as Record<string, unknown>
  if (typeof target.projectId !== "string") return undefined
  if (target.kind === "local") return { projectId: target.projectId, kind: "local" }
  if (target.kind === "worktree" && typeof target.worktreeId === "string") {
    return { projectId: target.projectId, kind: "worktree", worktreeId: target.worktreeId }
  }
  if (target.kind === "session" && typeof target.sessionId === "string") {
    return { projectId: target.projectId, kind: "session", sessionId: target.sessionId }
  }
  return undefined
}

export interface Worktree {
  id: string
  branch: string
  path: string
  /** Bare branch name (e.g. "main"), without remote prefix. */
  parentBranch: string
  /** Remote name (e.g. "origin"). When set, diffs compare against `${remote}/${parentBranch}`. */
  remote?: string
  createdAt: string
  /** Shared identifier for worktrees created together via multi-version mode. */
  groupId?: string
  /** User-provided display name for the worktree. */
  label?: string
  /** Cached PR number for instant badge display on reload. */
  prNumber?: number
  /** Cached PR URL for instant badge display on reload. */
  prUrl?: string
  /** Cached PR state for correct badge color on reload (open/merged/closed/draft). */
  prState?: string
  /** Original branch created with the worktree, used for cleanup after a manual branch change. */
  originalBranch?: string
  /** Whether Agent Manager created and may safely clean up this branch. Undefined preserves legacy behavior. */
  branchOwned?: boolean
  /** Initial session whose prompts may name this placeholder branch once. */
  autoNameSessionId?: string
  /** Number of prompts observed for the armed session; bounds rename attempts. */
  autoNamePromptCount?: number
  /** Section this worktree belongs to, or undefined for ungrouped. */
  sectionId?: string
}

export interface Section {
  id: string
  name: string
  /** Color label (e.g. "Red", "Blue") mapped to VS Code theme CSS vars at render time, or null for default. */
  color: string | null
  /** Position among sections. Ungrouped worktrees are always rendered above sections. */
  order: number
  collapsed: boolean
}

/**
 * Construct the remote-prefixed ref for diff comparisons.
 * Returns `${remote}/${branch}` when a remote is known, otherwise the bare branch.
 * This mirrors Superset's pattern of always diffing against the remote tracking ref.
 */
export function remoteRef(wt: Pick<Worktree, "parentBranch" | "remote">): string {
  return wt.remote ? `${wt.remote}/${wt.parentBranch}` : wt.parentBranch
}

export interface ManagedSession {
  id: string
  worktreeId: string | null
  createdAt: string
}

export interface StateFile {
  worktrees: Record<string, Omit<Worktree, "id">>
  sessions: Record<string, Omit<ManagedSession, "id">>
  closedSessions?: Record<string, string | null>
  sections?: Record<string, Omit<Section, "id">>
  tabOrder?: Record<string, string[]>
  pinnedTabs?: Record<string, string[]>
  worktreeOrder?: string[]
  sessionsCollapsed?: boolean
  sidebarCollapsed?: boolean
  reviewDiffStyle?: "unified" | "split"
  defaultBaseBranch?: string
  activeTarget?: SidebarTarget
}

export type StateLoadStatus = "loaded" | "missing" | "failed"

export interface StateLoadResult extends MigrationResult {
  status: StateLoadStatus
}