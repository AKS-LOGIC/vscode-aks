/**
 * Messages FROM extension TO webview.
 *
 * Split by domain; this barrel preserves the original import path.
 */

export * from "./extension/agent-manager"
export * from "./extension/agent-manager-models"
export * from "./extension/chat-context"
export * from "./extension/config-settings"
export * from "./extension/diff-viewer"
export * from "./extension/extension-message"
export * from "./extension/lifecycle"
export * from "./extension/marketplace-providers"
export * from "./extension/settings"

export type { BrowserReference } from "../../../../src/shared/browser-feedback"
