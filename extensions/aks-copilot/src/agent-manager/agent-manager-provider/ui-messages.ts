import { handleDestination } from "../terminal-destination"
import { handleRunMessage } from "../run/message"
import { handleTabLayoutMessage } from "../tab-layout"
import { setDiffMarkdownRender } from "../../review-settings"
import { normalizeBaseBranch } from "../base-branch"
import { composeDiffId, normalizeScope } from "../diff-scope"
import { sendDiffBranches as postDiffBranches } from "../project/diff-branches"
import { handleSection } from "../section-handler"
import type { AgentManagerInMessage } from "../types"
import { SessionMessagesLayer } from "./session-messages"

/** UI, state, import, diff and bridge message handlers. */
export abstract class UiMessagesLayer extends SessionMessagesLayer {
  protected onUiMessage(
    m: AgentManagerInMessage,
    msg: Record<string, unknown>,
  ): Record<string, unknown> | null | undefined {
    if (m.type === "agentManager.configureSetupScript") {
      void this.configureSetupScript()
      return null
    }
    if (handleDestination(this.destination, m, (msg) => this.log("[XTerm]", msg))) return null
    if (handleRunMessage(this.run, m, (id) => this.runKey(id))) return null
    if (m.type === "agentManager.showTerminal") {
      this.terminalManager.showTerminal(m.sessionId, this.state)
      return null
    }
    if (m.type === "agentManager.showLocalTerminal") {
      this.terminalManager.showLocalTerminal()
      return null
    }
    if (m.type === "agentManager.showWorktreeTerminal") {
      this.terminalManager.showWorktreeTerminal(m.worktreeId, this.state)
      return null
    }
    if (m.type === "agentManager.openWorktree") {
      this.openWorktreeDirectory(m.worktreeId)
      return null
    }
    if (m.type === "agentManager.copyToClipboard") {
      this.host.copyToClipboard(m.text)
      return null
    }
    if (m.type === "previewImage") return msg
    if (m.type === "saveImage") return msg
    if (m.type === "agentManager.showExistingLocalTerminal") {
      this.terminalManager.syncLocalOnSessionSwitch()
      return null
    }
    if (m.type === "agentManager.requestRepoInfo") {
      void this.sendRepoInfo()
      return null
    }
    if (m.type === "agentManager.createMultiVersion") {
      void this.onCreateMultiVersion(m)
      return null
    }
    if (m.type === "agentManager.renameWorktree") {
      const state = this.getStateManager()
      if (state) {
        state.updateWorktreeLabel(m.worktreeId, m.label)
        this.pushState()
      }
      return null
    }
  }

  protected onStateMessage(m: AgentManagerInMessage): Record<string, unknown> | null | undefined {
    if (m.type === "agentManager.requestState") {
      this.onRequestState()
      return null
    }
    if (handleTabLayoutMessage(this.state, m)) return null
    if (m.type === "agentManager.setWorktreeOrder") {
      const state = this.getStateManager()
      if (state) {
        state.setWorktreeOrder(m.order)
        this.pushState()
      }
      return null
    }
    if (m.type === "agentManager.setSessionsCollapsed") {
      this.state?.setSessionsCollapsed(m.collapsed)
      // Multi-project bodies render collapsed purely from pushed state, so the
      // mutation must round-trip; legacy mode is covered by its optimistic
      // signal and the push is a no-op update.
      this.pushState()
      return null
    }
    if (m.type === "agentManager.setSidebarCollapsed") {
      this.state?.setSidebarCollapsed(m.collapsed)
      return null
    }
    if (this.handleSection(m)) return null
    if (m.type === "agentManager.setReviewDiffStyle") {
      this.state?.setReviewDiffStyle(m.style)
      return null
    }
    if (m.type === "agentManager.setReviewMarkdownRender") {
      void setDiffMarkdownRender(m.render).then(() => this.pushState())
      return null
    }
    if (m.type === "agentManager.setDefaultBaseBranch") {
      this.state?.setDefaultBaseBranch(normalizeBaseBranch(m.branch))
      this.pushState()
      return null
    }
  }

  protected onImportMessage(m: AgentManagerInMessage): Record<string, unknown> | null | undefined {
    if (m.type === "agentManager.requestBranches") {
      void this.importer.branches(m.projectId)
      return null
    }
    if (m.type === "agentManager.importFromBranch") {
      void this.importer.branch(m.branch, m.projectId)
      return null
    }
    if (m.type === "agentManager.importFromPR") {
      void this.importer.pr(m.url, m.projectId)
      return null
    }
  }

