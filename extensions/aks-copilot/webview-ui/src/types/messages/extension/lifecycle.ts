import type { BrowserFeedbackData } from "../../../../../src/shared/browser-feedback"
import type { PartBatch, PartRemove, PartUpdate } from "../../../../../src/shared/stream-messages"
import type { ConnectionState, ServerInfo, SessionStatus } from "../connection"
import type { FileAttachment, Part } from "../parts"
import type { PermissionRequest } from "../permissions"
import type { TodoItem } from "../questions"
import type { CloudSessionInfo, Message, MessageLoadMode, SessionCloseReason, SessionInfo, SessionModelUsage, SessionUpdate } from "../sessions"

export interface BackgroundJobsLoadedMessage {
  type: "backgroundJobsLoaded"
  sessionID: string
  requestID: string
  jobs: BackgroundJobInfo[]
  error?: string
}

export interface BackgroundJobInfo {
  id: string
  type: string
  title?: string
  status: "running" | "completed" | "error" | "cancelled"
  started_at: number
  completed_at?: number
  error?: string
  metadata?: {
    parentSessionId?: string
    sessionId?: string
    background?: boolean
  }
}

// ============================================
// Messages FROM extension TO webview
// ============================================

export interface ReadyMessage {
  type: "ready"
  serverInfo?: ServerInfo
  extensionVersion?: string
  vscodeLanguage?: string
  languageOverride?: string
  fontSize?: number
  workspaceDirectory?: string
}

export interface FontSizeChangedMessage {
  type: "fontSizeChanged"
  fontSize: number
}

export interface GitStatusMessage {
  type: "gitStatus"
  repo: boolean
}

export interface WorkspaceDirectoryChangedMessage {
  type: "workspaceDirectoryChanged"
  directory: string
}

export interface LanguageChangedMessage {
  type: "languageChanged"
  locale: string
}

export interface ConnectionStateMessage {
  type: "connectionState"
  state: ConnectionState
  error?: string
  userMessage?: string
  userDetails?: string
}

export interface ErrorMessage {
  type: "error"
  message: string
  code?: string
  sessionID?: string
  projectId?: string
  worktreeId?: string
}

export interface SendMessageFailedMessage {
  type: "sendMessageFailed"
  error: string
  text: string
  sessionID?: string
  draftID?: string
  messageID?: string
  files?: FileAttachment[]
  review?: import("../../../../../src/shared/review-comments").ReviewMessageData
  browserFeedback?: BrowserFeedbackData
}

export interface SessionResumeResultMessage {
  type: "sessionResumeResult"
  sessionID: string
  requestID: string
  error?: string
}

export interface SessionCommandCompletedMessage {
  type: "sessionCommandCompleted"
  messageID: string
}

// Wire shape lives in src/shared/stream-messages.ts; narrow `part` to the
// webview's concrete union.
export type PartUpdatedMessage = PartUpdate<Part>

export type PartsUpdatedMessage = PartBatch<Part>

export type PartRemovedMessage = PartRemove

export interface SessionStatusMessage {
  type: "sessionStatus"
  sessionID: string
  status: SessionStatus
  // Retry fields (present when status === "retry")
  attempt?: number
  message?: string
  next?: number
}

export interface SessionWakeupMessage {
  type: "sessionWakeup"
  sessionID: string
  pending: number
}

export interface SessionTurnClosedMessage {
  type: "sessionTurnClosed"
  sessionID: string
  eventID: string
  reason: SessionCloseReason
  parentID?: string
}

export interface SessionErrorMessage {
  type: "sessionError"
  eventID: string
  sessionID?: string
  error?: { name: string; data?: Record<string, unknown> }
}

export interface PermissionRequestMessage {
  type: "permissionRequest"
  permission: PermissionRequest
}

export interface PermissionResolvedMessage {
  type: "permissionResolved"
  permissionID: string
}

export interface PermissionErrorMessage {
  type: "permissionError"
  permissionID: string
  stale?: boolean
}

export interface TodoUpdatedMessage {
  type: "todoUpdated"
  sessionID: string
  items: TodoItem[]
}

export interface SessionCreatedMessage {
  type: "sessionCreated"
  projectId?: string
  session: SessionInfo
  draftID?: string
  activate?: boolean
}

export interface SessionForkedMessage {
  type: "sessionForked"
  projectId?: string
  sessionID: string
  forkedFromID: string
}

export interface SessionUpdatedMessage {
  type: "sessionUpdated"
  session: SessionUpdate
}

export interface SessionDeletedMessage {
  type: "sessionDeleted"
  sessionID: string
}

export interface MessageRemovedMessage {
  type: "messageRemoved"
  sessionID: string
  messageID: string
}

export interface DeleteMessageResultMessage {
  type: "deleteMessageResult"
  sessionID: string
  messageID: string
  requestID?: string
  success: boolean
}

export interface MessagesLoadedMessage {
  type: "messagesLoaded"
  sessionID: string
  messages: Message[]
  mode?: Exclude<MessageLoadMode, "focus">
  cursor?: string
  hasMore?: boolean
  since?: number
}

export interface SessionModelUsageLoadedMessage {
  type: "sessionModelUsageLoaded"
  sessionID: string
  requestID: string
  data?: SessionModelUsage
}

export interface SessionModelUsageChangedMessage {
  type: "sessionModelUsageChanged"
  sessionID: string
}

export interface MessageCreatedMessage {
  type: "messageCreated"
  message: Message
}

export interface SessionsLoadedMessage {
  type: "sessionsLoaded"
  sessions: SessionInfo[]
  preserveSessionIds?: string[]
  append?: boolean
  hasMore?: boolean
}

export interface CloudSessionsLoadedMessage {
  type: "cloudSessionsLoaded"
  sessions: CloudSessionInfo[]
  nextCursor: string | null
}

export interface GitRemoteUrlLoadedMessage {
  type: "gitRemoteUrlLoaded"
  gitUrl: string | null
}

export interface CloudSessionDataLoadedMessage {
  type: "cloudSessionDataLoaded"
  cloudSessionId: string
  title: string
  messages: Message[]
}

export interface CloudSessionImportedMessage {
  type: "cloudSessionImported"
  cloudSessionId: string
  session: SessionInfo
}

export interface CloudSessionImportFailedMessage {
  type: "cloudSessionImportFailed"
  cloudSessionId: string
  error: string
}

export interface OpenCloudSessionMessage {
  type: "openCloudSession"
  sessionId: string
}

export interface OpenSessionMessage {
  type: "openSession"
  sessionID: string
}

export interface SelectKiloModelMessage {
  type: "selectKiloModel"
  modelID?: string
  agent?: string
}

export interface ActionMessage {
  type: "action"
  action: string
}
