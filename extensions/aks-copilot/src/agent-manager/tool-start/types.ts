import type { WorktreeStateManager } from "../WorktreeStateManager"
import type { CreateWorktreeResult } from "../WorktreeManager"
import type { aks_copilot_client, Session } from "@aks-copilot/sdk/v2/client"
import type { PanelContext } from "../host"
import { type CreationBoot } from "../provider-lifecycle"
import { Timing } from "../creation-timing"



export const LABEL_MAX = 28
export const PREFIX = new Set(["feat", "fix", "chore", "bug", "issue", "task", "branch"])

export interface ToolTask {
  prompt?: string
  name?: string
  branchName?: string
  model?: { providerID: string; modelID: string }
  variant?: string
}

export interface ToolRequest {
  requestID: string
  projectId?: string
  sessionID?: string
  directory?: string
  sandboxInheritanceToken?: string
  mode: "worktree" | "local"
  worktreeID?: string
  versions?: boolean
  tasks: ToolTask[]
}

export interface ToolSource {
  sessionID?: string
  sandboxInheritanceToken?: string
}

export interface WorktreeCreated {
  worktree: ReturnType<WorktreeStateManager["addWorktree"]>
  result: CreateWorktreeResult
}

export interface ToolDeps {
  getClient: () => aks_copilot_client
  getRoot: () => string | undefined
  getState: () => WorktreeStateManager | undefined
  getPanel: () => PanelContext | undefined
  openPanel: (preserveFocus?: boolean) => void
  waitReady: (context: string) => Promise<void>
  createWorktree: (opts: {
    groupId?: string
    branchName?: string
    name?: string
    label?: string
  }) => Promise<WorktreeCreated | null>
  claimRequest?: (requestID: string) => boolean
  cleanupWorktree: (wid: string, dir: string) => Promise<void>
  hasScript: () => boolean
  setup: (dir: string, branch?: string, id?: string, early?: () => Promise<void>) => Promise<void>
  createSessionInWorktree: (
    dir: string,
    branch: string,
    id?: string,
    source?: ToolSource,
    boot?: CreationBoot,
    timing?: Timing,
  ) => Promise<Session | null>
  sessionMetadata: (client: aks_copilot_client, dir: string) => Promise<Record<string, unknown>>
  registerWorktreeSession: (sid: string, dir: string) => void
  notifyReady: (sid: string, result: CreateWorktreeResult, wid?: string) => void
  push: () => void
  post: (msg: unknown) => void
  capture: (event: string, props?: Record<string, unknown>) => void
  log: (...args: unknown[]) => void
  error: (msg: string) => void
}