  protected onDiffMessage(m: AgentManagerInMessage): Record<string, unknown> | null | undefined {
    if ("projectId" in m && m.projectId && m.projectId !== this.context?.id) return null
    if (m.type === "agentManager.requestWorktreeDiff") {
      void this.diffs.request(composeDiffId(m.sessionId, normalizeScope(m.scope)))
      return null
    }
    if (m.type === "agentManager.requestWorktreeDiffFile") {
      void this.diffs.requestFile(composeDiffId(m.sessionId, normalizeScope(m.scope), m.diffSessionId), m.file)
      return null
    }
    if (m.type === "agentManager.applyWorktreeDiff") {
      void this.diffs.apply(m.worktreeId, m.selectedFiles)
      return null
    }
    if (m.type === "agentManager.revertWorktreeFile") {
      void this.diffs.revert(composeDiffId(m.sessionId, normalizeScope(m.scope)), m.file)
      return null
    }
    if (m.type === "agentManager.startDiffWatch") {
      this.diffs.start(composeDiffId(m.sessionId, normalizeScope(m.scope), m.diffSessionId))
      return null
    }
    if (m.type === "agentManager.stopDiffWatch") {
      this.diffs.stop()
      return null
    }
    if (m.type === "agentManager.requestDiffBranches") {
      void this.sendDiffBranches(m.sessionId, m.scope, this.context?.id)
      return null
    }
    if (m.type === "agentManager.setDiffBaseBranch") {
      void this.diffs
        .setBase(composeDiffId(m.sessionId, normalizeScope(m.scope)), m.branch)
        .catch((err) => this.log("Failed to set diff base:", err instanceof Error ? err.message : String(err)))
        .then(() => void this.sendDiffBranches(m.sessionId, m.scope, this.context?.id))
      return null
    }
    if (m.type === "agentManager.openFile") {
      this.openWorktreeFile(m.sessionId, m.filePath, m.line, m.column)
      return null
    }
    if (m.type === "agentManager.requestDocument") return this.diffs.document(m.sessionId, m.file, m.contextKey)
  }

  protected async sendDiffBranches(sessionId: string, scope?: string, projectId = this.context?.id): Promise<void> {
    return postDiffBranches(
      this.diffs,
      (message) => this.postToWebview(message),
      (...args) => this.log(...args),
      sessionId,
      scope,
      projectId,
    )
  }

  protected onBridgeMessage(m: AgentManagerInMessage): Record<string, unknown> | null | undefined {
    if (m.type !== "openFile") return undefined

    const sessionId = m.sessionID ?? this.activeSessionId
    const state = this.getStateManager()
    if (sessionId && state?.directoryFor(sessionId)) {
      this.openWorktreeFile(sessionId, m.filePath, m.line, m.column)
      return null
    }
  }

  protected onRequestState(): void {
    // requestState fires from the webview's onMount, and a freshly mounted
    // webview has no terminal records — any PTYs the router still tracks
    // belong to a previous webview instance (reload or crash) and are
    // unreachable orphans. Kill them here rather than leaking shells until
    // the panel itself is disposed. In-flight creates from the dying
    // instance are reaped by the router's generation guard.
    void this.terminalRouter.dispose()
    this.scripts.manager.snapshot()
    void this.activity.sync(true)
    this.log(
      `onRequestState: stateReady=${this.stateReady ? "pending" : "missing"}, state=${this.state ? "ok" : "missing"}`,
    )
    void this.stateReady
      ?.then(() => {
        // When the folder is not a git repo (or has no folder open),
        // this.state is never created. pushState() silently returns in that
        // case, so re-send the empty/non-git state explicitly.
        if (!this.state) {
          this.pushEmptyState()
          return
        }
        this.pushState()
        // Re-send cached stats so the webview gets them even if the poller
        // already emitted before the webview was ready to receive messages.
        if (this.cachedWorktreeStats) this.postToWebview(this.cachedWorktreeStats)
        if (this.cachedLocalStats) this.postToWebview(this.cachedLocalStats)
        this.prBridge.replay()
        // Refresh sessions after pushState so the webview's sessionsLoaded
        // handler is guaranteed to be registered (requestState fires from
        // onMount). Without this, the initial refreshSessions() in
        // initializeState() can race ahead of webview mount, causing
        // sessionsLoaded to never flip to true.
        // Unconditional: an empty managed list still needs the backend listing
        // so the webview's sessionsLoaded gate can flip.
        this.panel?.sessions.refreshSessions()
      })
      .catch((err) => {
        this.log("initializeState failed, pushing partial state:", err)
        if (!this.state) {
          this.pushEmptyState()
          return
        }
        this.pushState()
      })
  }

  protected handleSection(m: AgentManagerInMessage): boolean {
    return handleSection(
      this.state,
      m,
      () => this.pushState(),
      (...args) => this.log(...args),
    )
  }
}
