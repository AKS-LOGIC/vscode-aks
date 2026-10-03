import { LOCAL } from "../../navigate"
import type { ExtensionMessage } from "../../../src/types/messages/extension-messages"
import type { TerminalMessageHandlerDeps } from "./types"

type CreatedMessage = Extract<ExtensionMessage, { type: "agentManager.terminal.created" }>
type ScriptTerminalsMessage = Extract<ExtensionMessage, { type: "agentManager.scriptTerminals" }>

function handleCreated(deps: TerminalMessageHandlerDeps, msg: CreatedMessage) {
  // `target` is the plain protocol id (selection/tab-order keys); `key` is
  // the project-namespaced terminal-state key (same shape as syncScripts).
  const target = msg.worktreeId === null ? LOCAL : msg.worktreeId
  const key = msg.projectId ? `${msg.projectId}:${target}` : target
  const term = {
    id: msg.terminalId,
    title: msg.title,
    wsUrl: msg.wsUrl,
    font: msg.font,
    placement: msg.placement,
  }
  if (msg.placement === "side") {
    // Side terminals are answered to a specific pending request. A
    // missing or context-mismatched request means the webview was
    // reloaded (or the context is gone) — close the PTY again instead
    // of leaking it.
    const request = deps.state.completeSide(msg.createId)
    if (!request || request.contextKey !== key || msg.terminalId !== msg.createId) {
      deps.state.remove(msg.createId)
      deps.postMessage({ type: "agentManager.terminal.close", terminalId: msg.terminalId })
      return
    }
    // The user may have closed the optimistic terminal while the PTY was
    // starting. The request was completed above, but its record is gone.
    if (!deps.state.attach(msg.terminalId, term)) {
      deps.postMessage({ type: "agentManager.terminal.close", terminalId: msg.terminalId })
    }
    return
  }
  deps.state.add(key === LOCAL ? null : key, term)
  deps.onCreated?.(target, msg.terminalId, msg.projectId)
  // A late reply belongs in its owner's tab strip, not the visible context.
  if (deps.state.currentKey() !== key) return
  deps.rememberSession?.()
  deps.saveTabMemory()
  deps.setSelection(target)
  deps.activate(msg.terminalId)
}

function handleScriptTerminals(deps: TerminalMessageHandlerDeps, msg: ScriptTerminalsMessage) {
  const added = deps.state.syncScripts(msg.terminals)
  for (const term of added) {
    if (deps.state.scriptStatus(term.id)?.state === "running") deps.onScriptRunning?.(term.contextKey, term.id)
  }
}

/**
 * Wire handlers for the inbound terminal messages. Returns a dispatcher
 * that accepts each message type and returns true if it handled the
 * payload. Keeps all the terminal-specific routing logic out of the
 * main webview component.
 */
export function createTerminalMessageHandler(deps: TerminalMessageHandlerDeps) {
  return (msg: ExtensionMessage): boolean => {
    if (msg.type === "agentManager.terminal.created") {
      handleCreated(deps, msg)
      return true
    }
    if (msg.type === "agentManager.scriptTerminals") {
      handleScriptTerminals(deps, msg)
      return true
    }
    if (msg.type === "agentManager.terminal.closed") {
      const removed = deps.state.remove(msg.terminalId)
      if (deps.state.activeId() === msg.terminalId) deps.state.setActiveId(undefined)
      if (removed?.placement === "side") deps.onSideClosed?.(removed.contextKey, msg.terminalId)
      return true
    }
    if (msg.type === "agentManager.terminal.error") {
      const context = msg.createId ? deps.state.contextFor(msg.createId) : undefined
      const request = msg.createId ? deps.state.completeSide(msg.createId) : undefined
      if (msg.createId && context) deps.state.remove(msg.createId)
      if (request) deps.onSideError?.(request.contextKey)
      deps.showError(msg.message)
      return true
    }
    if (msg.type === "agentManager.terminal.destinationChanged") {
      deps.onDestinationChanged?.(msg.destination)
      return true
    }
    // The initial destination rides along on the state message. Claimed
    // here so the main webview handler stays free of terminal settings,
    // but reported as unhandled because the rest of that payload belongs
    // to the other subscribers.
    if (msg.type === "agentManager.state" && msg.terminalDestination) {
      deps.onDestinationChanged?.(msg.terminalDestination)
      return false
    }
    return false
  }
}
