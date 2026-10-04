import type { TerminalDestination, TerminalPlacement } from "../../../../../src/webview-shared/agent-manager.ts"

// Create a new worktree (with auto-created first session)
export interface CreateWorktreeRequest {
  type: "agentManager.createWorktree"
  projectId?: string
  baseBranch?: string
  branchName?: string
  variant?: string
}

// Delete a worktree and dissociate its sessions
export interface DeleteWorktreeRequest {
  type: "agentManager.deleteWorktree"
  projectId?: string
  worktreeId: string
}

// Remove a stale worktree entry from state without touching disk
export interface RemoveStaleWorktreeRequest {
  type: "agentManager.removeStaleWorktree"
  projectId?: string
  worktreeId: string
  /** Move the worktree's sessions to Local instead of dropping them with the entry. */
  keepSessions?: boolean
}

// Re-create a worktree folder that was deleted outside Agent Manager, from its branch
export interface RestoreWorktreeRequest {
  type: "agentManager.restoreWorktree"
  projectId?: string
  worktreeId: string
}

// Delete folders under .kilo/worktrees that no worktree claims
export interface CleanOrphanDirectoriesRequest {
  type: "agentManager.cleanOrphanDirectories"
  projectId?: string
  paths: string[]
}

// Reveal an orphaned directory in the OS file manager
export interface RevealPathRequest {
  type: "agentManager.revealPath"
  projectId?: string
  path: string
}

// Promote a session: create a worktree and move the session into it
export interface PromoteSessionRequest {
  type: "agentManager.promoteSession"
  projectId?: string
  sessionId: string
}

// Open an unassigned session locally (clear any worktree directory override)
export interface OpenLocallyRequest {
  type: "agentManager.openLocally"
  projectId?: string
  sessionId: string
}

// Move a worktree-bound session back to the project root and open it in the local tabs
export interface OpenSessionLocallyRequest {
  type: "agentManager.openSessionLocally"
  projectId?: string
  sessionId: string
}

// Add a new session to an existing worktree
export interface AddSessionToWorktreeRequest {
  type: "agentManager.addSessionToWorktree"
  worktreeId: string
  sessionId?: string
}

// Fork an existing session (copies conversation history)
export interface ForkSessionRequest {
  type: "agentManager.forkSession"
  sessionId: string
  worktreeId?: string
  messageId?: string
}

export interface SidebarForkSessionRequest {
  type: "forkSession"
  sessionId: string
  messageId?: string
}

// Stop and remove a Local or worktree session from Agent Manager
export interface CloseSessionRequest {
  type: "agentManager.closeSession"
  sessionId: string
}

/** Persist a non-worktree session to agent-manager.json (worktreeId = null). */
export interface PersistSessionRequest {
  type: "agentManager.persistSession"
  sessionId: string
  draftID?: string
}

/** Remove a non-worktree session from agent-manager.json. */
export interface ForgetSessionRequest {
  type: "agentManager.forgetSession"
  sessionId: string
}

// Rename a worktree's display label
export interface RenameWorktreeRequest {
  type: "agentManager.renameWorktree"
  projectId?: string
  worktreeId: string
  label: string
}

export interface RequestRepoInfoMessage {
  type: "agentManager.requestRepoInfo"
}

export interface RequestStateMessage {
  type: "agentManager.requestState"
}

// Request the current project catalog
export interface RequestProjectsMessage {
  type: "agentManager.requestProjects"
}

// Add a repository as a project via the host folder picker
export interface AddProjectMessage {
  type: "agentManager.addProject"
}

// Create a local project in the given parent folder
export interface CreateProjectMessage {
  type: "agentManager.createProject"
  parent: string
  name: string
}

// Clone a repository into the given parent folder
export interface CloneProjectMessage {
  type: "agentManager.cloneProject"
  url: string
  parent: string
}

// Request the default parent folder for a new project
export interface RequestProjectParentMessage {
  type: "agentManager.requestProjectParent"
}

// Pick a parent folder through the native folder picker
export interface PickProjectParentMessage {
  type: "agentManager.pickProjectParent"
  defaultPath?: string
}

// Remove a project from the catalog (never deletes repository data)
export interface RemoveProjectMessage {
  type: "agentManager.removeProject"
  projectId: string
}

