import { aks_copilot_provider_handle_event } from "./provider-handle-event"
import * as path from "path"
import * as vscode from "vscode"
import type { Config } from "./provider-external-types"
import { flushPendingSessionRefresh as flushPendingSessionRefreshUtil } from "../aks-copilot-provider-utils"
import { buildTimelineSettingMessage } from "./chat-settings"

export class aks_copilot_provider_check_config_warnings extends aks_copilot_provider_handle_event {
  protected async checkConfigWarnings(from: string): Promise<void> {
    if (this.configWarningsShown) {
      console.log("[aks-copilot New] aks_copilot_provider: config warnings already shown", { from })
      return
    }
    if (!this.client) {
      console.log("[aks-copilot New] aks_copilot_provider: config warnings skipped (no client)", { from })
      return
    }
    try {
      const dir = this.getWorkspaceDirectory()
      console.log("[aks-copilot New] aks_copilot_provider: checking config warnings", { from, dir })
      const result = await this.client.config.warnings({ directory: dir })
      const list = result?.data ?? []
      console.log("[aks-copilot New] aks_copilot_provider: config warnings fetched", { from, count: list.length })
      if (list.length === 0) return
      this.configWarningsShown = true

      const first = list[0]!
      const summary = list.length === 1 ? first.message : `${first.message} (and ${list.length - 1} more)`
      console.warn("[aks-copilot New] aks_copilot_provider: showing config warnings", { from, count: list.length, path: first.path })

      const action = await vscode.window.showWarningMessage(`Config: ${summary}`, "Show Details")
      if (action === "Show Details") {
        const lines = list.map((w) => {
          const base = `${w.path}\n  ${w.message}`
          return w.detail ? `${base}\n  ${w.detail}` : base
        })
        const channel = vscode.window.createOutputChannel("aks_copilot Config Warnings")
        channel.clear()
        channel.appendLine(lines.join("\n\n"))
        channel.show()
      }
    } catch (err) {
      console.warn("[aks-copilot New] aks_copilot_provider: checkConfigWarnings failed:", { from, err })
    }
  }


  protected async flushPendingSessionRefresh(reason: string): Promise<void> {
    if (!this.pendingSessionRefresh) return
    console.log("[aks-copilot New] aks_copilot_provider: 🔄 Flushing deferred sessions refresh", { reason })
    const revision = ++this.sessionRefreshRevision
    const scope = this.opts.projectQualifier?.()?.projectId
    if (scope !== undefined) this.projectID = undefined
    const ctx = this.getSessionRefreshContext(revision)
    try {
      const resolved = await flushPendingSessionRefreshUtil(ctx)
      if (resolved && scope === this.opts.projectQualifier?.()?.projectId) this.projectID = resolved
    } catch (error) {
      console.error("[aks-copilot New] aks_copilot_provider: Failed to flush session refresh:", error)
    }
    this.pendingSessionRefresh = ctx.pendingSessionRefresh
  }

  /**
   * Handle loading all sessions.
   */

  protected sendTimelineSetting(): void {
    this.postMessage(buildTimelineSettingMessage())
  }

}
