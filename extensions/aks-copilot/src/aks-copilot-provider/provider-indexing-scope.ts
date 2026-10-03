import { aks_copilot_provider_handle_create_session } from "./provider-handle-create-session"
import type { Session } from "./provider-external-types"
import type { IndexingStatus } from "../services/cli-backend/types"
import { sameDirectory } from "../aks-copilot-provider-utils"
import { retry } from "../services/cli-backend/retry"
import { matchFollowup } from "./followup-session"
import { loadCommands } from "./commands"
import { childID } from "./task-session"
import { failure } from "../services/task-cleanup/failure"
import { ACTIVITY_EVENTS, type ProviderEvent } from "./provider-types"

export class aks_copilot_provider_indexing_scope extends aks_copilot_provider_handle_create_session {
  protected get indexingScope() {
    const source = this.getWorkspaceDirectory(this.currentSession?.id)
    const target = this.indexingTarget
    if (target && (target.source === source || sameDirectory(target.source, source))) return target
    return { source, directory: source, projectId: undefined }
  }


  protected routed(event: ProviderEvent, directory?: string): boolean {
    if (!ACTIVITY_EVENTS.has(event.type)) return false
    const props = event.properties
    const sid = "sessionID" in props && typeof props.sessionID === "string" ? props.sessionID : undefined
    return sid !== undefined && this.owned(sid, directory)
  }


  protected resolveEventSessionId(event: ProviderEvent): string | undefined {
    switch (event.type) {
      case "session.created":
      case "session.updated":
      case "session.deleted":
        return event.properties.sessionID
      case "message.updated":
        this.connectionService.recordMessageSessionId(event.properties.info.id, event.properties.sessionID)
        return event.properties.sessionID
      case "message.removed":
      case "message.part.updated":
      case "message.part.removed":
        return event.properties.sessionID
      default:
        return this.connectionService.resolveEventSessionId(event)
    }
  }


  public isSessionRouteAmbiguous(sessionId: string): boolean {
    return this.opts.routeService?.isSessionAmbiguous(sessionId) ?? false
  }

  /** Exact directory for a project-qualified session ref, or undefined. */

  protected isCurrentProjectSession(sessionID: string): boolean {
    if (!this.opts.projectQualifier || !this.opts.routeService) return true
    if (this.isSessionRouteAmbiguous(sessionID)) return false
    const directory = this.opts.routeService.trySessionDirectory(sessionID)
    return !directory || this.isCurrentProjectDirectory(directory)
  }


  protected matchesPendingFollowup(session: Session) {
    return matchFollowup({
      pending: this.pendingFollowup,
      dir: session.directory,
      now: Date.now(),
      parentID: session.parentID,
    })
  }


  protected adoptPendingFollowup(session: Session) {
    const now = Date.now()
    const match = this.matchesPendingFollowup(session)
    if (!match) {
      if (
        this.pendingFollowup &&
        !matchFollowup({ pending: this.pendingFollowup, dir: this.pendingFollowup.dir, now })
      ) {
        this.pendingFollowup = null
      }
      return false
    }

    this.pendingFollowup = null
    this.trackDirectory(session.id, session.directory)
    for (const cb of this.followupListeners) cb(session, session.directory)
    this.registerSession(session, true)
    void this.handleLoadMessages(session.id)
    return true
  }


  protected postModelUsageChanged(event: ProviderEvent, sessionID: string | undefined): boolean {
    if (!sessionID || this.trackedSessionIds.has(sessionID)) return false
    if (event.type === "session.created") {
      const parent = event.properties.info.parentID
      if (!parent || !this.modelUsageSessionIds.has(parent)) return false
      this.modelUsageSessionIds.add(sessionID)
      this.postMessage({ type: "sessionModelUsageChanged", sessionID })
      return true
    }
    if (!this.modelUsageSessionIds.has(sessionID)) return false
    if (event.type === "message.part.updated") {
      const part = event.properties.part as {
        type?: string
        tool?: string
        metadata?: { sessionId?: string }
        state?: { metadata?: { sessionId?: string } }
      }
      const child = childID(part)
      if (child && !this.modelUsageSessionIds.has(child)) {
        this.modelUsageSessionIds.add(child)
        this.postMessage({ type: "sessionModelUsageChanged", sessionID: child })
        return true
      }
    }
    const changed =
      event.type === "message.removed" ||
      event.type === "message.part.removed" ||
      event.type === "session.deleted" ||
      (event.type === "message.part.updated" && event.properties.part.type === "step-finish")
    if (!changed) return false
    if (event.type === "session.deleted") this.modelUsageSessionIds.delete(sessionID)
    this.postMessage({ type: "sessionModelUsageChanged", sessionID })
    return true
  }

  /**
   * Handle SSE events from the CLI backend.
   * Filters events by project ID and tracked session IDs so each webview only sees its own sessions.
   */

  protected refreshGitStatusFromPart(
    event: Extract<ProviderEvent, { type: "message.part.updated" }>,
    sessionID?: string,
  ) {
    void this.refreshGitStatusFromParts([event.properties.part], sessionID)
  }


  protected async fetchAndSendSkills(): Promise<void> {
    if (!this.client) {
      if (this.cachedSkillsMessage) {
        this.postMessage(this.cachedSkillsMessage)
      }
      return
    }

    try {
      const workspaceDir = this.getWorkspaceDirectory()
      const { data: skills } = await retry(() =>
        this.client!.app.skills({ directory: workspaceDir }, { throwOnError: true }),
      )

      const message = {
        type: "skillsLoaded",
        skills,
      }
      this.cachedSkillsMessage = message
      this.postMessage(message)
    } catch (error) {
      console.error("[aks-copilot New] aks_copilot_provider: Failed to fetch skills:", error)
    }
  }


  protected async fetchAndSendCommands(): Promise<void> {
    if (!this.client) {
      if (this.cachedCommandsMessage) {
        this.postMessage(this.cachedCommandsMessage)
      }
      return
    }

    try {
      const dir = this.getWorkspaceDirectory()
      const message = await loadCommands(this.client, dir)

      this.cachedCommandsMessage = message
      this.postMessage(message)
    } catch (error) {
      console.error("[aks-copilot New] aks_copilot_provider: Failed to fetch commands:", error)
    }
  }

  /**
   * Remove a skill via the CLI backend (deletes from disk + clears cache), then refresh.
   * Returns true on success, false on failure.
   * On failure, re-fetches skills so the webview reverts to the authoritative state.
   */

  protected async syncIndexingConsent(
    dir: string,
    enabled: boolean,
    config: { baseUrl: string; password: string },
  ): Promise<IndexingStatus> {
    const auth = Buffer.from(`kilo:${config.password}`).toString("base64")
    const res = await fetch(`${config.baseUrl}/indexing/consent`, {
      method: "PUT",
      headers: {
        Authorization: `Basic ${auth}`,
        "Content-Type": "application/json",
        "x-aks-copilot-directory": encodeURIComponent(dir),
      },
      body: JSON.stringify({ enabled }),
    })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return (await res.json()) as IndexingStatus
  }

}
