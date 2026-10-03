import type { SidebarTarget } from "../project/route"



// ---------------------------------------------------------------------------
// Webview → Extension messages (onMessage)
// ---------------------------------------------------------------------------

export interface CreateWorktreeIn {
  type: "agentManager.createWorktree"
  baseBranch?: string
  branchName?: string
  /** Target project. Must match the active project when present; mismatches are dropped. */
  projectId?: string
}

/** Request the current project catalog. */
export interface RequestProjectsIn {
  type: "agentManager.requestProjects"
}

/** Add a repository as a project via the host folder picker. */
export interface AddProjectIn {
  type: "agentManager.addProject"
}

/** Create a local project in the given parent folder. */
export interface CreateProjectIn {
  type: "agentManager.createProject"
  parent: string
  name: string
}

/** Clone a repository into the given parent folder. */
export interface CloneProjectIn {
  type: "agentManager.cloneProject"
  url: string
  parent: string
}

/** Request the default parent folder for a new project. */
export interface RequestProjectParentIn {
  type: "agentManager.requestProjectParent"
}

/** Pick a parent folder through the native folder picker. */
export interface PickProjectParentIn {
  type: "agentManager.pickProjectParent"
  defaultPath?: string
}

/** Remove a project from the catalog. Never deletes repository data. */
export interface RemoveProjectIn {
  type: "agentManager.removeProject"
  projectId: string
}

/** Make a project the active context. */
export interface SelectProjectIn {
  type: "agentManager.selectProject"
  projectId: string
}

export interface ActivateSelectionIn {
  type: "agentManager.activateSelection"
  target: SidebarTarget
  /** Resolve the project's persisted target instead of using `target` verbatim. */
  restore?: boolean
}

/** Persist the webview's current selection for seamless restore after switching back. */
export interface RememberTargetIn {
  type: "agentManager.rememberTarget"
  projectId: string
  target: SidebarTarget
}

/** Expand or collapse a project accordion without changing the active project. */
export interface SetProjectExpandedIn {
  type: "agentManager.setProjectExpanded"
  projectId: string
  expanded: boolean
}

export interface DeleteWorktreeIn {
  type: "agentManager.deleteWorktree"
  projectId?: string
  worktreeId: string
}

export interface RemoveStaleWorktreeIn {
  type: "agentManager.removeStaleWorktree"
  projectId?: string
  worktreeId: string
  /** Move the worktree's sessions to Local instead of dropping them with the row. */
  keepSessions?: boolean
}

/** Re-create a worktree directory that was deleted outside Agent Manager, from its branch. */
export interface RestoreWorktreeIn {
  type: "agentManager.restoreWorktree"
  projectId?: string
  worktreeId: string
}

/** Delete directories under `.kilo/worktrees/` that no worktree claims. */
export interface CleanOrphanDirectoriesIn {
  type: "agentManager.cleanOrphanDirectories"
  projectId?: string
  paths: string[]
}

/** Reveal an orphaned directory in the OS file manager. */
export interface RevealPathIn {
  type: "agentManager.revealPath"
  projectId?: string
  path: string
}

export interface PromoteSessionIn {
  type: "agentManager.promoteSession"
  projectId?: string
  sessionId: string
}

export interface OpenLocallyIn {
  type: "agentManager.openLocally"
  projectId?: string
  sessionId: string
}

export interface AddSessionToWorktreeIn {
  type: "agentManager.addSessionToWorktree"
  worktreeId: string
  sessionId?: string
}

/** Move a session back to the project root and open it in the local tabs. */
export interface OpenSessionLocallyIn {
  type: "agentManager.openSessionLocally"
  projectId?: string
  sessionId: string
}