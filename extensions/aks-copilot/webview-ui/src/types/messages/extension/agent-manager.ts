import type { ManagedSessionState, RunStatus, SectionState, TerminalDestination, TerminalFont, TerminalPlacement, WorktreeErrorCode, WorktreeState } from "../../../../../src/webview-shared/agent-manager.ts"
import type { ProjectSessionInfo } from "../sessions"
import type { AgentManagerSidebarTarget } from "../webview-messages"

// Agent Manager repo info (current branch of the main workspace)
export interface AgentManagerRepoInfoMessage {
  type: "agentManager.repoInfo"
  branch: string
  defaultBranch?: string
  projectId?: string
}

// Agent Manager worktree setup progress
export interface AgentManagerWorktreeSetupMessage {
  type: "agentManager.worktreeSetup"
  /** Owning project; absent in single-project mode. */
  projectId?: string
  status: "creating" | "starting" | "ready" | "error"
  message: string
  sessionId?: string
  branch?: string
  worktreeId?: string
  errorCode?: WorktreeErrorCode
}

// Agent Manager session added to an existing worktree (no setup overlay needed)
export interface AgentManagerSessionAddedMessage {
  type: "agentManager.sessionAdded"
  projectId?: string
  sessionId: string
  worktreeId: string
}

// Agent Manager session forked from an existing session
export interface AgentManagerSessionForkedMessage {
  type: "agentManager.sessionForked"
  projectId?: string
  sessionId: string
  forkedFromId: string
  worktreeId?: string
}

export interface AgentManagerWorktreeActivityMessage {
  type: "agentManager.worktreeActivity"
  active: string[]
}

export interface AgentManagerSessionClosedMessage {
  type: "agentManager.sessionClosed"
  projectId?: string
  sessionId: string
}

export interface AgentManagerWorktreeDeletedMessage {
  type: "agentManager.worktreeDeleted"
  projectId: string
  worktreeId: string
}

// Full state push from extension to webview
export interface AgentManagerStateMessage {
  type: "agentManager.state"
  worktrees: WorktreeState[]
  sessions: ManagedSessionState[]
  sections?: SectionState[]
  staleWorktreeIds?: string[]
  /** Why each unhealthy worktree is unhealthy; healthy worktrees are omitted. */
  worktreeHealth?: Record<string, "absent-restorable" | "absent-gone" | "unregistered" | "unavailable">
  /**
   * Directories under `.kilo/worktrees/` that no worktree claims.
   *
   * `broken` still holds a git checkout, so it can contain work that exists nowhere else; `leftover`
   * is a bare directory. The notice says which, because the two do not deserve the same warning.
   *
   * `sized` is set once the size pass is done with a folder; without `bytes` it means the folder
   * could not be measured, which is how the UI knows to stop saying it is still calculating.
   */
  orphanDirectories?: { path: string; kind: "broken" | "leftover"; bytes?: number; sized?: boolean }[]
  tabOrder?: Record<string, string[]>
  pinnedTabs?: Record<string, string[]>
  worktreeOrder?: string[]
  sessionsCollapsed?: boolean
  sidebarCollapsed?: boolean
  reviewDiffStyle?: "unified" | "split"
  reviewMarkdownRender?: boolean
  isGitRepo?: boolean
  defaultBaseBranch?: string
  runStatuses?: RunStatus[]
  runScriptConfigured?: boolean
  runScriptPath?: string
  /** Owning project for this state payload. Absent in legacy single-project payloads. */
  projectId?: string
  /** Last selected sidebar target for seamless project-switch restore. */
  activeTarget?: AgentManagerSidebarTarget
  terminalDestination?: TerminalDestination
  terminalFont?: TerminalFont
  browserAutomation?: boolean
  restricted?: boolean
}

// A registered Agent Manager project as shown in the sidebar
export interface AgentProjectSnapshot {
  id: string
  root: string
  label: string
  pinned: boolean
  active: boolean
  expanded: boolean
  initialized: boolean
  missing: boolean
}

// Project catalog push from extension to webview
export interface AgentManagerProjectsMessage {
  type: "agentManager.projects"
  multiProject: boolean
  projects: AgentProjectSnapshot[]
}

