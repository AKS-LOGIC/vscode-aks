import { aks_copilot_provider_flush_pending_review_comments } from "./provider-flush-pending-review-comments"
import { costState } from "./provider-cost-state"
import * as vscode from "vscode"
import { MaxCostNudge } from "./provider-external-types"
import { sessionToWebview } from "../aks-copilot-provider-utils"
import { retry } from "../services/cli-backend/retry"
import { slimInfo, slimParts } from "./slim-metadata"
import type { Agent } from "./provider-external-types"
import { type TypedWebviewMessage } from "./provider-types"

export class aks_copilot_provider_handle_model_selector_expanded_message extends aks_copilot_provider_flush_pending_review_comments {
  protected async handleModelSelectorExpandedMessage(message: TypedWebviewMessage): Promise<boolean> {
    if (message.type === "persistModelSelectorExpanded") {
      if (typeof message.value !== "boolean") return true
      await this.extensionContext?.globalState.update("modelSelectorExpanded", message.value)
      this.connectionService.notifyModelSelectorExpandedChanged(message.value)
      return true
    }
    if (message.type === "requestModelSelectorExpanded") {
      const value = this.extensionContext?.globalState.get("modelSelectorExpanded", true) ?? true
      this.postMessage({ type: "modelSelectorExpandedLoaded", value })
      return true
    }
    return false
  }

  /** Notifications settings traffic, kept out of the main switch to bound its complexity. */

  protected handleWebviewFocusMessage(message: TypedWebviewMessage & { focused?: unknown; target?: unknown }): void {
    if (message.type === "webviewFocusChanged") this.latch?.note(message.focused === true)
    if (message.type === "webviewFocusChanged" && this.opts.focusContext) {
      void vscode.commands.executeCommand("setContext", this.opts.focusContext, message.focused === true)
    }
    if (message.type === "webviewFocusChanged" && message.focused === true) {
      if (this.opts.focusTargetContext) this.postMessage({ type: "agentManager.focusContextRequested" })
      return
    }
    if (message.type === "webviewFocusChanged" && message.focused !== true) {
      this.setFocusTarget("other")
      return
    }
    if (message.type !== "agentManagerFocusChanged") return
    const target =
      message.target === "prompt" || message.target === "mainTerminal" || message.target === "sideTerminal"
        ? message.target
        : "other"
    this.latch?.mark(target)
    this.setFocusTarget(target)
  }


  protected releaseChildSession(sessionID: string): void {
    if (
      this.inspectorSessionIds.has(sessionID) ||
      this.visibleTaskStreams.has(sessionID) ||
      this.currentSession?.id === sessionID ||
      this.openSessionIds.has(sessionID)
    ) {
      return
    }
    if (!this.syncedChildSessions.delete(sessionID)) return
    const status = this.sessionStatusMap.get(sessionID)
    // Offline is not the end of a turn: the session reconnects and continues. Keep the owner so a
    // later status can clear the offline state on the row.
    if (!status || status === "idle") this.owners.delete(sessionID)
    this.trackedSessionIds.delete(sessionID)
    this.streams.drop(sessionID)
    this.visibleTaskStreams.delete(sessionID)
    this.sessionDirectories.delete(sessionID)
    this.sessionGitDirectories.delete(sessionID)
    this.sessionGitRecoveries.delete(sessionID)
    this.connectionService.pruneSession(sessionID)
  }

  /**
   * Build the context object used by the extracted session-refresh helpers.
   */

  protected handleStreamVisibilityMessage(
    message: TypedWebviewMessage & { sessionID?: unknown; visible?: unknown },
  ): void {
    if (message.type !== "streamSessionVisible" || message.visible !== false || typeof message.sessionID !== "string") {
      return
    }
    this.releaseChildSession(message.sessionID)
  }


  protected costLimit(): number | undefined {
    const limit = costState.maxCost
    this.costs.setLimit(limit)
    return this.costs.limit
  }


