import type { MarketplaceInstalledMetadata, MarketplaceItem, MarketplaceRelevanceMetadata } from "../../marketplace"
import type { ContinueInWorktreeStatus } from "../../../../../src/webview-shared/agent-manager.ts"
import type { ProviderAuthAuthorization } from "@aks-copilot/sdk/v2/client"

// ============================================
// Marketplace Messages
// ============================================

export interface MarketplaceDataMessage {
  type: "marketplaceData"
  marketplaceItems: MarketplaceItem[]
  marketplaceInstalledMetadata: MarketplaceInstalledMetadata
  marketplaceRelevance: MarketplaceRelevanceMetadata
  errors?: string[]
  showAgentMigrationBanner?: boolean
}

export interface MarketplaceInstallResultMessage {
  type: "marketplaceInstallResult"
  success: boolean
  slug: string
  error?: string
  filePath?: string
  filePaths?: string[]
}

export interface OpenInstallModalMessage {
  type: "openInstallModal"
  mpItem: MarketplaceItem
}

export interface MarketplaceRemoveResultMessage {
  type: "marketplaceRemoveResult"
  success: boolean
  slug: string
  error?: string
}

export interface ProviderOAuthReadyMessage {
  type: "providerOAuthReady"
  requestId: string
  providerID: string
  authorization: ProviderAuthAuthorization
}

export interface ProviderConnectedMessage {
  type: "providerConnected"
  requestId: string
  providerID: string
}

export interface ProviderDisconnectedMessage {
  type: "providerDisconnected"
  requestId: string
  providerID: string
}

export interface ProviderActionErrorMessage {
  type: "providerActionError"
  requestId: string
  providerID: string
  action: "authorize" | "connect" | "disconnect"
  message: string
}

export interface CustomProviderModelsFetchedMessage {
  type: "customProviderModelsFetched"
  requestId: string
  models?: Array<{ id: string; name: string }>
  error?: string
  /** True when error was HTTP 401/403 — hints the user to check their API key */
  auth?: boolean
}

export interface McpStatusEntry {
  status: "connected" | "disabled" | "failed" | "needs_auth" | "needs_client_registration"
  error?: string
}

export interface McpStatusLoadedMessage {
  type: "mcpStatusLoaded"
  status: Record<string, McpStatusEntry>
}

// Continue in Worktree: progress updates (extension → webview)
export interface ContinueInWorktreeProgressMessage {
  type: "continueInWorktreeProgress"
  status: ContinueInWorktreeStatus
  detail?: string
  error?: string
}

export interface RemoteStatusMessage {
  type: "remoteStatus"
  enabled: boolean
  connected: boolean
}

export interface ValidateFilesResultMessage {
  type: "validateFilesResult"
  id: string
  existing: string[]
}

export interface ClipboardWriteResultMessage {
  type: "clipboardWriteResult"
  id: string
  ok: boolean
  error?: string
}

export interface AgentManagerFocusContextRequestedMessage {
  type: "agentManager.focusContextRequested"
}

export interface AgentManagerBrowserStateMessage {
  type: "agentManager.browserState"
  browserId: string
  projectId?: string
  sessionId: string
  navigation?: number
  status: "starting" | "ready" | "loading" | "error" | "closed"
  inspecting?: boolean
  url?: string
  title?: string
  errors: number
  logs?: string[]
  error?: string
  frameError?: string
}

export interface AgentManagerBrowserInspectionMessage {
  type: "agentManager.browserInspection"
  error?: string
  requestId: string
  projectId?: string
  sessionId: string
  url?: string
  title?: string
  element?: {
    tag: string
    id?: string
    classes?: string
    text?: string
    selector?: string
    rect?: { x: number; y: number; width: number; height: number }
    hierarchy?: string[]
    html?: string
    styles?: { color?: string; backgroundColor?: string }
    source?: { file: string; line?: number; column?: number }
  }
  logs: string[]
  hover?: boolean
}

export interface AgentManagerBrowserDevtoolsMessage {
  type: "agentManager.browserDevtools"
  browserId: string
  projectId?: string
  sessionId: string
  url: string
}
