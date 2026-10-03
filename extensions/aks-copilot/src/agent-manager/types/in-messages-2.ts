import type { TerminalDestination } from "../terminal-destination"



export interface CloseSessionIn {
  type: "agentManager.closeSession"
  sessionId: string
}

/** Persist a non-worktree session to agent-manager.json (worktreeId = null). */
export interface PersistSessionIn {
  type: "agentManager.persistSession"
  sessionId: string
  draftID?: string
}

/** Remove a non-worktree session from agent-manager.json. */
export interface ForgetSessionIn {
  type: "agentManager.forgetSession"
  sessionId: string
}

export interface ConfigureSetupScriptIn {
  type: "agentManager.configureSetupScript"
  projectId?: string
}

export interface ConfigureRunScriptIn {
  type: "agentManager.configureRunScript"
  projectId?: string
}

export interface RunScriptIn {
  type: "agentManager.runScript"
  projectId?: string
  worktreeId: string
  destination: TerminalDestination
}

export interface StopRunScriptIn {
  type: "agentManager.stopRunScript"
  worktreeId: string
}

export interface ShowTerminalIn {
  type: "agentManager.showTerminal"
  sessionId: string
}

export interface ShowLocalTerminalIn {
  type: "agentManager.showLocalTerminal"
}

export interface ShowWorktreeTerminalIn {
  type: "agentManager.showWorktreeTerminal"
  worktreeId: string
}

export interface OpenWorktreeIn {
  type: "agentManager.openWorktree"
  projectId?: string
  worktreeId: string
}

export interface CopyToClipboardIn {
  type: "agentManager.copyToClipboard"
  text: string
}

export interface ShowExistingLocalTerminalIn {
  type: "agentManager.showExistingLocalTerminal"
}

export interface RequestRepoInfoIn {
  type: "agentManager.requestRepoInfo"
}

export interface CreateMultiVersionIn {
  type: "agentManager.createMultiVersion"
  projectId?: string
  text?: string
  /** Server command to execute as the first prompt instead of `text`. */
  command?: string
  arguments?: string
  name?: string
  versions?: number
  providerID?: string
  modelID?: string
  agent?: string
  variant?: string
  files?: Array<{ mime: string; url: string }>
  baseBranch?: string
  branchName?: string
  modelAllocations?: Array<{ providerID: string; modelID: string; count: number; variant?: string }>
  /** When set, reconcile each created session's sandbox override to this state. */
  sandbox?: boolean
}

export interface RenameWorktreeIn {
  type: "agentManager.renameWorktree"
  projectId?: string
  worktreeId: string
  label: string
}

export interface OpenSettingsPanelIn {
  type: "openSettingsPanel"
  tab?: string
  projectId?: string
}

export interface RequestStateIn {
  type: "agentManager.requestState"
}

export interface RequestBranchesIn {
  type: "agentManager.requestBranches"
  projectId?: string
}

export interface SetTabOrderIn {
  type: "agentManager.setTabOrder"
  key: string
  order: string[]
}

export interface SetPinnedTabsIn {
  type: "agentManager.setPinnedTabs"
  key: string
  ids: string[]
}

export interface SetWorktreeOrderIn {
  type: "agentManager.setWorktreeOrder"
  projectId?: string
  order: string[]
}

export interface SetSessionsCollapsedIn {
  type: "agentManager.setSessionsCollapsed"
  projectId?: string
  collapsed: boolean
}

export interface SetSidebarCollapsedIn {
  type: "agentManager.setSidebarCollapsed"
  collapsed: boolean
}

export interface SetReviewDiffStyleIn {
  type: "agentManager.setReviewDiffStyle"
  style: "unified" | "split"
}

export interface SetReviewMarkdownRenderIn {
  type: "agentManager.setReviewMarkdownRender"
  render: boolean
}

export interface SetDefaultBaseBranchIn {
  type: "agentManager.setDefaultBaseBranch"
  projectId?: string
  branch?: string
}