  protected requestCostAlert(sid: string, cost: number): void {
    const limit = this.costLimit()
    if (limit === undefined || !Number.isFinite(cost) || cost < limit) return

    this.costs.setSessionCost(sid, cost)
    const alert = this.costs.check(sid)
    if (!alert) return
    this.activeAlerts.set(sid, alert.limit)
    this.postMessage({
      type: "sessionCostAlert",
      sessionID: sid,
      limit: alert.limit,
      cost: MaxCostNudge.formatCost(alert.cost),
    })
  }


  protected resetMessageCosts(
    sid: string,
    messages: Array<{ id: string; sessionID: string; role?: string; cost?: number }>,
  ) {
    const total = this.costs.resetMessageCosts(sid, messages)
    this.requestCostAlert(sid, total)
  }


  protected async handleSyncSession(sessionID: string, parentSessionID?: string): Promise<void> {
    if (!this.client) return
    if (this.syncedChildSessions.has(sessionID)) return

    this.syncedChildSessions.add(sessionID)
    this.trackedSessionIds.add(sessionID)

    // Inherit the parent's worktree directory so permission responses use
    // the correct backend Instance. Without this, child sessions in Agent
    // Manager worktrees fall back to workspace root and fail to find the
    // pending permission request.
    if (!this.sessionDirectories.has(sessionID) && parentSessionID) {
      const dir = this.sessionDirectories.get(parentSessionID)
      if (dir) {
        this.sessionDirectories.set(sessionID, dir)
      }
      const git = this.sessionGitDirectories.get(parentSessionID)
      if (git) this.sessionGitDirectories.set(sessionID, git)
    }

    try {
      const workspaceDir = this.getWorkspaceDirectory(sessionID)
      const project = this.opts.projectQualifier?.()
      if (project && this.opts.routeService) {
        this.owners.set(sessionID, { dir: workspaceDir, project: project.projectId })
      }
      const [info, history] = await Promise.all([
        retry(() => this.client!.session.get({ sessionID, directory: workspaceDir }, { throwOnError: true })),
        retry(() => this.client!.session.messages({ sessionID, directory: workspaceDir }, { throwOnError: true })),
      ])
      this.postMessage({ type: "sessionUpdated", session: this.sessionToWebview(info.data) })

      const messages = history.data.map((m) => ({
        ...this.slimInfo(m.info),
        parts: this.slimParts(m.parts),
        createdAt: new Date(m.info.time.created).toISOString(),
      }))

      for (const message of messages) {
        this.connectionService.recordMessageSessionId(message.id, message.sessionID)
      }
      this.resetMessageCosts(sessionID, messages)

      // Snapshot supersedes any queued deltas (see handleLoadMessages for the
      // snapshot-freshness assumption that governs drop() here).
      this.streams.drop(sessionID)
      this.postMessage({
        type: "messagesLoaded",
        sessionID,
        messages,
        mode: "replace",
        hasMore: false,
      })

      // Recover any prompts emitted by the child before we started tracking it.
      this.recoverPendingPrompts()
    } catch (err) {
      this.syncedChildSessions.delete(sessionID)
      console.error("[aks-copilot New] aks_copilot_provider: Failed to sync child session:", err)
    }
  }


  protected handleChildSyncMessage(
    message: TypedWebviewMessage & { sessionID?: unknown; parentSessionID?: unknown; scope?: unknown },
  ): boolean {
    if (message.type !== "syncSession" && message.type !== "unsyncSession") return false
    if (typeof message.sessionID !== "string") return true
    if (message.type === "syncSession") {
      if (message.scope === "inspector") this.inspectorSessionIds.add(message.sessionID)
      const parent = typeof message.parentSessionID === "string" ? message.parentSessionID : undefined
      this.handleSyncSession(message.sessionID, parent).catch((e) =>
        console.error("[aks-copilot New] handleSyncSession failed:", e),
      )
      return true
    }
    if (message.scope === "inspector") this.inspectorSessionIds.delete(message.sessionID)
    this.releaseChildSession(message.sessionID)
    return true
  }


  protected async handleMemoryMessage(message: Record<string, unknown>): Promise<boolean> {
    return this.memory.handle(message)
  }

  /**
   * Fetch backend config and send to webview.
   */
}
