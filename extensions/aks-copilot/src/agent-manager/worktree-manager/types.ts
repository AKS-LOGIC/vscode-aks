import * as path from "path"



/** Why a directory under `.kilo/worktrees/` could not be used as a worktree. */
export type WorktreeProbeReason =
  /** No `.git` file — a directory that outlived its worktree, e.g. holding only `.aks-copilot-dev/`. */
  | "leftover"
  /** Has a `.git` file but git does not track the path. */
  | "unregistered"
  /** A pool slot, not a user worktree. */
  | "pooled"
  /** git could not answer for this path. */
  | "probe-failed"

export type WorktreeProbe = { ok: true; info: WorktreeInfo } | { ok: false; path: string; reason: WorktreeProbeReason }

export interface WorktreeInfo {
  branch: string
  path: string
  /** Bare branch name (e.g. "main"), without remote prefix. */
  parentBranch: string
  /** Remote name (e.g. "origin"). */
  remote?: string
  createdAt: number
  sessionId?: string
}

export type StartPointSource = "remote" | "local-tracking" | "local-branch" | "fallback"

export interface StartPointResult {
  ref: string
  /** Bare branch name (e.g. "main"), without remote prefix. */
  branch: string
  /** Remote name (e.g. "origin") when the start point came from a remote. */
  remote?: string
  source: StartPointSource
  warning?: string
}

export type WorktreeProgressStep = "syncing" | "verifying" | "fetching" | "creating"

export interface CreateWorktreeResult {
  branch: string
  path: string
  /** Bare branch name (e.g. "main"), without remote prefix. */
  parentBranch: string
  /** Remote name (e.g. "origin"). */
  remote?: string
  startPointSource: StartPointSource
  startPointWarning?: string
}

export interface Metadata {
  sessionId: string
  parentBranch?: string
  remote?: string
  pooled?: boolean
  owner?: number
  baseRef?: string
  baseOid?: string
}