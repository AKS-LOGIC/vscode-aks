import type { PRReactionContent } from "../../../webview-ui/agent-manager/pr/pr-types"



export interface ImportFromBranchIn {
  type: "agentManager.importFromBranch"
  projectId?: string
  branch: string
}

export interface ImportFromPRIn {
  type: "agentManager.importFromPR"
  projectId?: string
  url: string
}

export interface RequestWorktreeDiffIn {
  type: "agentManager.requestWorktreeDiff"
  projectId?: string
  sessionId: string
  scope?: string
}

export interface ApplyWorktreeDiffIn {
  type: "agentManager.applyWorktreeDiff"
  projectId?: string
  worktreeId: string
  selectedFiles?: string[]
}

export interface RequestWorktreeDiffFileIn {
  type: "agentManager.requestWorktreeDiffFile"
  projectId?: string
  sessionId: string
  file: string
  scope?: string
  /** Active session for the session scope (ctx alone is a worktree/local id). */
  diffSessionId?: string
}

export interface StartDiffWatchIn {
  type: "agentManager.startDiffWatch"
  projectId?: string
  sessionId: string
  scope?: string
  /** Active session for the session scope (ctx alone is a worktree/local id). */
  diffSessionId?: string
}

export interface StopDiffWatchIn {
  type: "agentManager.stopDiffWatch"
  projectId?: string
}

export interface RevertWorktreeFileIn {
  type: "agentManager.revertWorktreeFile"
  projectId?: string
  sessionId: string
  file: string
  scope?: string
}

export interface RequestDiffBranchesIn {
  type: "agentManager.requestDiffBranches"
  projectId?: string
  sessionId: string
  scope?: string
}

export interface SetDiffBaseBranchIn {
  type: "agentManager.setDiffBaseBranch"
  projectId?: string
  sessionId: string
  scope?: string
  branch?: string
}

export interface RefreshPRIn {
  type: "agentManager.refreshPR"
  projectId?: string
  worktreeId: string
}

export interface OpenPRIn {
  type: "agentManager.openPR"
  projectId?: string
  worktreeId: string
  url?: string
}

export interface CommentActionIn {
  type: "agentManager.resolveComment" | "agentManager.unresolveComment"
  projectId?: string
  worktreeId: string
  threadId: string
}

export interface CommentReactionIn {
  type: "agentManager.commentReaction"
  projectId?: string
  worktreeId: string
  commentId: string
  reaction: PRReactionContent
  add: boolean
}

export interface OpenSessionsIn {
  type: "agentManager.openSessions"
  sessionIDs: string[]
}

export interface VisibleSessionIn {
  type: "agentManager.visibleSession"
  sessionID: string | null
}

export interface OpenFileIn {
  type: "agentManager.openFile"
  sessionId: string
  filePath: string
  line?: number
  column?: number
}

export interface RequestDocumentIn {
  type: "agentManager.requestDocument"
  sessionId: string
  file: string
  contextKey?: string
}

// Pass-through messages intercepted for side effects
export interface GenericOpenFileIn {
  type: "openFile"
  filePath: string
  line?: number
  column?: number
  sessionID?: string
}

export interface PreviewImageIn {
  type: "previewImage"
  dataUrl: string
  filename: string
}

export interface SaveImageIn {
  type: "saveImage"
  dataUrl: string
  filename: string
}

export interface LoadMessagesIn {
  type: "loadMessages"
  sessionID: string
  mode?: "replace" | "prepend" | "focus"
  focus?: boolean
  before?: string
  limit?: number
}

export interface FileSourceIn {
  type: "file"
  path: string
  text: {
    value: string
    start: number
    end: number
  }
}