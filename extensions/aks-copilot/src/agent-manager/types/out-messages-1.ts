import type { WorktreeStats, LocalStats } from "../GitStatsPoller"
import type { WorktreeSetupErrorCode } from "../git-import"
import type { Worktree, ManagedSession, Section } from "../WorktreeStateManager"
import type { OrphanDirectory, WorktreeHealth } from "../worktree-reconcile"
import type { RunStatus } from "../run/manager"
import type { SidebarTarget } from "../project/route"
import type { TerminalDestination } from "../terminal-destination"
import type { TerminalFont } from "../terminal-font"
import type { ProjectSnapshot } from "../project/contexts"
import type { ScriptTerminalView } from "../ScriptTerminalManager"
import type { TerminalPlacement } from "../types"



// ---------------------------------------------------------------------------
// Extension → Webview messages (postToWebview)
// ---------------------------------------------------------------------------

export interface WorktreeStatsMessage {
  type: "agentManager.worktreeStats"
  /** Owning project; absent in single-project mode. */
  projectId?: string
  stats: WorktreeStats[]
}

export interface WorktreeActivityMessage {
  type: "agentManager.worktreeActivity"
  active: string[]
}

export interface WorktreeDeletedMessage {
  type: "agentManager.worktreeDeleted"
  projectId: string
  worktreeId: string
}

export interface LocalStatsMessage {
  type: "agentManager.localStats"
  /** Owning project; absent in single-project mode. */
  projectId?: string
  stats: LocalStats
}

export interface WorktreeSetupMessage {
  type: "agentManager.worktreeSetup"
  /** Owning project; absent in single-project mode. */
  projectId?: string
  status: "creating" | "starting" | "ready" | "error"
  message: string
  sessionId?: string
  branch?: string
  worktreeId?: string
  errorCode?: WorktreeSetupErrorCode
}

export interface StateMessage {
  type: "agentManager.state"
  worktrees: Worktree[]
  sessions: ManagedSession[]
  sections?: Section[]
  staleWorktreeIds?: string[]
  /** Why each unhealthy worktree is unhealthy; healthy worktrees are omitted. */
  worktreeHealth?: Record<string, WorktreeHealth>
  /** Directories under `.kilo/worktrees/` that no worktree claims. Never removed automatically. */
  orphanDirectories?: OrphanDirectory[]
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
  activeTarget?: SidebarTarget
  terminalDestination?: TerminalDestination
  terminalFont?: TerminalFont
  browserAutomation?: boolean
  restricted?: boolean
}

/** Project catalog pushed to the webview after registry or context changes. */
export interface ProjectsMessage {
  type: "agentManager.projects"
  /** Whether the multi-project experiment is enabled. */
  multiProject: boolean
  projects: ProjectSnapshot[]
}

export interface SelectionActivatedMessage {
  type: "agentManager.selectionActivated"
  target: SidebarTarget
}

/** Default (or picked) parent folder for the new-project dialog. */
export interface ProjectParentMessage {
  type: "agentManager.projectParent"
  /** Omitted when the user cancelled the native folder picker. */
  parent?: string
}

export interface ProjectSessionsMessage {
  type: "agentManager.projectSessions"
  projectId: string
  sessions: Array<{
    id: string
    parentID?: string | null
    title?: string
    createdAt: string
    updatedAt: string
    worktreeId: string | null
    revert?: unknown
    summary?: unknown
  }>
}

// ---------------------------------------------------------------------------
// Terminal messages
// ---------------------------------------------------------------------------

export interface TerminalCreatedMessage {
  type: "agentManager.terminal.created"
  /** Correlates with the create request; lets the webview spot stale
   *  creates. Deliberately not named `requestId`: that field name is the
   *  generic webview request/response correlation channel. */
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

export interface TerminalRestartedMessage {
  type: "agentManager.terminal.restarted"
  terminalId: string
  wsUrl: string
}

export interface TerminalClosedMessage {
  type: "agentManager.terminal.closed"
  terminalId: string
}

export interface TerminalErrorMessage {
  type: "agentManager.terminal.error"
  terminalId?: string
  /** Set when the error answers a specific create request. */
  createId?: string
  message: string
}

export interface TerminalDestinationChangedMessage {
  type: "agentManager.terminal.destinationChanged"
  destination: TerminalDestination
}

export interface TerminalFontChangedMessage {
  type: "agentManager.terminal.fontChanged"
  font: TerminalFont
}

export interface ScriptTerminalsMessage {
  type: "agentManager.scriptTerminals"
  terminals: ScriptTerminalView[]
}

export interface ErrorOutMessage {
  type: "error"
  message: string
  code?: string
  projectId?: string
  worktreeId?: string
}

export interface SessionAddedMessage {
  type: "agentManager.sessionAdded"
  projectId?: string
  sessionId: string
  worktreeId: string
}

export interface SessionForkedMessage {
  type: "agentManager.sessionForked"
  projectId?: string
  sessionId: string
  forkedFromId: string
  worktreeId?: string
}

export interface SessionClosedMessage {
  type: "agentManager.sessionClosed"
  projectId?: string
  sessionId: string
}