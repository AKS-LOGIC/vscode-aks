import type { FileSourceIn } from "./in-messages-3"
import type { BrowserFeedbackData } from "../../shared/browser-feedback"
import type { TerminalDestination } from "../terminal-destination"
import type { TerminalPlacement } from "../types"



export interface SendMessageIn {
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
  files?: Array<{ mime: string; url: string; filename?: string; source?: FileSourceIn }>
  agentManagerContext?: string
  contextDirectory?: string
  browserFeedback?: BrowserFeedbackData
}

export interface SendCommandIn {
  type: "sendCommand"
  projectId?: string
  command: string
  arguments: string
  messageID?: string
  sessionID?: string
  draftID?: string
  providerID?: string
  modelID?: string
  agent?: string
  variant?: string
  files?: Array<{ mime: string; url: string; filename?: string; source?: FileSourceIn }>
  agentManagerContext?: string
  contextDirectory?: string
}

export interface QuestionReplyIn {
  type: "questionReply"
  requestID: string
  sessionID?: string
  answers: string[][]
}

export interface RequestSandboxDefaultIn {
  type: "requestSandboxDefault"
  requestID?: string
  agentManagerContext?: string
  contextDirectory?: string
}

export interface SetSandboxDefaultIn {
  type: "setSandboxDefault"
  enabled: boolean
  requestID: string
  agentManagerContext?: string
  contextDirectory?: string
}

export interface ToggleSandboxIn {
  type: "toggleSandbox"
  sessionID?: string
  draftID?: string
  requestID: string
  agentManagerContext?: string
  contextDirectory?: string
}

export interface RequestTerminalContextIn {
  type: "requestTerminalContext"
  requestId: string
  sessionID?: string
  agentManagerContext?: string
}

export interface ClearSessionIn {
  type: "clearSession"
}

export interface ForkSessionIn {
  type: "agentManager.forkSession"
  sessionId: string
  worktreeId?: string
  messageId?: string
}

export interface AbortIn {
  type: "abort"
  sessionID: string
  scope?: "session" | "tree"
}

export interface ContinueInWorktreeIn {
  type: "continueInWorktree"
  sessionId: string
}

export interface CreateSectionIn {
  type: "agentManager.createSection"
  projectId?: string
  name: string
  color?: string
  worktreeIds?: string[]
}

export interface RenameSectionIn {
  type: "agentManager.renameSection"
  projectId?: string
  sectionId: string
  name: string
}

export interface DeleteSectionIn {
  type: "agentManager.deleteSection"
  projectId?: string
  sectionId: string
}

export interface SetSectionColorIn {
  type: "agentManager.setSectionColor"
  projectId?: string
  sectionId: string
  color: string | null
}

export interface ToggleSectionCollapsedIn {
  type: "agentManager.toggleSectionCollapsed"
  projectId?: string
  sectionId: string
}

export interface MoveToSectionIn {
  type: "agentManager.moveToSection"
  projectId?: string
  worktreeIds: string[]
  sectionId: string | null
}

export interface MoveSectionIn {
  type: "agentManager.moveSection"
  projectId?: string
  sectionId: string
  dir: -1 | 1
}

// ---------------------------------------------------------------------------
// Terminal inbound messages
// ---------------------------------------------------------------------------

export interface TerminalCreateIn {
  type: "agentManager.terminal.create"
  /** Webview-generated logical terminal id, echoed back in created/error. */
  createId: string
  placement: TerminalPlacement
  /** null for LOCAL, worktree id otherwise */
  worktreeId: string | null
  cols?: number
  rows?: number
}

export interface TerminalCloseIn {
  type: "agentManager.terminal.close"
  terminalId: string
}

export interface TerminalStopIn {
  type: "agentManager.terminal.stop"
  terminalId: string
}

export interface TerminalResizeIn {
  type: "agentManager.terminal.resize"
  terminalId: string
  cols: number
  rows: number
}

export interface TerminalRestartIn {
  type: "agentManager.terminal.restart"
  terminalId: string
  cols?: number
  rows?: number
}

export interface TerminalDestinationSelectedIn {
  type: "agentManager.terminal.destinationSelected"
  destination: TerminalDestination
}

export interface BrowserRequestIn {
  type:
    | "agentManager.browser.open"
    | "agentManager.browser.refresh"
    | "agentManager.browser.close"
    | "agentManager.browser.state"
    | "agentManager.browser.inspect"
    | "agentManager.browser.input"
    | "agentManager.browser.devtools"
  sessionId: string
  requestId?: string
  projectId?: string
  url?: string
  x?: number
  y?: number
  width?: number
  height?: number
  hover?: boolean
  click?: boolean
  theme?: "dark" | "light"
}