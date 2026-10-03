import { aks_copilot_provider_fetch_and_send_indexing_status } from "./provider-fetch-and-send-indexing-status"
import { MEMORY_TRANSIENT } from "./provider-external-types"
import type { Config } from "./provider-external-types"
import { mapSSEEventToWebviewMessage, sameDirectory } from "../aks-copilot-provider-utils"
import { slimInfo, slimPart } from "./slim-metadata"
import { childID } from "./task-session"
import { handleNetworkEvent } from "./network"
import * as McpOAuth from "./mcp-oauth"
import type { Agent } from "./provider-external-types"
import { isSessionScopedPartEvent, isLegacySyncEvent, type ProviderEvent } from "./provider-types"

export class aks_copilot_provider_handle_event extends aks_copilot_provider_fetch_and_send_indexing_status {
  protected handleEvent(event: ProviderEvent, directory?: string): void {
    if (event.type === "indexing.status") {
      const target = this.indexingScope
      if (directory && !sameDirectory(directory, target.directory)) return
      this.indexingStatusRequest++
      const message = {
        type: "indexingStatusLoaded",
        status: event.properties.status,
        projectId: target.projectId,
      }
      this.cachedIndexingStatusMessage = message
      this.postMessage(message)
      return
    }

    if (event.type === "aks-copilot-sessions.remote-status-changed") {
      this.remoteService?.updateFromEvent({ enabled: event.properties.enabled, connected: event.properties.connected })
      return
    }

    if (event.type === "memory.status" || event.type === "memory.updated" || event.type === "memory.error") {
      const props = event.properties as { sessionID?: unknown; detail?: unknown; reason?: unknown }
      const eventSessionID = typeof props.sessionID === "string" ? props.sessionID : undefined
      const active = this.currentSession?.id
      const local =
        !directory || sameDirectory(directory, this.getProjectDirectory(active) ?? this.getWorkspaceDirectory(active))
      const trackedById = Boolean(eventSessionID && this.trackedSessionIds.has(eventSessionID))
      // Directory-scoped events (enable/disable/rebuild/configure/purge) carry no
      // sessionID, so also match any tracked session sharing the event directory —
      // e.g. a non-active Agent Manager tab on the same worktree.
      const trackedByDir = directory
        ? [...this.sessionDirectories.entries()]
            .filter(([sid, dir]) => this.trackedSessionIds.has(sid) && sameDirectory(directory, dir))
            .map(([sid]) => sid)
        : []
      const tracked = trackedById || trackedByDir.length > 0
      if (!local && !tracked) return
      if (trackedById && eventSessionID && directory) this.trackDirectory(eventSessionID, directory)
      const targets = new Set<string | undefined>()
      if (trackedById && eventSessionID) targets.add(eventSessionID)
      for (const sid of trackedByDir) targets.add(sid)
      if (local && active) targets.add(active)
      if (targets.size === 0 && local) targets.add(undefined)
      const transient = event.type === "memory.error" && props.reason === MEMORY_TRANSIENT
      const detail = transient
        ? undefined
        : props.detail && typeof props.detail === "object"
          ? props.detail
          : event.type === "memory.error" && typeof props.reason === "string"
            ? { type: "error", message: props.reason, reason: props.reason }
            : undefined
      for (const sessionID of targets) {
        if (detail) {
          this.postMessage({
            type: "memoryEvent",
            sessionID,
            detail,
          })
        }
        void this.memory.fetch(sessionID)
      }
      return
    }

    // Drop session events from other projects before any tracking logic.
    // This must come first: the trackedSessionIds guard below would otherwise
    // let a foreign session through if it was accidentally tracked.
    if (
      directory &&
      directory !== "global" &&
      !this.isCurrentProjectDirectory(directory) &&
      !this.routed(event, directory)
    )
      return
    if (
      this.projectID &&
      (!this.opts.projectQualifier || !directory) &&
      (event.type === "session.created" || event.type === "session.updated") &&
      event.properties.info.projectID !== undefined &&
      event.properties.info.projectID !== null &&
      event.properties.info.projectID !== this.projectID
    ) {
      return
    }

    if (event.type === "mcp.browser.open.failed") {
      McpOAuth.openMcpOAuthUrlOnce(event.properties.url)
      return
    }

    if (event.type === "message.updated") {
      this.confirmations.confirm(event.properties.info.id)
    }

    // session.status events pass the onEventFiltered pre-filter for all providers (see line 842),
    // so this runs on every aks_copilot_provider instance — including the Settings panel which has no
    // tracked sessions. Update sessionStatusMap and forward to webview before the
    // trackedSessionIds guard so the Settings panel's allStatusMap stays current for the
    // busy-session warning on Save.
    if (event.type === "session.status") {
      const sid = event.properties.sessionID
      if (this.removedSessionIds.has(sid)) return
      const status = event.properties.status
      this.mark(sid, directory)
      this.aborts.observe(sid, status.type, directory)
      this.publish(sid, status)
      return
    }

    // session.wakeup also passes the pre-filter for all providers. Forward it
    // before the trackedSessionIds guard so worktree sessions without an open
    // tab keep their scheduled indicator current.
    if (event.type === "session.wakeup") {
      const sid = event.properties.sessionID
      if (this.removedSessionIds.has(sid)) return
      // Track live sessions too, so a wakeup cancelled while disconnected is
      // still reconciled to zero by the next complete seed.
      if (event.properties.pending > 0) this.wakeupSessions.add(sid)
      else this.wakeupSessions.delete(sid)
      // While a seed is in flight, remember the live pending count. It is newer
      // than the seed response and must win over the seed's reconcile step.
      if (this.wakeupSeeding) this.wakeupLive.set(sid, event.properties.pending)
      this.postMessage({ type: "sessionWakeup", sessionID: sid, pending: event.properties.pending })
      return
    }

    // Extract sessionID from the event
    if (event.type === "session.created" && this.adoptPendingFollowup(event.properties.info)) {
      return
    }

    const sessionID = this.resolveEventSessionId(event)

    // Events without sessionID (server.connected, server.heartbeat, indexing.status) → always forward
    // Events with sessionID → only forward if this webview tracks that session
    // message.part.* events are always session-scoped; drop if session unknown.
    if (!sessionID && isSessionScopedPartEvent(event.type)) return
    if (this.postModelUsageChanged(event, sessionID)) return
    if (event.type !== "session.deleted" && sessionID && !this.trackedSessionIds.has(sessionID)) return

    // Streamed tool input becomes pending part updates, so a tool row shows its
    // arguments while the model still generates them.
    if (event.type === "session.next.tool.input.delta") {
      if (sessionID) this.inputs.delta(event.properties)
      return
    }

    if (event.type === "message.part.updated") this.refreshGitStatusFromPart(event, sessionID)

    if (event.type === "session.updated" && typeof event.properties.info.cost === "number") {
      const cost = this.costs.setSessionCost(event.properties.sessionID, event.properties.info.cost)
      this.requestCostAlert(event.properties.sessionID, cost)
    }

    if (event.type === "session.updated") {
      // Full bus snapshots duplicate sync patches with the same event ID but no sequence metadata.
      if (!isLegacySyncEvent(event)) return
      const sid = event.properties.sessionID
      const revision = this.revisions.get(sid)
      const versioned = event.seq > 0 || (revision?.seq ?? 0) > 0
      if (revision && (versioned ? event.seq <= revision.seq : event.id <= revision.id)) return
      this.revisions.set(sid, { id: event.id, seq: event.seq })
    }

    // Refresh provider and agent lists when the server signals a state disposal
    if (event.type === "global.disposed") {
      void this.reloadAfterAuthChange()
      return
    }

    if (event.type === "server.instance.disposed") {
      const props = event.properties as Record<string, unknown> | null
      const dir = typeof props?.directory === "string" ? props.directory : undefined
      if (dir) for (const sid of this.aborts.dispose(dir)) this.sessionStatusMap.set(sid, "idle")
      if (dir && !sameDirectory(dir, this.getWorkspaceDirectory())) return
      void this.reloadAfterAuthChange()
      return
    }

    // Config was updated without a full dispose (e.g. permission-only save).
    // Fetch and push the updated config + refresh agents and providers so the
    // Settings panel and mode/model pickers reflect the change.
    if (event.type === "global.config.updated") {
      void Promise.all([this.fetchAndSendConfigUpdated(), this.fetchAndSendAgents(), this.fetchAndSendProviders()])
      return
    }

    // Forward relevant events to webview
    // Side effects that must happen before the webview message is sent
    if (event.type === "message.updated") {
      const info = event.properties.info
      const value = info.role === "assistant" ? info.cost : undefined
      const cost = this.updateMessageCost(event.properties.sessionID, info.id, info.role, value)
      if (cost !== undefined) this.requestCostAlert(event.properties.sessionID, cost)
    }
    if (event.type === "message.removed") {
      this.removeMessageCost(event.properties.messageID)
    }
    if (event.type === "session.created" && !this.currentSession) {
      this.setCurrentSession(event.properties.info)
      this.contextSessionID = event.properties.info.id
      this.trackedSessionIds.add(event.properties.info.id)
    }
    if (event.type === "session.updated" && this.currentSession?.id === event.properties.sessionID) {
      this.setCurrentSession(event.properties.info)
      this.contextSessionID = event.properties.sessionID
    }
    if (event.type === "session.deleted") {
      const sid = event.properties.sessionID
      this.trackedSessionIds.delete(sid)
      this.modelUsageSessionIds.delete(sid)
      this.sessionDirectories.delete(sid)
      this.connectionService.pruneSession(sid)
      this.costs.onSessionDeleted(sid)
    }

    // Auto-adopt child sessions as soon as the task tool part reveals their ID.
    // This means the child's permission/question events are tracked immediately —
    // before the webview renderer has a chance to call syncSession — eliminating
    // the race where the child blocks on a prompt that the UI never sees.
    if (event.type === "message.part.updated") {
      const part = event.properties.part as {
        type?: string
        tool?: string
        metadata?: { sessionId?: string }
        state?: { metadata?: { sessionId?: string } }
        sessionID?: string
      }
      const childId = childID(part)
      if (childId && !this.trackedSessionIds.has(childId)) {
        console.log("[aks-copilot New] aks_copilot_provider: 🔗 Auto-adopting child session from task tool", { childId })
        void this.handleSyncSession(childId, part.sessionID ?? sessionID)
      }
    }

    // Drop the per-session caches for deleted sessions so a late
    // handleLoadMessages response (or any other guarded read) can't resurrect
    // transcript state for a session the webview just cleaned up. The
    // prefilter lets session.deleted through without re-tracking, and the
    // handleEvent guard does the same — this is the matching prune.
    if (event.type === "session.deleted" && sessionID) {
      this.pruneDeletedSession(sessionID)
    }

    if (!isLegacySyncEvent(event)) {
      const props = event.properties
      handleNetworkEvent(
        event.type,
        {
          id: "id" in props && typeof props.id === "string" ? props.id : undefined,
          sessionID: "sessionID" in props && typeof props.sessionID === "string" ? props.sessionID : undefined,
          requestID: "requestID" in props && typeof props.requestID === "string" ? props.requestID : undefined,
        },
        this.client,
        (s) => this.getWorkspaceDirectory(s),
      )
    }

    const msg = isLegacySyncEvent(event)
      ? this.mapSyncEventToWebviewMessage(event)
      : mapSSEEventToWebviewMessage(event, sessionID)
    if (!msg) return
    if (msg.type === "partUpdated") {
      this.streams.push({ ...msg, part: this.inputs.track(this.slimPart(msg.part)) })
      return
    }
    const next = msg.type === "messageCreated" ? { ...msg, message: this.slimInfo(msg.message) } : msg
    if (next.type === "sandboxStatus") {
      if (!sameDirectory(next.directory, this.getWorkspaceDirectory(next.sessionID))) return
      this.postMessage({ ...next, revision: ++this.sandboxRevision })
      return
    }
    this.streams.flush(sessionID)
    this.postMessage(next)
    const sid = event.type === "session.turn.close" ? event.properties.sessionID : sessionID
    if (!sid) return
    const status = this.sessionStatusMap.get(sid)
    if (!status || status === "idle") return
    if (
      event.type === "session.turn.close" ||
      (event.type === "message.updated" &&
        event.properties.info.role === "assistant" &&
        event.properties.info.finish === "stop" &&
        event.properties.info.time.completed !== undefined)
    ) {
      this.sync(sid, directory ?? this.getWorkspaceDirectory(sid))
    }
  }

  /** Wait until the webview has sent "webviewReady". Resolves immediately when already ready. */
}
