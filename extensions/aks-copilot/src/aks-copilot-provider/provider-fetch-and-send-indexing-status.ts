import { aks_copilot_provider_indexing_scope } from "./provider-indexing-scope"
import { sessionToWebview } from "../aks-copilot-provider-utils"
import { fetchAndSendNotifications as fetchNotifications, type NotificationsContext } from "./notifications"
import { indexingConsentStore } from "../indexing-consent"
import { type LegacySyncEvent } from "./provider-types"

export class aks_copilot_provider_fetch_and_send_indexing_status extends aks_copilot_provider_indexing_scope {
  protected async fetchAndSendIndexingStatus(directory?: string, projectId?: string): Promise<void> {
    if (!this.client || !this.extensionContext) {
      if (this.cachedIndexingStatusMessage) {
        this.postMessage(this.cachedIndexingStatusMessage)
      }
      return
    }

    const config = this.connectionService.getServerConfig()
    if (!config) return
    const source = this.getWorkspaceDirectory(this.currentSession?.id)
    const dir = directory ?? source
    if (!dir) return
    const target = { source, directory: dir, projectId }
    this.indexingTarget = target

    try {
      const store = indexingConsentStore(this.extensionContext)
      const project = await store.project(dir)
      if (target !== this.indexingScope) return
      target.directory = project.root
      const request = ++this.indexingStatusRequest
      const status = await this.syncIndexingConsent(project.root, store.enabled(project.id), config)
      if (request !== this.indexingStatusRequest || target !== this.indexingScope) return
      const message = {
        type: "indexingStatusLoaded",
        status,
        projectId,
      }
      this.cachedIndexingStatusMessage = message
      this.postMessage(message)
    } catch (error) {
      console.error("[aks-copilot New] aks_copilot_provider: Failed to fetch indexing status:", error)
    }
  }


  protected notificationsContext(): NotificationsContext {
    return {
      context: this.extensionContext,
      client: this.client,
      cached: () => this.cachedNotificationsMessage,
      set: (message) => {
        this.cachedNotificationsMessage = message
      },
      post: (message) => this.postMessage(message),
      notify: (id) => this.connectionService.notifyNotificationDismissed(id),
    }
  }


  protected async fetchAndSendNotifications(): Promise<void> {
    await fetchNotifications(this.notificationsContext())
  }

  // Cloud session methods extracted to aks-copilot-provider/handlers/cloud-session.ts


  protected async reloadAfterAuthChange(): Promise<void> {
    this.invalidateProviderUsage()
    this.invalidateProviders()
    await Promise.all([
      this.fetchAndSendProviders(),
      this.fetchAndSendConfig().then(() =>
        Promise.all([
          this.fetchAndSendAgents(),
          this.fetchAndSendSkills(),
          this.fetchAndSendCommands(),
          this.fetchAndSendIndexingStatus(),
          this.fetchAndSendNotifications(),
        ]),
      ),
    ])
  }

  /** Reload config, skills, agents, and commands from disk by rebooting the project's instances. */

  protected async fetchAndSendConfigUpdated(): Promise<void> {
    if (!this.client || this.connectionState !== "connected") return
    try {
      await this.refreshConfig("configUpdated")
    } catch (error) {
      console.error("[aks-copilot New] aks_copilot_provider: Failed to fetch config after update:", error)
    }
  }

  /**
   * Fetch config warnings from the server and display a single consolidated
   * VS Code warning with a "Show Details" action button.
   * Only shown once per provider lifecycle (flag resets on dispose/re-create, not on SSE reconnect).
   */

  protected updateMessageCost(
    sid: string,
    id: string,
    role: string | undefined,
    cost: number | undefined,
  ): number | undefined {
    if (role !== "assistant" || !Number.isFinite(cost)) return undefined
    return this.costs.updateMessageCost(sid, id, role, cost)
  }


  protected removeMessageCost(id: string): void {
    this.costs.removeMessageCost(id)
  }


  protected pruneDeletedSession(sessionID: string): void {
    this.removedSessionIds.add(sessionID)
    this.trackedSessionIds.delete(sessionID)
    this.openSessionIds.delete(sessionID)
    for (const [key, session] of this.draftSessions) {
      if (session.sid === sessionID) this.draftSessions.delete(key)
    }
    this.streams.drop(sessionID)
    this.visibleTaskStreams.delete(sessionID)
    this.syncedChildSessions.delete(sessionID)
    this.inspectorSessionIds.delete(sessionID)
    this.sessionDirectories.delete(sessionID)
    this.owners.delete(sessionID)
    this.sessionGitDirectories.delete(sessionID)
    this.sessionGitRecoveries.delete(sessionID)
    this.aborts.delete(sessionID)
    this.lastReconciledAt.delete(sessionID)
    this.checkpoints.delete(sessionID)
    this.revisions.delete(sessionID)
    this.refreshes.delete(sessionID)
    this.epochs.delete(sessionID)
    this.sessionStatusMap.delete(sessionID)
    this.costs.onSessionDeleted(sessionID)
    const deletedAlertLimit = this.activeAlerts.get(sessionID)
    if (deletedAlertLimit !== undefined) {
      this.activeAlerts.delete(sessionID)
      this.postMessage({ type: "sessionCostAlertResolved", sessionID: sessionID, limit: deletedAlertLimit })
    }
    this.connectionService.clearPermissionSession(sessionID)
    this.connectionService.pruneSession(sessionID)
    if (this.currentSession?.id === sessionID) {
      this.contextSessionID = undefined
      this.setCurrentSession(null)
    }
    if (this.streams.focused === sessionID) this.focusSession(undefined)
  }

  /**
   * Handle deleting a session.
   */

  protected mapSyncEventToWebviewMessage(event: LegacySyncEvent) {
    switch (event.type) {
      case "message.updated": {
        const info = event.properties.info
        return {
          type: "messageCreated" as const,
          message: {
            ...info,
            createdAt: new Date(info.time.created).toISOString(),
          },
        }
      }
      case "message.removed":
        return {
          type: "messageRemoved" as const,
          sessionID: event.properties.sessionID,
          messageID: event.properties.messageID,
        }
      case "message.part.updated":
        return {
          type: "partUpdated" as const,
          sessionID: event.properties.sessionID,
          messageID: event.properties.part.messageID,
          part: event.properties.part,
        }
      case "message.part.removed":
        return {
          type: "partRemoved" as const,
          sessionID: event.properties.sessionID,
          messageID: event.properties.messageID,
          partID: event.properties.partID,
        }
      case "session.created":
        return {
          type: "sessionCreated" as const,
          session: this.sessionToWebview(event.properties.info),
        }
      case "session.updated":
        return {
          type: "sessionUpdated" as const,
          session: this.sessionToWebview(event.properties.info),
        }
      case "session.deleted":
        return {
          type: "sessionDeleted" as const,
          sessionID: event.properties.sessionID,
        }
    }
  }

}
