import type { PRReviewCommentData } from "../../../../../src/shared/review-comments"
import type { ReviewCommentEntry } from "../../../../../src/webview-shared/agent-manager.ts"
import type { PermissionFileDiff } from "../permissions"

// Enhance prompt request (webview → extension)
export interface EnhancePromptRequest {
  type: "enhancePrompt"
  text: string
  requestId: string
}

// Open the standalone changes viewer tab from the sidebar
export interface OpenChangesRequest {
  type: "openChanges"
  /**
   * When set, opens the viewer scoped to a single turn (identified by the
   * user message ID). The source picker is hidden and polling is disabled
   * for this mode.
   */
  turnId?: string
}

// Open diff virtual (permission diff) in the lightweight diff virtual panel
export interface OpenDiffVirtualRequest {
  type: "openDiffVirtual"
  diff: PermissionFileDiff
  initialDiffStyle: "unified" | "split"
}

export interface OpenPRCommentRequest {
  type: "openPRComment"
  comment: PRReviewCommentData
  content: string
  sessionID?: string
}

export interface DiffViewerSendCommentsRequest {
  type: "diffViewer.sendComments"
  comments: ReviewCommentEntry[]
  autoSend: boolean
}

export interface DiffViewerSetDiffStyleRequest {
  type: "diffViewer.setDiffStyle"
  style: "unified" | "split"
}

export interface DiffViewerSetMarkdownRenderRequest {
  type: "diffViewer.setMarkdownRender"
  render: boolean
}

export interface DiffViewerRevertFileRequest {
  type: "diffViewer.revertFile"
  file: string
}

export interface DiffViewerRequestFileRequest {
  type: "diffViewer.requestFile"
  file: string
}

export interface DiffViewerCloseRequest {
  type: "diffViewer.close"
}

export interface DiffViewerRequestBranchesRequest {
  type: "diffViewer.requestBranches"
}

/**
 * Override the workspace source's base branch. Pass `branch: undefined` to
 * clear the override and fall back to the auto-resolved base.
 */
export interface DiffViewerSetBaseBranchRequest {
  type: "diffViewer.setBaseBranch"
  branch: string | undefined
}

export interface DiffVirtualSetMarkdownRenderRequest {
  type: "diffVirtual.setMarkdownRender"
  render: boolean
}

export interface DiffVirtualSetDiffStyleRequest {
  type: "diffVirtual.setDiffStyle"
  style: "unified" | "split"
}

export interface RetryConnectionRequest {
  type: "retryConnection"
}

export interface ReloadRequest {
  type: "reload"
}

// Open a sub-agent session in a read-only editor panel
export interface OpenSubAgentViewerRequest {
  type: "openSubAgentViewer"
  sessionID: string
  title?: string
  parentSessionID?: string
}

// Preview an image attachment in VS Code's built-in image viewer
export interface PreviewImageRequest {
  type: "previewImage"
  dataUrl: string
  filename: string
}

export interface SaveImageRequest {
  type: "saveImage"
  dataUrl: string
  filename: string
}

// Set default base branch (webview → extension)
export interface SetDefaultBaseBranchRequest {
  type: "agentManager.setDefaultBaseBranch"
  projectId?: string
  branch?: string
}

// Report all open session IDs to extension for heartbeat (webview → extension)
export interface AgentManagerOpenSessionsMessage {
  type: "agentManager.openSessions"
  sessionIDs: string[]
}

// Report open local sidebar/editor-tab session IDs without creating new provider connections.
export interface SidebarOpenSessionsMessage {
  type: "sidebar.openSessions"
  sessionIDs: string[]
}

export interface AgentManagerVisibleSessionMessage {
  type: "agentManager.visibleSession"
  sessionID: string | null
}

export interface AgentManagerBrowserRequestMessage {
  type:
    | "agentManager.browser.open"
    | "agentManager.browser.refresh"
    | "agentManager.browser.close"
    | "agentManager.browser.state"
    | "agentManager.browser.inspect"
    | "agentManager.browser.input"
    | "agentManager.browser.devtools"
  sessionId: string
  projectId?: string
  url?: string
  requestId?: string
  x?: number
  y?: number
  width?: number
  height?: number
  hover?: boolean
  click?: boolean
  theme?: "dark" | "light"
}