// Make a project the active context
export interface SelectProjectMessage {
  type: "agentManager.selectProject"
  projectId: string
}

export type AgentManagerSidebarTarget =
  | { projectId: string; kind: "local" }
  | { projectId: string; kind: "worktree"; worktreeId: string }
  | { projectId: string; kind: "session"; sessionId: string }

export interface ActivateSelectionMessage {
  type: "agentManager.activateSelection"
  target: AgentManagerSidebarTarget
  /** Resolve the project's persisted target instead of using `target` verbatim. */
  restore?: boolean
}

// Persist the current selection for seamless restore after switching back
export interface RememberTargetMessage {
  type: "agentManager.rememberTarget"
  projectId: string
  target: AgentManagerSidebarTarget
}

// Expand or collapse a project accordion without changing the active project
export interface SetProjectExpandedMessage {
  type: "agentManager.setProjectExpanded"
  projectId: string
  expanded: boolean
}

// Configure worktree setup script
export interface ConfigureSetupScriptRequest {
  type: "agentManager.configureSetupScript"
  projectId?: string
}

export interface ConfigureRunScriptRequest {
  type: "agentManager.configureRunScript"
  projectId?: string
}

export interface RunScriptRequest {
  type: "agentManager.runScript"
  projectId?: string
  worktreeId: string
  destination: TerminalDestination
}

export interface StopRunScriptRequest {
  type: "agentManager.stopRunScript"
  worktreeId: string
}

// Show terminal for a session
export interface ShowTerminalRequest {
  type: "agentManager.showTerminal"
  sessionId: string
}

// Show terminal for the local workspace (when no session is active)
export interface ShowLocalTerminalRequest {
  type: "agentManager.showLocalTerminal"
}

// Show a terminal rooted at a worktree directory (worktree has no session)
export interface ShowWorktreeTerminalRequest {
  type: "agentManager.showWorktreeTerminal"
  worktreeId: string
}

// Open a worktree directory in VS Code
export interface OpenWorktreeRequest {
  type: "agentManager.openWorktree"
  projectId?: string
  worktreeId: string
}

export interface AgentManagerCopyToClipboardRequest {
  type: "agentManager.copyToClipboard"
  text: string
}

export interface AgentManagerSetIntroDismissedRequest {
  type: "agentManager.setIntroDismissed"
  dismissed: boolean
}

// Copy text to the system clipboard via the extension host
export interface CopyToClipboardRequest {
  type: "copyToClipboard"
  id: string
  text: string
}

// Show existing local terminal when switching to local context (no-op if none exists)
export interface ShowExistingLocalTerminalRequest {
  type: "agentManager.showExistingLocalTerminal"
}

// Create a new xterm terminal in the given worktree context (null = workspace root)
export interface AgentManagerTerminalCreateRequest {
  type: "agentManager.terminal.create"
  /** Webview-generated logical terminal id, echoed back in created/error. */
  createId: string
  placement: TerminalPlacement
  worktreeId: string | null
  cols?: number
  rows?: number
}

// Close a terminal tab
export interface AgentManagerTerminalCloseRequest {
  type: "agentManager.terminal.close"
  terminalId: string
}

// Deliberately stop a running script terminal (kills its process tree)
export interface AgentManagerTerminalStopRequest {
  type: "agentManager.terminal.stop"
  terminalId: string
}

export interface AgentManagerTerminalDestinationSelectedRequest {
  type: "agentManager.terminal.destinationSelected"
  destination: TerminalDestination
}

// Notify the extension of an xterm resize so it can update the backend PTY dimensions
export interface AgentManagerTerminalResizeRequest {
  type: "agentManager.terminal.resize"
  terminalId: string
  cols: number
  rows: number
}

export interface AgentManagerTerminalRestartRequest {
  type: "agentManager.terminal.restart"
  terminalId: string
  cols?: number
  rows?: number
}

// Open a file in the selected worktree for a specific session
export interface AgentManagerOpenFileRequest {
  type: "agentManager.openFile"
  sessionId: string
  filePath: string
  line?: number
  column?: number
}

export interface AgentManagerRequestDocumentMessage {
  type: "agentManager.requestDocument"
  sessionId: string
  file: string
  contextKey?: string
}
