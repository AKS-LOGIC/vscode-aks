/**
 * Composition root: builds the shared runtime object, wires every feature
 * factory in dependency order, then assembles the public context value.
 */
import type { SessionContextValue } from "../session-types"
import type { SessionRuntime, SessionRuntimeDeps } from "./runtime"
import { createSessionState } from "./session-state"
import { createSessionAccessors } from "./session-state-accessors"
import { createSessionRequests } from "./session-requests"
import { createSessionAgents } from "./session-agents"
import { createSessionModels } from "./session-models"
import { createSessionTimeline } from "./session-timeline"
import { createSessionMessageTools } from "./session-message-tools"
import { createSessionMessageLoad } from "./session-message-load"
import { createSessionLifecycle } from "./session-lifecycle"
import { createSessionLifecycleEvents } from "./session-lifecycle-events"
import { createSessionCloud } from "./session-cloud"
import { createSessionActions } from "./session-actions"
import { createSessionSend } from "./session-send"
import { createSessionControl } from "./session-control"
import { createSessionNavigation } from "./session-navigation"
import { createSessionRevert } from "./session-revert"
import { createSessionDerived } from "./session-derived"
import { createSessionDispatch } from "./session-dispatch"
import { buildSessionValue } from "./session-value"

export interface SessionComposeDeps {
  vscode: any
  server: any
  provider: any
  config: any
  language: any
}

export function composeSession(deps: SessionComposeDeps): SessionContextValue {
  const { vscode, server, provider, config, language } = deps
  const t = (key: string, params?: Record<string, string | number | boolean>) => language.t(key, params)
  const runtimeDeps: SessionRuntimeDeps = {
    post: (message: any) => vscode.postMessage(message),
    onMessage: (handler: (message: any) => void) => vscode.onMessage(handler),
    isConnected: () => server.isConnected(),
  }

  const rt: SessionRuntime = {}
  Object.assign(rt, createSessionState(rt, runtimeDeps))
  rt.post = runtimeDeps.post
  rt.isConnected = runtimeDeps.isConnected
  rt.onMessage = runtimeDeps.onMessage
  rt.connectionState = () => server.connectionState()
  rt.provider = provider
  rt.config = config
  rt.t = t
  rt.vscode = vscode

  Object.assign(rt, createSessionAccessors(rt, runtimeDeps))
  Object.assign(rt, createSessionRequests(rt, { ...runtimeDeps, t }))
  Object.assign(rt, createSessionAgents(rt, runtimeDeps))
  Object.assign(rt, createSessionModels(rt, { ...runtimeDeps, provider, config }))
  Object.assign(rt, createSessionTimeline(rt, { ...runtimeDeps, connectionState: rt.connectionState }))
  Object.assign(rt, createSessionMessageTools(rt))
  Object.assign(rt, createSessionMessageLoad(rt))
  Object.assign(rt, createSessionLifecycle(rt))
  Object.assign(rt, createSessionLifecycleEvents(rt))
  Object.assign(rt, createSessionCloud(rt, runtimeDeps))
  Object.assign(rt, createSessionActions(rt, { ...runtimeDeps, t }))
  Object.assign(rt, createSessionSend(rt, runtimeDeps))
  Object.assign(rt, createSessionControl(rt, runtimeDeps))
  Object.assign(rt, createSessionNavigation(rt, { ...runtimeDeps, vscode }))
  Object.assign(rt, createSessionRevert(rt, runtimeDeps))
  Object.assign(rt, createSessionDerived(rt, { ...runtimeDeps, provider, t }))
  Object.assign(rt, createSessionDispatch(rt, { ...runtimeDeps, t }))

  return buildSessionValue(rt)
}
