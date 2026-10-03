import type { FileAttachment } from "../parts"

export interface LoginRequest {
  type: "login"
}

export interface LogoutRequest {
  type: "logout"
}

export interface RefreshProfileRequest {
  type: "refreshProfile"
}

export interface OpenExternalRequest {
  type: "openExternal"
  url: string
}

export interface OpenFileRequest {
  type: "openFile"
  filePath: string
  line?: number
  column?: number
  // Optional session id the file reference was rendered for. When present the
  // extension resolves the workspace directory from this instead of its live
  // `currentSession`, so a session switch can't open the wrong worktree's file.
  sessionID?: string
}

export interface OpenContentRequest {
  type: "openContent"
  content: string
  language?: string
}

export interface ValidateFilesRequest {
  type: "validateFiles"
  id: string
  // Explicit session id the candidates were rendered for — the extension
  // resolves the workspace directory from this instead of its own live
  // `currentSession`, so a session switch mid-request can't validate paths
  // against the wrong worktree.
  sessionID: string
  paths: string[]
}

export interface CancelLoginRequest {
  type: "cancelLogin"
}

export interface SetOrganizationRequest {
  type: "setOrganization"
  organizationId: string | null
}

export interface WebviewReadyRequest {
  type: "webviewReady"
}

export interface WebviewFocusChangedRequest {
  type: "webviewFocusChanged"
  focused: boolean
}

export interface AgentManagerFocusChangedRequest {
  type: "agentManagerFocusChanged"
  target: "prompt" | "mainTerminal" | "sideTerminal" | "other"
}

export interface SelectSourceRequest {
  type: "selectSource"
  id: string
}

export interface RequestProvidersMessage {
  type: "requestProviders"
}

export interface CompactRequest {
  type: "compact"
  sessionID: string
  providerID?: string
  modelID?: string
}

export interface OpenSettingsPanelRequest {
  type: "openSettingsPanel"
  tab?: string
  projectId?: string
}

export interface RequestAgentManagerSettingsMessage {
  type: "requestAgentManagerSettings"
  projectId?: string
  requestId: string
}

export interface RequestAgentManagerSettingsBranchesMessage {
  type: "requestAgentManagerSettingsBranches"
  projectId: string
  requestId: string
}

export interface SetAgentManagerDefaultBaseBranchMessage {
  type: "setAgentManagerDefaultBaseBranch"
  projectId: string
  branch?: string
  requestId: string
}

export interface ConfigureAgentManagerSetupScriptMessage {
  type: "configureAgentManagerSetupScript"
  projectId: string
  requestId: string
}

export interface OpenProfilePanelRequest {
  type: "openProfilePanel"
}

export interface OpenVSCodeSettingsRequest {
  type: "openVSCodeSettings"
  query: string
}

export interface OpenConfigFileRequest {
  type: "openConfigFile"
  scope: "local" | "global"
  labels: {
    scope: string
    statusLoaded: string
    statusLoadedLegacy: string
    statusNotLoaded: string
    statusCreate: string
    title: string
    placeholder: string
    noWorkspace: string
    openFailed: string
    sourceXdg: string
    sourceHomeKilo: string
    sourceHomeKilocode: string
    sourceHomeOpencode: string
    sourceEnvFile: string
    sourceEnvDir: string
    sourceEnvContent: string
    sourceProjectKilo: string
    sourceProjectRoot: string
    sourceProjectKilocode: string
    sourceProjectOpencode: string
  }
}

export interface OpenMarketplacePanelRequest {
  type: "openMarketplacePanel"
  directory?: string
}

export interface OpenAgentManagerRequest {
  type: "openAgentManager"
}

export interface OpenAdvancedWorktreeRequest {
  type: "openAdvancedWorktree"
}

export interface RequestAgentsMessage {
  type: "requestAgents"
}

export interface RequestSkillsMessage {
  type: "requestSkills"
}

export interface RequestCommandsMessage {
  type: "requestCommands"
}

export interface SendCommandRequest {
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
  files?: FileAttachment[]
  agentManagerContext?: string
  contextDirectory?: string
}

export interface RemoveSkillMessage {
  type: "removeSkill"
  location: string
}

export interface RemoveModeMessage {
  type: "removeAgent"
  name: string
}

export interface RemoveMcpMessage {
  type: "removeMcp"
  name: string
}

export interface RequestMcpStatusMessage {
  type: "requestMcpStatus"
}

export interface ConnectMcpMessage {
  type: "connectMcp"
  name: string
}

export interface DisconnectMcpMessage {
  type: "disconnectMcp"
  name: string
}

export interface AuthenticateMcpMessage {
  type: "authenticateMcp"
  name: string
}

export interface SetLanguageRequest {
  type: "setLanguage"
  locale: string
}

export interface QuestionReplyRequest {
  type: "questionReply"
  requestID: string
  sessionID?: string
  answers: string[][]
}

export interface QuestionRejectRequest {
  type: "questionReject"
  requestID: string
  sessionID?: string
}

export interface SessionCostAlertResponseRequest {
  type: "sessionCostAlertResponse"
  sessionID: string
  limit: number
  response: "continue" | "stop"
}

export interface SuggestionAcceptRequest {
  type: "suggestionAccept"
  requestID: string
  sessionID: string
  index: number
}

export interface SuggestionDismissRequest {
  type: "suggestionDismiss"
  requestID: string
  sessionID: string
}

export interface DeleteSessionRequest {
  type: "deleteSession"
  sessionID: string
}

export interface RenameSessionRequest {
  type: "renameSession"
  sessionID: string
  title: string
}

export interface ExportSessionTranscriptRequest {
  type: "exportSessionTranscript"
  sessionID: string
}
