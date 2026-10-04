/**
 * Terminal tab state + event helpers for the Agent Manager webview.
 *
 * The implementation now lives in the `./state/` folder so each module
 * stays within the pure-LOC budget. This file re-exports the public
 * surface so existing callers keep working unchanged.
 */

export { isTerminalTabId, SCRIPT_TERMINAL_PREFIX, TERMINAL_PREFIX } from "../../src/utils/terminal-tab-id"
export type { TerminalFont } from "../../../src/webview-shared/agent-manager.ts"
export type {
  ScriptTerminalStatus,
  SideRequest,
  TerminalFocusRequest,
  TerminalHandlerDeps,
  TerminalMessageHandlerDeps,
  TerminalStateControls,
  TerminalTabState,
  TerminalTabStateWithContext,
} from "./state/types"
export { createTerminalState } from "./state/create"
export { createTerminalHandlers } from "./state/handlers"
export { createTerminalMessageHandler } from "./state/messages"
