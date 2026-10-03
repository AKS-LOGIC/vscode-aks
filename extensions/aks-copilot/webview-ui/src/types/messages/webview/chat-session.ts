import type { BrowserFeedbackData } from "../../../../../src/shared/browser-feedback"
import type { ReviewMessageData } from "../../../../../src/shared/review-comments"
import type { FileAttachment } from "../parts"
import type { MessageLoadMode } from "../sessions"

// ============================================
// Messages FROM webview TO extension
// ============================================

export interface SendMessageRequest {
  type: "sendMessage"
  projectId?: string
  text: string
  messageID?: string
  sessionID?: string
  draftID?: string
  providerID?: string
  modelID?: string
  agent?: string
  variant?: string
  files?: FileAttachment[]
  review?: ReviewMessageData
  browserFeedback?: BrowserFeedbackData
  agentManagerContext?: string
  contextDirectory?: string
  /** Label for a prompt aks_copilot composed, such as an editor code action. */
  injectedTitle?: string
}

export interface ResumeSessionRequest {
  type: "resumeSession"
  sessionID: string
  messageID: string
  requestID: string
}

export interface AbortRequest {
  type: "abort"
  sessionID: string
  scope?: "session" | "tree"
}

export interface RequestBackgroundJobsMessage {
  type: "requestBackgroundJobs"
  sessionID: string
  requestID: string
}

export interface CancelBackgroundJobMessage {
  type: "cancelBackgroundJob"
  jobID: string
  sessionID: string
  requestID: string
}

export interface PromoteBackgroundJobMessage {
  type: "promoteBackgroundJob"
  jobID: string
  sessionID: string
}

export interface RevertSessionRequest {
  type: "revertSession"
  sessionID: string
  messageID: string
  partID?: string
}

export interface UnrevertSessionRequest {
  type: "unrevertSession"
  sessionID: string
}

export interface DeleteMessageRequest {
  type: "deleteMessage"
  sessionID: string
  messageID: string
  requestID?: string
}

export interface PermissionResponseRequest {
  type: "permissionResponse"
  permissionId: string
  sessionID: string
  response: "once" | "always" | "reject"
  approvedAlways: string[]
  deniedAlways: string[]
  feedback?: string
}

export interface CreateSessionRequest {
  type: "createSession"
}

export interface ClearSessionRequest {
  type: "clearSession"
}

export interface LoadMessagesRequest {
  type: "loadMessages"
  sessionID: string
  mode?: MessageLoadMode
  focus?: boolean
  before?: string
  limit?: number
}

export interface LoadSessionsRequest {
  type: "loadSessions"
  more?: boolean
}

export interface RequestSessionModelUsageMessage {
  type: "requestSessionModelUsage"
  sessionID: string
  requestID: string
}

export interface RequestCloudSessionsMessage {
  type: "requestCloudSessions"
  cursor?: string
  limit?: number
  gitUrl?: string
}

export interface RequestGitRemoteUrlMessage {
  type: "requestGitRemoteUrl"
}

export interface RequestCloudSessionDataMessage {
  type: "requestCloudSessionData"
  sessionId: string
}

export interface ImportAndSendMessage {
  type: "importAndSend"
  cloudSessionId: string
  text: string
  messageID?: string
  providerID?: string
  modelID?: string
  agent?: string
  variant?: string
  files?: FileAttachment[]
  review?: ReviewMessageData
  browserFeedback?: BrowserFeedbackData
  command?: string
  commandArgs?: string
  /** Label for a prompt aks_copilot composed, such as an editor code action. */
  injectedTitle?: string
}
