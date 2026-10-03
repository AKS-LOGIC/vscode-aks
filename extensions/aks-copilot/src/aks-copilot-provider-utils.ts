/**
 * Shared webview/provider utilities. The implementation lives in
 * `./aks-copilot-provider-utils/*` and is re-exported here to preserve the
 * original import path.
 */
export { SessionStreamScheduler } from "./aks-copilot-provider/session-stream-scheduler"

export { getErrorMessage, getConfigErrorDetails } from "./aks-copilot-provider-utils/errors"
export { MessageConfirmation, runWithMessageConfirmation } from "./aks-copilot-provider-utils/confirmation"
export {
  sessionToWebview,
  indexProvidersById,
  filterVisibleAgents,
  type ProviderInfo,
} from "./aks-copilot-provider-utils/session-view"
export {
  loadSessions,
  loadMoreSessions,
  flushPendingSessionRefresh,
  type SessionRefreshContext,
} from "./aks-copilot-provider-utils/session-refresh"
export {
  buildSettingPath,
  resolveWorkspaceDirectory,
  resolveContextDirectory,
  resolveNewSessionDirectory,
  sameDirectory,
} from "./aks-copilot-provider-utils/directories"
export {
  mapSSEEventToWebviewMessage,
  mapCloudSessionMessageToWebviewMessage,
  isEventFromForeignProject,
} from "./aks-copilot-provider-utils/sse"
export type { WebviewMessage } from "./aks-copilot-provider-utils/types"
