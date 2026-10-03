/**
 * Mapping from backend SSE/sync events to webview messages.
 */
import type { Event } from "@aks-copilot/sdk/v2/client"
import type { SyncPayload } from "../services/cli-backend/sdk-sse-adapter"
import type { CloudSessionMessage } from "../services/cli-backend/types"
import { sessionToWebview } from "./session-view"
import type { PartEvent, StreamEvent, SyncEvent, WebviewMessage } from "./types"

function mapPartEvent(event: PartEvent, sessionID: string | undefined): WebviewMessage {
  if (event.type === "sync") {
    if (event.name === "message.part.updated.1") {
      const part = event.data.part
      return {
        type: "partUpdated",
        sessionID: event.data.sessionID,
        messageID: part.messageID,
        part,
      }
    }
    return {
      type: "partRemoved",
      sessionID: event.data.sessionID,
      messageID: event.data.messageID,
      partID: event.data.partID,
    }
  }
  if (!sessionID) return null
  const props = event.properties
  return {
    type: "partUpdated",
    sessionID: props.sessionID,
    messageID: props.messageID,
    part: { id: props.partID, type: "text", messageID: props.messageID, text: props.delta },
    delta: { type: "text-delta", textDelta: props.delta },
  }
}

function statusExtra(info: Extract<Event, { type: "session.status" }>["properties"]["status"]) {
  if (info.type === "retry") return { attempt: info.attempt, message: info.message, next: info.next }
  if (info.type === "offline") return { message: info.message }
  return {}
}

function mapSyncEvent(event: SyncEvent, sessionID: string | undefined): WebviewMessage {
  switch (event.name) {
    case "message.updated.1": {
      const info = event.data.info
      return {
        type: "messageCreated",
        message: {
          ...info,
          createdAt: new Date(info.time.created).toISOString(),
        },
      }
    }
    case "message.removed.1":
      return {
        type: "messageRemoved",
        sessionID: event.data.sessionID,
        messageID: event.data.messageID,
      }
    case "message.part.updated.1":
    case "message.part.removed.1":
      return mapPartEvent(event, sessionID)
    case "session.created.1":
      return {
        type: "sessionCreated",
        session: sessionToWebview(event.data.info),
      }
    case "session.updated.1":
      return null
    case "session.deleted.1":
      return {
        type: "sessionDeleted",
        sessionID: event.data.sessionID,
      }
    default:
      return null
  }
}

export function mapSSEEventToWebviewMessage(event: StreamEvent, sessionID: string | undefined): WebviewMessage {
  if (event.type === "sync") return mapSyncEvent(event, sessionID)
  if (event.type === "message.part.delta") return mapPartEvent(event, sessionID)
  switch (event.type) {
    case "session.status": {
      const info = event.properties.status
      const status = info.type
      const extra = statusExtra(info)
      return {
        type: "sessionStatus" as const,
        sessionID: event.properties.sessionID,
        status,
        ...extra,
      }
    }
    case "session.wakeup":
      return {
        type: "sessionWakeup" as const,
        sessionID: event.properties.sessionID,
        pending: event.properties.pending,
      }
    case "session.turn.close":
      return {
        type: "sessionTurnClosed",
        sessionID: event.properties.sessionID,
        eventID: event.id,
        reason: event.properties.reason,
        ...(event.properties.parentID ? { parentID: event.properties.parentID } : {}),
      }
    case "permission.asked":
      return {
        type: "permissionRequest",
        permission: {
          id: event.properties.id,
          sessionID: event.properties.sessionID,
          toolName: event.properties.permission,
          patterns: event.properties.patterns ?? [],
          always: event.properties.always ?? [],
          args: event.properties.metadata,
          message: `Permission required: ${event.properties.permission}`,
          tool: event.properties.tool,
        },
      }
    case "permission.replied":
      return {
        type: "permissionResolved",
        permissionID: event.properties.requestID,
      }
    case "todo.updated":
      return {
        type: "todoUpdated",
        sessionID: event.properties.sessionID,
        items: event.properties.todos,
      }
    case "question.asked":
      return {
        type: "questionRequest",
        question: {
          id: event.properties.id,
          sessionID: event.properties.sessionID,
          questions: event.properties.questions,
          blocking: event.properties.blocking,
          tool: event.properties.tool,
        },
      }
    case "question.replied":
    case "question.rejected":
      return {
        type: "questionResolved",
        requestID: event.properties.requestID,
      }
    case "suggestion.shown":
      return {
        type: "suggestionRequest",
        suggestion: {
          id: event.properties.id,
          sessionID: event.properties.sessionID,
          text: event.properties.text,
          actions: event.properties.actions,
          blocking: event.properties.blocking,
          tool: event.properties.tool,
        },
      }
    case "suggestion.accepted":
    case "suggestion.dismissed":
      return {
        type: "suggestionResolved",
        requestID: event.properties.requestID,
      }
    case "session.error": {
      return {
        type: "sessionError",
        eventID: event.id,
        sessionID: event.properties.sessionID,
        error: event.properties.error,
      }
    }
    case "sandbox.status.changed":
      return {
        type: "sandboxStatus",
        sessionID: event.properties.sessionID,
        directory: event.properties.directory,
        enabled: event.properties.enabled,
        available: event.properties.available,
        reason: event.properties.reason,
        version: event.properties.version,
      }
    case "indexing.status":
      return {
        type: "indexingStatusLoaded",
        status: event.properties.status,
      }
    default:
      return null
  }
}

export function mapCloudSessionMessageToWebviewMessage(message: CloudSessionMessage) {
  return {
    id: message.info.id,
    sessionID: message.info.sessionID,
    role: message.info.role as "user" | "assistant",
    parts: message.parts,
    createdAt: message.info.time?.created
      ? new Date(message.info.time.created).toISOString()
      : new Date().toISOString(),
    time: message.info.time,
    cost: message.info.cost,
    tokens: message.info.tokens,
  }
}

/**
 * Check whether an SSE event belongs to a different project and should be dropped.
 * Returns true when the event carries a projectID that does not match the expected one.
 * When expectedProjectID is undefined (not yet resolved), nothing is filtered.
 */
export function isEventFromForeignProject(
  event: StreamEvent | SyncPayload,
  expectedProjectID: string | undefined,
): boolean {
  if (!expectedProjectID || event.type !== "sync") return false
  if (event.name === "session.created.1" || event.name === "session.deleted.1") {
    return event.data.info.projectID !== expectedProjectID
  }
  if (event.name !== "session.updated.1") return false
  const project = event.data.info.projectID
  return project !== undefined && project !== expectedProjectID
}
