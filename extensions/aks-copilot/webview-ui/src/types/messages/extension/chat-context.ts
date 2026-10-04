import type { BrowserReference } from "../../../../../src/shared/browser-feedback"
import type { CodeContext } from "../../../../../src/shared/code-context"
import type { ReviewCommentEntry } from "../../../../../src/webview-shared/agent-manager.ts"
import type { ProfileData } from "../profile"
import type { SessionSearchItem } from "./settings"

/** Image attachment carried back into the prompt input when restoring a message. */
export interface RestoredImage {
  dataUrl: string
  mime: string
  filename?: string
}

export interface SetChatBoxMessage {
  type: "setChatBoxMessage"
  text: string
  /**
   * Exact relative paths of the file attachments carried by the restored
   * message, if known (e.g. when reverting to a message that had @mentions).
   * When present, PromptInput seeds these directly instead of re-deriving
   * candidate mentions from the text via regex, which cannot tell a complete
   * mention from a truncated prefix when the real path contains a space.
   */
  paths?: string[]
  /** Past chats referenced by the restored message, seeded the same way as paths. */
  sessions?: SessionSearchItem[]
  /**
   * Images attached to the restored message. Present means authoritative:
   * PromptInput replaces its current attachments with this list (an empty
   * array clears them); absent leaves current attachments untouched.
   */
  images?: RestoredImage[]
  review?: import("../../../../../src/shared/review-comments").ReviewCommentEntry[]
  browser?: BrowserReference[]
}

export interface AppendChatBoxMessage {
  type: "appendChatBoxMessage"
  text: string
  browser?: BrowserReference
}

export interface AppendChatContextMessage {
  type: "appendChatContext"
  context: CodeContext
}

export interface AppendReviewCommentsMessage {
  type: "appendReviewComments"
  comments: ReviewCommentEntry[]
  autoSend?: boolean
  sessionID?: string
}

export interface DocumentResultMessage {
  type: "document.result"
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

export interface DocumentOpenMessage {
  type: "document.open"
  sessionId?: string
  contextKey: string
  file: string
  line?: number
  column?: number
}

export interface AppendReviewCommentsToTerminalMessage {
  type: "appendReviewCommentsToTerminal"
  comments: ReviewCommentEntry[]
  autoSend?: boolean
  targetTerminalId: string
}

export interface TriggerTaskMessage {
  type: "triggerTask"
  text: string
  /** Label for a prompt aks_copilot composed, such as an editor code action. */
  injectedTitle?: string
}

export interface ProfileDataMessage {
  type: "profileData"
  data: ProfileData | null
}

export interface DeviceAuthStartedMessage {
  type: "deviceAuthStarted"
  code?: string
  verificationUrl: string
  expiresIn: number
}

export interface DeviceAuthCompleteMessage {
  type: "deviceAuthComplete"
}

export interface DeviceAuthFailedMessage {
  type: "deviceAuthFailed"
  error: string
}

export interface DeviceAuthCancelledMessage {
  type: "deviceAuthCancelled"
}

export interface NavigateMessage {
  type: "navigate"
  view: "newTask" | "marketplace" | "history" | "profile" | "settings" | "subAgentViewer"
  tab?: string
  projectId?: string
}
