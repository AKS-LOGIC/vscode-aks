/**
 * Event/message type definitions shared by the SSE mapping helpers.
 */
import type { Event } from "@aks-copilot/sdk/v2/client"
import type { SyncPayload } from "../services/cli-backend/sdk-sse-adapter"
import type { IndexingStatus } from "../services/cli-backend/types"
import type { PartBatch, PartUpdate } from "../aks-copilot-provider/session-stream-scheduler"
import type { PartRemove } from "../shared/stream-messages"
import { sessionToWebview } from "./session-view"

type SyncEventMessageUpdated = Extract<SyncPayload, { name: "message.updated.1" }>
type SyncEventMessageRemoved = Extract<SyncPayload, { name: "message.removed.1" }>
type SyncEventMessagePartUpdated = Extract<SyncPayload, { name: "message.part.updated.1" }>
type SyncEventMessagePartRemoved = Extract<SyncPayload, { name: "message.part.removed.1" }>
type SyncEventSessionCreated = Extract<SyncPayload, { name: "session.created.1" }>
type SyncEventSessionUpdated = Extract<SyncPayload, { name: "session.updated.1" }>
type SyncEventSessionDeleted = Extract<SyncPayload, { name: "session.deleted.1" }>

export type SyncEvent =
  | SyncEventMessageUpdated
  | SyncEventMessageRemoved
  | SyncEventMessagePartUpdated
  | SyncEventMessagePartRemoved
  | SyncEventSessionCreated
  | SyncEventSessionUpdated
  | SyncEventSessionDeleted

export type StreamEvent = Event | SyncEvent

export type PartEvent =
  | Extract<Event, { type: "message.part.delta" }>
  | SyncEventMessagePartUpdated
  | SyncEventMessagePartRemoved

export type WebviewMessage =
  | PartUpdate
  | PartBatch
  | PartRemove
  | {
      type: "indexingStatusLoaded"
      status: IndexingStatus
    }
  | {
      type: "messageCreated"
      message: Record<string, unknown>
    }
  | { type: "sessionStatus"; sessionID: string; status: string; attempt?: number; message?: string; next?: number }
  | { type: "sessionWakeup"; sessionID: string; pending: number }
  | {
      type: "sessionTurnClosed"
      sessionID: string
      eventID: string
      reason: "completed" | "error" | "interrupted" | "superseded"
      parentID?: string
    }
  | {
      type: "permissionRequest"
      permission: {
        id: string
        sessionID: string
        toolName: string
        patterns: string[]
        always: string[]
        args: Record<string, unknown>
        message: string
        tool?: { messageID: string; callID: string }
      }
    }
  | { type: "todoUpdated"; sessionID: string; items: unknown[] }
  | {
      type: "questionRequest"
      question: { id: string; sessionID: string; questions: unknown[]; blocking?: boolean; tool?: unknown }
    }
  | { type: "questionResolved"; requestID: string }
  | {
      type: "suggestionRequest"
      suggestion: {
        id: string
        sessionID: string
        text: string
        actions: unknown[]
        blocking?: boolean
        tool?: unknown
      }
    }
  | { type: "suggestionResolved"; requestID: string }
  | { type: "suggestionError"; requestID: string }
  | { type: "permissionResolved"; permissionID: string }
  | { type: "permissionError"; permissionID: string; stale?: boolean }
  | { type: "sessionCreated"; session: ReturnType<typeof sessionToWebview>; draftID?: string }
  | { type: "sessionUpdated"; session: ReturnType<typeof sessionToWebview> }
  | { type: "sessionDeleted"; sessionID: string }
  | { type: "messageRemoved"; sessionID: string; messageID: string }
  | { type: "sessionError"; eventID: string; sessionID?: string; error?: unknown }
  | {
      type: "sandboxStatus"
      sessionID: string
      directory: string
      enabled: boolean
      available: boolean
      reason?: string
      version: number
    }
  | null
