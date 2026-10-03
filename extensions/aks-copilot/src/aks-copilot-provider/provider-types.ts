import * as vscode from "vscode"
import type { Agent, Config, Event } from "@aks-copilot/sdk/v2/client"
import type { ConfigTarget } from "./config-bindings"
import { parseFeedback } from "../shared/browser-feedback"
import { normalize, type SSEPayload, type SyncPayload, type WirePayload } from "../services/cli-backend/sdk-sse-adapter"
import { withGlobalSpeechToText, type SpeechToTextConfig } from "../speech-to-text/source"

/**
 * Provider-local types, constants, and pure helpers for the aks-copilot sidebar
 * provider. Extracted from `aks-copilot-provider.ts` so that file stays within
 * the modularity budget; behavior is unchanged.
 */

export type ReviewCommentsHandler = (
  comments: unknown[],
  autoSend: boolean,
  sessionID?: string,
  directory?: string,
) => void

export type MessageLoadMode = "replace" | "prepend" | "focus" | "reconcile"
export type ContextMessage = { contextDirectory?: unknown }
export type TypedWebviewMessage = {
  type: string
  value?: unknown
}

export type WebviewMessage = Parameters<Parameters<vscode.Webview["onDidReceiveMessage"]>[0]>[0]

export function feedbackMessage(message: { text: string; review?: unknown; browserFeedback?: unknown }) {
  return parseFeedback({ review: message.review, browserFeedback: message.browserFeedback }, message.text)
}

export type SendWebviewMessage = {
  type: "sendMessage"
  text: string
  messageID?: unknown
  sessionID?: string
  draftID?: unknown
  providerID?: string
  modelID?: string
  agent?: string
  variant?: string
  files?: unknown
  review?: unknown
  browserFeedback?: unknown
  agentManagerContext?: unknown
  contextDirectory?: unknown
  injectedTitle?: unknown
}
export type ConfigSnapshot = {
  effective: Config
  targets: { global: ConfigTarget; project: ConfigTarget }
}

// Helper to map agent data to the subset of fields sent to the webview
export const mapAgent = (a: Agent) => ({
  name: a.name,
  displayName: a.displayName,
  source: a.source,
  description: a.description,
  mode: a.mode,
  native: a.native,
  hidden: a.hidden,
  color: a.color,
  deprecated: a.deprecated,
  permission: a.permission,
  model: a.model,
})

// message.part.* events are always session-scoped; drop them when the session is unknown.
export const SESSION_SCOPED_PART_EVENTS = new Set(["message.part.updated", "message.part.delta", "message.part.removed"])
// Settings read when the backend starts; changing them requires a restart.
export const BROWSER_SEARCH_RESTART_KEYS = new Set([
  "searchViaBrowser",
  "searchEngine",
  "searchEngineCustomUrl",
  "browserAutomation.mode",
])
export const isSessionScopedPartEvent = (type: string) => SESSION_SCOPED_PART_EVENTS.has(type)
// Events that change the activity state of a sidebar row: status, outcome, input requests, and wakeups.
export const ACTIVITY_EVENTS = new Set<string>([
  "session.status",
  "session.deleted",
  "session.wakeup",
  "session.turn.close",
  "session.error",
  "permission.asked",
  "permission.replied",
  "question.asked",
  "question.replied",
  "question.rejected",
  "suggestion.shown",
  "suggestion.accepted",
  "suggestion.dismissed",
])

export type RawSyncPayload = Extract<WirePayload, { type: "sync" }>
export type LegacySyncEvent =
  | {
      id: string
      type: "message.updated"
      properties: Extract<SyncPayload, { name: "message.updated.1" }>["data"]
    }
  | {
      id: string
      type: "message.removed"
      properties: Extract<SyncPayload, { name: "message.removed.1" }>["data"]
    }
  | {
      id: string
      type: "message.part.updated"
      properties: Extract<SyncPayload, { name: "message.part.updated.1" }>["data"]
    }
  | {
      id: string
      type: "message.part.removed"
      properties: Extract<SyncPayload, { name: "message.part.removed.1" }>["data"]
    }
  | {
      id: string
      type: "session.created"
      properties: Extract<SyncPayload, { name: "session.created.1" }>["data"]
    }
  | {
      source: "sync"
      id: string
      seq: number
      type: "session.updated"
      properties: Extract<SyncPayload, { name: "session.updated.1" }>["data"]
    }
  | {
      id: string
      type: "session.deleted"
      properties: Extract<SyncPayload, { name: "session.deleted.1" }>["data"]
    }

export type ProviderEvent = Event | LegacySyncEvent

export function isLegacySyncEvent(event: ProviderEvent): event is LegacySyncEvent {
  if (event.type === "session.updated") return "source" in event && event.source === "sync"
  return (
    event.type === "message.updated" ||
    event.type === "message.removed" ||
    event.type === "message.part.updated" ||
    event.type === "message.part.removed" ||
    event.type === "session.created" ||
    event.type === "session.deleted"
  )
}

export function unwrapSyncEvent(event: SSEPayload | RawSyncPayload): ProviderEvent | undefined {
  if (event.type !== "sync") return event
  const payload = "syncEvent" in event ? normalize(event) : event

  switch (payload.name) {
    case "message.updated.1":
      return { id: payload.id, type: "message.updated", properties: payload.data }
    case "message.removed.1":
      return { id: payload.id, type: "message.removed", properties: payload.data }
    case "message.part.updated.1":
      return { id: payload.id, type: "message.part.updated", properties: payload.data }
    case "message.part.removed.1":
      return { id: payload.id, type: "message.part.removed", properties: payload.data }
    case "session.created.1":
      return { id: payload.id, type: "session.created", properties: payload.data }
    case "session.updated.1":
      return { source: "sync", id: payload.id, seq: payload.seq, type: "session.updated", properties: payload.data }
    case "session.deleted.1":
      return { id: payload.id, type: "session.deleted", properties: payload.data }
    default:
      return undefined
  }
}

export type ContextRequestMessage =
  | { type: "requestFileSearch"; query: string; requestId: string; sessionID?: string }
  | { type: "requestSessionSearch"; requestId: string; sessionID?: string }
  | { type: "requestFilePicker"; requestId: string }
  | { type: "requestTerminalContext"; requestId: string; sessionID?: string; agentManagerContext?: string }

export const SPEECH_CONFIG_MESSAGES = new Set(["configLoaded", "configUpdated", "configUpdateFailed"])

/**
 * A project overlay must not enable or redirect custom voice input. The webview
 * only sees the global speech-to-text values, matching what the host resolves.
 */
export function withGlobalSpeechToTextMessage(message: unknown): unknown {
  if (!message || typeof message !== "object") return message
  const msg = message as { type?: unknown; config?: unknown; globalConfig?: unknown }
  if (typeof msg.type !== "string" || !SPEECH_CONFIG_MESSAGES.has(msg.type)) return message
  if (!msg.config || typeof msg.config !== "object") return message
  const global =
    msg.globalConfig && typeof msg.globalConfig === "object" ? (msg.globalConfig as SpeechToTextConfig) : undefined
  return { ...msg, config: withGlobalSpeechToText(msg.config as SpeechToTextConfig, global) }
}
