import type { SpeechToTextModelDef } from "../../../../../src/speech-to-text/models"
import type { BranchInfo } from "../../../../../src/webview-shared/agent-manager.ts"
import type { AgentInfo, SkillInfo, SlashCommandInfo } from "../agents"
import type { BrowserSettings, IndexingStatus, aks_copilot_embedding_model_catalog } from "../config"
import type { ModelSelection, Provider, ProviderAuthState } from "../providers"
import type { QuestionRequest, SuggestionRequest } from "../questions"
import type { ProviderAuthMethod } from "@aks-copilot/sdk/v2/client"

export interface AgentManagerSettingsProject {
  id: string
  root: string
  label: string
  pinned: boolean
  missing: boolean
  defaultBaseBranch?: string
  defaultBranch?: string
  setupScriptPath?: string
}

export interface AgentManagerSettingsLoadedMessage {
  type: "agentManagerSettingsLoaded"
  projects: AgentManagerSettingsProject[]
  projectId?: string
  requestId: string
}

export interface AgentManagerSettingsBranchesLoadedMessage {
  type: "agentManagerSettingsBranchesLoaded"
  projectId: string
  branches: BranchInfo[]
  defaultBranch: string
  requestId: string
  error?: boolean
  configuredBaseBranch?: string
  setupScriptPath?: string
}

export interface IndexingStatusLoadedMessage {
  type: "indexingStatusLoaded"
  status: IndexingStatus
  projectId?: string
}

export interface IndexingSettingsLoadedMessage {
  type: "indexingSettingsLoaded"
  settings: {
    showButtonWhenDisabled: boolean
    consent: boolean
    projects: Array<{ id: string; root: string; label: string }>
    projectId?: string
  }
}

export interface ChatSettingsLoadedMessage {
  type: "chatSettingsLoaded"
  settings: {
    shiftTabCyclesVariant: boolean
  }
}

export interface aks_copilot_embedding_models_loaded_message {
  type: "kiloEmbeddingModelsLoaded"
  catalog: aks_copilot_embedding_model_catalog
}

export interface ImageModelsLoadedMessage {
  type: "imageModelsLoaded"
  models: Array<{ id: string; name: string; description?: string }>
}

export interface SpeechToTextModelsLoadedMessage {
  type: "speechToTextModelsLoaded"
  models: SpeechToTextModelDef[]
  source: "gateway" | "custom"
  // Producer instance id. A new epoch means a restarted host, not a stale reply.
  epoch: string
  seq: number
}

export interface ProvidersLoadedMessage {
  type: "providersLoaded"
  providers: Record<string, Provider>
  connected: string[]
  defaults: Record<string, string>
  organizationId?: string | null
  ready?: boolean
  defaultSelection: ModelSelection | null
  authMethods: Record<string, ProviderAuthMethod[]>
  authStates: Record<string, ProviderAuthState>
}

export interface AgentsLoadedMessage {
  type: "agentsLoaded"
  agents: AgentInfo[]
  allAgents: AgentInfo[]
  defaultAgent: string
}

export interface SkillsLoadedMessage {
  type: "skillsLoaded"
  skills: SkillInfo[]
}

export interface CommandsLoadedMessage {
  type: "commandsLoaded"
  commands: SlashCommandInfo[]
}

export interface AutocompleteSettingsLoadedMessage {
  type: "autocompleteSettingsLoaded"
  settings: {
    enableAutoTrigger: boolean
    enableSmartInlineTaskKeybinding: boolean
    enableChatAutocomplete: boolean
    /** `null` means "no explicit setting — use the resolved default." */
    provider: string | null
    /** `null` means "no explicit setting — use the resolved default." */
    model: string | null
  }
}

export interface ChatCompletionResultMessage {
  type: "chatCompletionResult"
  text: string
  requestId: string
}

export interface SpeechToTextResultMessage {
  type: "speechToTextResult"
  text: string
  requestId: string
}

export interface SpeechToTextStartedMessage {
  type: "speechToTextStarted"
  requestId: string
}

export interface SpeechToTextCancelledMessage {
  type: "speechToTextCancelled"
  requestId: string
}

export interface SpeechToTextErrorMessage {
  type: "speechToTextError"
  error: string
  code?: string
  requestId: string
}

export interface FileSearchItem {
  path: string
  type: "file" | "folder" | "opened-file"
}

export interface FileSearchResultMessage {
  type: "fileSearchResult"
  paths: string[]
  items?: FileSearchItem[]
  dir: string
  requestId: string
}

export interface SessionSearchItem {
  id: string
  title: string
  updated: number
  /** Name of the worktree the session runs in, when listed across the worktree family. */
  worktreeName?: string
}

export interface SessionSearchResultMessage {
  type: "sessionSearchResult"
  sessions: SessionSearchItem[]
  requestId: string
}

export interface FilePickerResultMessage {
  type: "filePickerResult"
  path: string
  requestId: string
}

export interface TerminalContextResultMessage {
  type: "terminalContextResult"
  requestId: string
  content: string
  truncated?: boolean
}

export interface TerminalContextErrorMessage {
  type: "terminalContextError"
  requestId: string
  error: string
}

export interface GitChangesContextResultMessage {
  type: "gitChangesContextResult"
  requestId: string
  content: string
  truncated?: boolean
}

export interface GitChangesContextErrorMessage {
  type: "gitChangesContextError"
  requestId: string
  error: string
}

export interface QuestionRequestMessage {
  type: "questionRequest"
  question: QuestionRequest
}

export interface QuestionResolvedMessage {
  type: "questionResolved"
  requestID: string
}

export interface QuestionErrorMessage {
  type: "questionError"
  requestID: string
}

export interface SessionCostAlertMessage {
  type: "sessionCostAlert"
  sessionID: string
  limit: number
  cost: string
}

export interface SessionCostAlertResolvedMessage {
  type: "sessionCostAlertResolved"
  sessionID: string
  limit: number
}

export interface SuggestionRequestMessage {
  type: "suggestionRequest"
  suggestion: SuggestionRequest
}

export interface SuggestionResolvedMessage {
  type: "suggestionResolved"
  requestID: string
}

export interface SuggestionErrorMessage {
  type: "suggestionError"
  requestID: string
}

export interface BrowserSettingsLoadedMessage {
  type: "browserSettingsLoaded"
  settings: BrowserSettings
}

export interface ClaudeCompatSettingLoadedMessage {
  type: "claudeCompatSettingLoaded"
  enabled: boolean
}
