import type { PRReactionContent } from "../../../../../src/webview-shared/pr-types.ts"
import type { ModelAllocation, ReviewCommentEntry } from "../../../../../src/webview-shared/agent-manager.ts"
import type { FileAttachment } from "../parts"

export interface DocumentRequestMessage {
  type: "document.request"
  sessionId?: string
  file: string
  contextKey?: string
}

export interface DocumentOpenFileMessage {
  type: "document.openFile"
  file: string
  line?: number
  column?: number
}

export interface DocumentCloseMessage {
  type: "document.close"
}

export interface DocumentSendCommentsMessage {
  type: "document.sendComments"
  comments: ReviewCommentEntry[]
  autoSend?: boolean
}

// Create multiple worktree sessions for the same prompt (multi-version mode)
export interface CreateMultiVersionRequest {
  type: "agentManager.createMultiVersion"
  projectId?: string
  text?: string
  // When set, the first prompt runs this server command instead of `text`.
  command?: string
  arguments?: string
  name?: string
  versions: number
  providerID?: string
  modelID?: string
  agent?: string
  files?: FileAttachment[]
  baseBranch?: string
  branchName?: string
  // Per-version model allocations for multi-model comparison mode.
  // When set, each entry expands to `count` versions with that model.
  // Overrides `versions`, `providerID`, and `modelID`.
  variant?: string
  modelAllocations?: ModelAllocation[]
  // When set, start each created worktree session with the sandbox override
  // reconciled to this state. Only sent when sandbox controls are available.
  sandbox?: boolean
}

// Persist tab order for a context (worktree ID or "local")
export interface SetTabOrderRequest {
  type: "agentManager.setTabOrder"
  key: string
  order: string[]
}

// Persist pinned session tabs for a context (worktree ID or "local"), in pin order
export interface SetPinnedTabsRequest {
  type: "agentManager.setPinnedTabs"
  key: string
  ids: string[]
}

// Persist sidebar worktree order
export interface SetWorktreeOrderRequest {
  type: "agentManager.setWorktreeOrder"
  projectId?: string
  order: string[]
}

// Persist sessions collapsed state
export interface SetSessionsCollapsedRequest {
  type: "agentManager.setSessionsCollapsed"
  projectId?: string
  collapsed: boolean
}

// Persist sidebar collapsed state
export interface SetSidebarCollapsedRequest {
  type: "agentManager.setSidebarCollapsed"
  collapsed: boolean
}

export interface RequestCaffeinationMessage {
  type: "agentManager.requestCaffeination"
}

export interface SetCaffeinationRequest {
  type: "agentManager.setCaffeination"
  enabled: boolean
}

// Persist review diff style preference
export interface SetReviewDiffStyleRequest {
  type: "agentManager.setReviewDiffStyle"
  style: "unified" | "split"
}

// Persist Markdown render preference in diff viewers
export interface SetReviewMarkdownRenderRequest {
  type: "agentManager.setReviewMarkdownRender"
  render: boolean
}

export interface RequestBranchesMessage {
  type: "agentManager.requestBranches"
  projectId?: string
}

export interface ImportFromBranchRequest {
  type: "agentManager.importFromBranch"
  projectId?: string
  branch: string
}

export interface ImportFromPRRequest {
  type: "agentManager.importFromPR"
  projectId?: string
  url: string
}

// Agent Manager: Request one-shot diff fetch (webview → extension)
export interface RequestWorktreeDiffMessage {
  type: "agentManager.requestWorktreeDiff"
  projectId?: string
  sessionId: string
  scope?: string
}

export interface RequestWorktreeDiffFileMessage {
  type: "agentManager.requestWorktreeDiffFile"
  projectId?: string
  sessionId: string
  file: string
  scope?: string
}

// Agent Manager: Start polling for live diff updates (webview → extension)
export interface StartDiffWatchMessage {
  type: "agentManager.startDiffWatch"
  projectId?: string
  sessionId: string
  scope?: string
}

// Agent Manager: Stop polling for diff updates (webview → extension)
export interface StopDiffWatchMessage {
  type: "agentManager.stopDiffWatch"
  projectId?: string
}

// Agent Manager: Request branch picker data for a diff context (webview → extension)
export interface RequestDiffBranchesMessage {
  type: "agentManager.requestDiffBranches"
  projectId?: string
  sessionId: string
  scope?: string
}

// Agent Manager: Set or clear the base branch override for a diff context (webview → extension)
export interface SetDiffBaseBranchMessage {
  type: "agentManager.setDiffBaseBranch"
  projectId?: string
  sessionId: string
  scope?: string
  branch?: string
}

// Agent Manager: PR messages (webview → extension)
export interface RefreshPRMessage {
  type: "agentManager.refreshPR"
  projectId?: string
  worktreeId: string
}

export interface OpenPRMessage {
  type: "agentManager.openPR"
  projectId?: string
  worktreeId: string
  url?: string
}

export interface CommentActionMessage {
  type: "agentManager.resolveComment" | "agentManager.unresolveComment"
  projectId?: string
  worktreeId: string
  threadId: string
}

export interface CommentReactionMessage {
  type: "agentManager.commentReaction"
  projectId?: string
  worktreeId: string
  commentId: string
  reaction: PRReactionContent
  add: boolean
}

export interface ApplyWorktreeDiffMessage {
  type: "agentManager.applyWorktreeDiff"
  projectId?: string
  worktreeId: string
  selectedFiles?: string[]
}

// Agent Manager: Revert a single file in a worktree (webview → extension)
export interface RevertWorktreeFileMessage {
  type: "agentManager.revertWorktreeFile"
  sessionId: string
  file: string
  scope?: string
}

// Variant persistence (webview → extension)
export interface PersistVariantRequest {
  type: "persistVariant"
  key: string
  value: string
}

// Request stored variants from extension (webview → extension)
export interface RequestVariantsMessage {
  type: "requestVariants"
}
