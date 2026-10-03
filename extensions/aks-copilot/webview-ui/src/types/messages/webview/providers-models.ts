import type { InstallMarketplaceItemOptions, MarketplaceItem } from "../../marketplace"
import type { ModelSelection, ProviderConfig } from "../providers"

export interface RequestAutoApproveStateMessage {
  type: "requestAutoApproveState"
}

export interface ToggleAutoApproveMessage {
  type: "toggleAutoApprove"
}

export interface RequestSandboxStatusMessage {
  type: "requestSandboxStatus"
  sessionID: string
}

export interface RequestSandboxDefaultMessage {
  type: "requestSandboxDefault"
  requestID?: string
  agentManagerContext?: string
  contextDirectory?: string
}

export interface SetSandboxDefaultMessage {
  type: "setSandboxDefault"
  enabled: boolean
  requestID: string
  agentManagerContext?: string
  contextDirectory?: string
}

export interface ToggleSandboxMessage {
  type: "toggleSandbox"
  sessionID: string
  requestID: string
  agentManagerContext?: string
  contextDirectory?: string
}

export interface ToggleRemoteMessage {
  type: "toggleRemote"
}

export interface ToggleCaffeinationMessage {
  type: "toggleCaffeination"
}

export interface SetRemoteEnabledMessage {
  type: "setRemoteEnabled"
  enabled: boolean
}

export interface RequestRemoteStatusMessage {
  type: "requestRemoteStatus"
}

export interface ConnectProviderMessage {
  type: "connectProvider"
  requestId: string
  providerID: string
  apiKey: string
  metadata?: Record<string, string>
}

export interface AuthorizeProviderOAuthMessage {
  type: "authorizeProviderOAuth"
  requestId: string
  providerID: string
  method: number
}

export interface CompleteProviderOAuthMessage {
  type: "completeProviderOAuth"
  requestId: string
  providerID: string
  method: number
  code?: string
}

export interface DisconnectProviderMessage {
  type: "disconnectProvider"
  requestId: string
  providerID: string
}

export interface SaveCustomProviderMessage {
  type: "saveCustomProvider"
  requestId: string
  providerID: string
  config: ProviderConfig
  apiKey?: string
  apiKeyChanged?: boolean
}

export interface FetchCustomProviderModelsMessage {
  type: "fetchCustomProviderModels"
  requestId: string
  baseURL: string
  apiKey?: string
  /**
   * When editing an existing provider and the key field is untouched, the
   * webview has no key to send (keys are stripped before they reach it).
   * It sends the providerID instead so the extension can authenticate the
   * fetch with the stored key — which never crosses into the webview.
   */
  providerID?: string
  headers?: Record<string, string>
}

export interface PersistRecentsRequest {
  type: "persistRecents"
  recents: ModelSelection[]
}

export interface RequestRecentsMessage {
  type: "requestRecents"
}

export interface RecordModelUsageMessage {
  type: "recordModelUsage"
  providerID: string
  modelID: string
}

export interface RequestModelUsageMessage {
  type: "requestModelUsage"
}

export interface PersistModelSelectorExpandedRequest {
  type: "persistModelSelectorExpanded"
  value: boolean
}

export interface RequestModelSelectorExpandedMessage {
  type: "requestModelSelectorExpanded"
}

export interface ToggleFavoriteRequest {
  type: "toggleFavorite"
  action: "add" | "remove"
  providerID: string
  modelID: string
}

export interface RequestFavoritesMessage {
  type: "requestFavorites"
}

// Explicit preferred and per-mode model selection persistence (webview → extension)
export interface PersistModelSelectionRequest {
  type: "persistModelSelection"
  agent: string
  providerID: string
  modelID: string
  variant?: string
}

export interface RequestModelSelectionsMessage {
  type: "requestModelSelections"
}

// Continue in Worktree: transfer sidebar session + git state to an isolated worktree
export interface ContinueInWorktreeRequest {
  type: "continueInWorktree"
  sessionId: string
}

// Section CRUD messages (webview → extension)
export interface CreateSectionRequest {
  type: "agentManager.createSection"
  projectId?: string
  name: string
  color?: string
  worktreeIds?: string[]
}

export interface RenameSectionRequest {
  type: "agentManager.renameSection"
  projectId?: string
  sectionId: string
  name: string
}

export interface DeleteSectionRequest {
  type: "agentManager.deleteSection"
  projectId?: string
  sectionId: string
}

export interface SetSectionColorRequest {
  type: "agentManager.setSectionColor"
  projectId?: string
  sectionId: string
  color: string | null
}

export interface ToggleSectionCollapsedRequest {
  type: "agentManager.toggleSectionCollapsed"
  projectId?: string
  sectionId: string
}

export interface MoveToSectionRequest {
  type: "agentManager.moveToSection"
  projectId?: string
  worktreeIds: string[]
  sectionId: string | null
}

export interface MoveSectionRequest {
  type: "agentManager.moveSection"
  projectId?: string
  sectionId: string
  dir: -1 | 1
}

export interface FetchMarketplaceDataMessage {
  type: "fetchMarketplaceData"
}

export interface InstallMarketplaceItemMessage {
  type: "installMarketplaceItem"
  mpItem: MarketplaceItem
  mpInstallOptions: InstallMarketplaceItemOptions
}

export interface RemoveInstalledMarketplaceItemMessage {
  type: "removeInstalledMarketplaceItem"
  mpItem: MarketplaceItem
  mpInstallOptions: InstallMarketplaceItemOptions
}

export interface DismissAgentMigrationBannerMessage {
  type: "dismissAgentMigrationBanner"
}
