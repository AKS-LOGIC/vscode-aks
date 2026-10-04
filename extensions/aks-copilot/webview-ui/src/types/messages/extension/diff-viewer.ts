import type { DiffSourceCapabilities, DiffSourceDescriptor } from "../../../../../src/diff/sources/types"
import type { PRComment } from "../../../../../src/webview-shared/pr-types.ts"
import type { BranchInfo, WorktreeFileDiff } from "../../../../../src/webview-shared/agent-manager.ts"

// Enhance prompt result (extension → webview)
export interface EnhancePromptResultMessage {
  type: "enhancePromptResult"
  text: string
  requestId: string
}

// Enhance prompt error (extension → webview)
export interface EnhancePromptErrorMessage {
  type: "enhancePromptError"
  error: string
  requestId: string
}

// Sub-agent viewer: open a child session in read-only mode (extension → webview)
export interface ViewSubAgentSessionMessage {
  type: "viewSubAgentSession"
  sessionID: string
}

export interface DiffViewerContextMessage {
  type: "diffViewer.context"
  key: string
}

export interface DiffViewerPRCommentsMessage {
  type: "diffViewer.prComments"
  comments: PRComment[]
  target?: import("../../../../../src/shared/pr-comment-actions").PRTarget
  threads?: string[]
}

export interface DiffViewerFocusCommentMessage {
  type: "diffViewer.focusComment"
  id: string
  file: string
}

export interface DiffViewerDiffsMessage {
  type: "diffViewer.diffs"
  diffs: WorktreeFileDiff[]
}

export interface DiffViewerLoadingMessage {
  type: "diffViewer.loading"
  loading: boolean
}

export interface DiffViewerRevertFileResultMessage {
  type: "diffViewer.revertFileResult"
  file: string
  status: "success" | "error"
  message: string
}

export interface DiffViewerDiffFileMessage {
  type: "diffViewer.diffFile"
  file: string
  diff: WorktreeFileDiff | null
}

export interface DiffViewerMarkdownRenderMessage {
  type: "diffViewer.markdownRender"
  render: boolean
}

export interface DiffViewerInitialDiffStyleMessage {
  type: "diffViewer.initialDiffStyle"
  style: "unified" | "split"
}

export interface DiffViewerInitialFileMessage {
  type: "diffViewer.initialFile"
  file?: string
}

export interface DiffViewerInitialMarkdownMessage {
  type: "diffViewer.initialMarkdown"
  render: boolean
}

export interface SetAvailableSourcesMessage {
  type: "setAvailableSources"
  descriptors: DiffSourceDescriptor[]
  currentId: string
}

export interface DiffViewerCapabilitiesMessage {
  type: "diffViewer.capabilities"
  capabilities: DiffSourceCapabilities
}

/**
 * Well-known notice kinds surfaced by a diff source. The webview maps these
 * to translated user-facing messages. `undefined` clears any active notice.
 */
export type DiffViewerNotice = "snapshots-disabled"

export interface DiffViewerNoticeMessage {
  type: "diffViewer.notice"
  notice: DiffViewerNotice | undefined
}

/**
 * Branch list and current base state for the workspace source's base picker.
 * Sent in response to `diffViewer.requestBranches`. `currentBase` is the
 * active base (override when set, otherwise `autoBase`); `isAuto` is true
 * when no override is active.
 */
export interface DiffViewerBranchesLoadedMessage {
  type: "diffViewer.branches"
  branches: BranchInfo[]
  defaultBranch: string
  autoBase: string | undefined
  currentBase: string | undefined
  isAuto: boolean
  currentBranch: string | undefined
}

export interface ClearPendingPromptsMessage {
  type: "clearPendingPrompts"
}

export interface ExtensionDataReadyMessage {
  type: "extensionDataReady"
}

export interface TelemetryStateMessage {
  type: "telemetryState"
  enabled: boolean
}