// Default (or picked) parent folder for the new-project dialog
export interface AgentManagerProjectParentMessage {
  type: "agentManager.projectParent"
  /** Omitted when the user cancelled the native folder picker. */
  parent?: string
}

export interface AgentManagerSelectionActivatedMessage {
  type: "agentManager.selectionActivated"
  target: AgentManagerSidebarTarget
}

/** Host request to select a managed session and scroll its chat to the latest message. */
export interface AgentManagerRevealSessionMessage {
  type: "agentManager.revealSession"
  projectId: string
  /** Absent when the session lives in the project's Local tabs. */
  worktreeId?: string
  sessionId: string
}

export interface AgentManagerProjectSessionsMessage {
  type: "agentManager.projectSessions"
  projectId: string
  sessions: ProjectSessionInfo[]
}

// ---------------------------------------------------------------------------
// Agent Manager terminal messages
// ---------------------------------------------------------------------------

export interface AgentManagerTerminalCreatedMessage {
  type: "agentManager.terminal.created"
  /** Logical terminal id selected by the webview before PTY startup.
   *  Deliberately not named `requestId`: that field name is the generic
   *  webview request/response correlation channel. */
  createId: string
  placement: TerminalPlacement
  /** null for LOCAL, worktree id otherwise */
  worktreeId: string | null
  /** Project that owns the create; the webview namespaces its per-project
   *  terminal state with it (mirrors `ScriptTerminalView.projectId`). */
  projectId?: string
  terminalId: string
  title: string
  wsUrl: string
  font: TerminalFont
}

export interface AgentManagerTerminalRestartedMessage {
  type: "agentManager.terminal.restarted"
  terminalId: string
  wsUrl: string
}

export interface AgentManagerTerminalFontChangedMessage {
  type: "agentManager.terminal.fontChanged"
  font: TerminalFont
}

export interface AgentManagerTerminalClosedMessage {
  type: "agentManager.terminal.closed"
  terminalId: string
}

export interface AgentManagerTerminalErrorMessage {
  type: "agentManager.terminal.error"
  terminalId?: string
  /** Set when the error answers a specific create request. */
  createId?: string
  message: string
}

export interface AgentManagerTerminalDestinationChangedMessage {
  type: "agentManager.terminal.destinationChanged"
  destination: TerminalDestination
}

/** Provider-owned script terminal (Run/Setup). Full snapshots replace only these terminal kinds. */
export type ScriptTerminalKind = "run" | "setup"

export interface ScriptTerminalView {
  terminalId: string
  /** Owning project; absent in single-project mode. */
  projectId?: string
  /** null for LOCAL, worktree id otherwise */
  worktreeId: string | null
  kind: ScriptTerminalKind
  title: "Run" | "Setup"
  wsUrl: string
  state: "running" | "stopping" | "exited" | "failed"
  exitCode?: number
  font: TerminalFont
}

export interface AgentManagerScriptTerminalsMessage {
  type: "agentManager.scriptTerminals"
  terminals: ScriptTerminalView[]
}

export interface AgentManagerRunStatusMessage extends RunStatus {
  type: "agentManager.runStatus"
}

// Resolved keybindings for agent manager actions
export interface AgentManagerKeybindingsMessage {
  type: "agentManager.keybindings"
  bindings: Record<string, string>
}

export interface AutoApproveStateMessage {
  type: "autoApproveState"
  active: boolean
}

export interface SandboxStatusMessage {
  type: "sandboxStatus"
  sessionID: string
  enabled: boolean
  available: boolean
  reason?: string
  version: number
  directory: string
  revision: number
  requestID?: string
}

export interface SandboxDefaultStatusMessage {
  type: "sandboxDefaultStatus"
  desired: boolean
  enabled: boolean
  available: boolean
  reason?: string
  revision: number
  requestID?: string
}

export interface SandboxStatusErrorMessage {
  type: "sandboxStatusError"
  sessionID: string
  directory: string
  message: string
  revision: number
  requestID?: string
}

// Multi-version creation progress (extension → webview)
export interface AgentManagerMultiVersionProgressMessage {
  type: "agentManager.multiVersionProgress"
  /** Owning project; absent in single-project mode. */
  projectId?: string
  status: "creating" | "done"
  total: number
  completed: number
  groupId?: string
}
