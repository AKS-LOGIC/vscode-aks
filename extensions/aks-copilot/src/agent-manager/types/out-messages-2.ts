import type { BrowserFeedbackData } from "../../shared/browser-feedback"
import type { BranchListItem, WorktreeSetupErrorCode } from "../git-import"
import type { ApplyConflict } from "../GitOps"
import type { PRStatus, PRReactionContent } from "../../../webview-ui/agent-manager/pr/pr-types"
import type { BrowserElement } from "../../services/browser-automation"
import type { RunStatus } from "../run/manager"
import type { ApplyDiffStatus, WorktreeDiffEntry } from "../types"



export interface MultiVersionProgressMessage {
  type: "agentManager.multiVersionProgress"
  /** Owning project; absent in single-project mode. */
  projectId?: string
  status: "creating" | "done"
  total: number
  completed: number
  groupId?: string
}

export interface SetSessionModelMessage {
  type: "agentManager.setSessionModel"
  /** Owning project; absent in single-project mode. */
  projectId?: string
  sessionId: string
  providerID: string
  modelID: string
}

export interface SendInitialMessage {
  type: "agentManager.sendInitialMessage"
  /** Owning project; absent in single-project mode. */
  projectId?: string
  sessionId: string
  worktreeId: string
  text?: string
  /** When set, run a slash command instead of sending the text as a prompt. */
  command?: string
  arguments?: string
  providerID?: string
  modelID?: string
  agent?: string
  variant?: string
  files?: Array<{ mime: string; url: string }>
  browserFeedback?: BrowserFeedbackData
}

export interface BranchesMessage {
  type: "agentManager.branches"
  projectId?: string
  branches: (BranchListItem & { isCheckedOut?: boolean })[]
  defaultBranch: string
}

export interface ImportResultMessage {
  type: "agentManager.importResult"
  projectId?: string
  success: boolean
  message: string
  errorCode?: WorktreeSetupErrorCode
}

export interface KeybindingsMessage {
  type: "agentManager.keybindings"
  bindings: Record<string, string>
}

export interface RepoInfoMessage {
  type: "agentManager.repoInfo"
  branch: string
  defaultBranch?: string
  projectId?: string
}

export interface ApplyWorktreeDiffResultMessage {
  type: "agentManager.applyWorktreeDiffResult"
  projectId?: string
  worktreeId: string
  status: ApplyDiffStatus
  message: string
  conflicts?: ApplyConflict[]
}

export interface WorktreeDiffLoadingMessage {
  type: "agentManager.worktreeDiffLoading"
  projectId?: string
  sessionId: string
  loading: boolean
  reset?: boolean
}

/** Source-level notice for a diff context (e.g. snapshots disabled). */
export interface WorktreeDiffNoticeMessage {
  type: "agentManager.worktreeDiffNotice"
  projectId?: string
  sessionId: string
  notice?: string
}

export interface WorktreeDiffMessage {
  type: "agentManager.worktreeDiff"
  projectId?: string
  sessionId: string
  diffs: WorktreeDiffEntry[]
}

export interface WorktreeDiffFileMessage {
  type: "agentManager.worktreeDiffFile"
  projectId?: string
  sessionId: string
  file: string
  diff: WorktreeDiffEntry | null
}

export interface DocumentMessage {
  type: "agentManager.document"
  sessionId: string
  contextKey?: string
  file: string
  requestedFile?: string
  content?: string
  kind?: "text" | "image"
  mime?: string
  data?: string
  error?: string
}

export interface RevertWorktreeFileResultMessage {
  type: "agentManager.revertWorktreeFileResult"
  projectId?: string
  sessionId: string
  file: string
  status: "success" | "error"
  message: string
}

/** Branch picker data for a context's diff directory. */
export interface DiffBranchesMessage {
  type: "agentManager.diffBranches"
  projectId?: string
  sessionId: string
  branches: BranchListItem[]
  defaultBranch: string
  autoBase?: string
  currentBase?: string
  isAuto: boolean
  currentBranch?: string
}

export interface PRStatusOutMessage {
  type: "agentManager.prStatus"
  /** Owning project; absent in single-project mode. */
  projectId?: string
  worktreeId: string
  pr: PRStatus | null
  error?: "gh_missing" | "gh_auth" | "fetch_failed"
}

export interface PRErrorOutMessage {
  type: "agentManager.prError"
  projectId?: string
  error: "gh_missing" | "gh_auth" | "fetch_failed"
}

export interface CommentActionResultMessage {
  type: "agentManager.resolveCommentResult" | "agentManager.unresolveCommentResult"
  projectId?: string
  worktreeId: string
  threadId: string
  success: boolean
  error?: string
}

export interface CommentReactionResultMessage {
  type: "agentManager.commentReactionResult"
  projectId?: string
  worktreeId: string
  commentId: string
  reaction: PRReactionContent
  add: boolean
  success: boolean
  error?: string
}

export interface ActionOutMessage {
  type: "action"
  action: string
}

export interface BrowserStateMessage {
  type: "agentManager.browserState"
  browserId: string
  projectId?: string
  sessionId: string
  navigation?: number
  status: "starting" | "ready" | "loading" | "error" | "closed"
  inspecting?: boolean
  url?: string
  title?: string
  errors: number
  logs?: string[]
  error?: string
  frameError?: string
}

export interface BrowserInspectionMessage {
  type: "agentManager.browserInspection"
  error?: string
  requestId: string
  projectId?: string
  sessionId: string
  url?: string
  title?: string
  element?: BrowserElement
  logs: string[]
  hover?: boolean
}

export interface BrowserDevtoolsMessage {
  type: "agentManager.browserDevtools"
  browserId: string
  projectId?: string
  sessionId: string
  url: string
}

export interface RunStatusMessage extends RunStatus {
  type: "agentManager.runStatus"
  /** Owning project for this status. Absent in legacy single-project mode. */
  projectId?: string
}