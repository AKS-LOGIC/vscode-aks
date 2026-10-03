/**
 * Provider action handlers extracted from aks_copilot_provider to stay under max-lines.
 * These are pure async functions that operate on the SDK client — no vscode dependency.
 *
 * The implementation now lives in `./provider-actions/*` and is re-exported here to
 * preserve the original import path.
 */
export { fetchProviderData, resolveStoredKey } from "./provider-actions/fetch"
export {
  validateRecents,
  validateFavorites,
  validateModelSelections,
  computeDefaultSelection,
} from "./provider-actions/selection"
export {
  buildActionContext,
  connectProvider,
  authorizeProviderOAuth,
  completeProviderOAuth,
  disconnectProvider,
  saveCustomProvider,
} from "./provider-actions/actions"
export type { StoredProviderKey } from "./provider-actions/helpers"
