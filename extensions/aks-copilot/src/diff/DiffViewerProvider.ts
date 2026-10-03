import * as vscode from "vscode"
import { randomUUID } from "node:crypto"
import { addCommentReaction, removeCommentReaction } from "../agent-manager/pr/PRActions"
import { ghErrorReason } from "../agent-manager/pr/am-pr-utils"
import type { aks_copilot_connection_service } from "../services/cli-backend"
import { getWorkspaceRoot } from "../review-utils"
import { watchFontSizeConfig } from "../aks-copilot-provider/font-size"
import { createDiffPRPolling, type DiffPRPoller, type DiffPRPollerOptions } from "./pr-poller"
import type { DiffSourceCatalog } from "./sources/catalog"
import type { PanelContext } from "./types"
import { SourceController } from "./SourceController"
import { createDiffCommentActions } from "./comment-actions"
import { PRReviewActions } from "../agent-manager/pr/review-actions"
import { execWithShellEnv } from "../agent-manager/shell-env"
import {
  buildDiffViewerHtml,
  buildPanelContext,
  hasReactionComment,
  openDirectory,
  openSource,
  openTarget,
  reactionRequest,
  type CommentHandler,
  type OpenArgs,
} from "./diff-viewer-open"
import { diffViewerMethods, type DiffViewerMethods } from "./diff-viewer-methods"

export type { CommentHandler, OpenArgs } from "./diff-viewer-open"

export interface DiffViewerProviderOptions {
  sessionIdProvider?: () => string | undefined
  sessionDirectoryProvider?: (sessionId: string) => string | undefined
  createPRPoller?: (opts: DiffPRPollerOptions) => DiffPRPoller
}

/**
 * Single global "Changes" panel. Owns the webview panel lifecycle and
 * routes webview messages to a SourceController, which owns the active
 * DiffSource.
 */
export class DiffViewerProvider implements vscode.Disposable {
  public static readonly viewType = "aks-copilot.new.DiffViewerPanel"

  private panel: vscode.WebviewPanel | undefined
  private ctx: PanelContext | undefined
  private controller: SourceController | undefined
  private panelDisposables: vscode.Disposable[] = []
  private commentHandler: CommentHandler | undefined
  private fontConfigDisposable: vscode.Disposable | undefined
  private baseBranchOverride: string | undefined
  private target: CommentHandler | undefined
  private readonly prPolling: ReturnType<typeof createDiffPRPolling>
  private readonly reviews: PRReviewActions
  private focusPending = false
  private openGeneration = 0
  private readonly identity = randomUUID()
  private readonly actions = createDiffCommentActions({
    context: () => this.commentContext(),
    post: (message) => {
      void this.panel?.webview.postMessage(message)
    },
    refresh: () => this.prPolling.refresh(),
    log: (...args) => this.log(...args),
  })
  private readonly sessionIdProvider: () => string | undefined
  private readonly sessionDirectoryProvider: (sessionId: string) => string | undefined
  private readonly output: vscode.OutputChannel

  constructor(
    private readonly extensionUri: vscode.Uri,
    private readonly connection: aks_copilot_connection_service,
    private readonly catalog: DiffSourceCatalog,
    opts: DiffViewerProviderOptions = {},
  ) {
    this.sessionIdProvider = opts.sessionIdProvider ?? (() => undefined)
    this.sessionDirectoryProvider = opts.sessionDirectoryProvider ?? (() => undefined)
    this.output = vscode.window.createOutputChannel("aks_copilot Diff Panel")
    this.prPolling = createDiffPRPolling({
      createPoller: opts.createPRPoller,
      onStatus: () => this.sendComments(),
      log: (...args) => this.log(...args),
    })
    this.reviews = new PRReviewActions({
      context: (message) => this.reviewContext(message),
      post: (message) => {
        void this.panel?.webview.postMessage(message)
      },
      refresh: (review) => {
        if (this.commentContext()?.token === review.projectId) this.prPolling.refresh()
      },
      dirtyFiles: () => [],
      checkBranch: async (directory) => {
        const result = await execWithShellEnv("git", ["rev-parse", "--abbrev-ref", "HEAD"], {
          cwd: directory,
          timeout: 5_000,
        })
        return result.stdout.trim()
      },
    })
  }

  setCommentHandler(handler: CommentHandler): void {
    this.commentHandler = handler
  }

  openPanel(ctx: PanelContext, target: CommentHandler | undefined = this.commentHandler): void {
    const generation = ++this.openGeneration
    const previous = this.ctx
    const changed = previous !== undefined && this.contextKey(previous) !== this.contextKey(ctx)
    if (previous && (previous.dir ?? previous.workspaceRoot) !== (ctx.dir ?? ctx.workspaceRoot))
      this.baseBranchOverride = undefined
    this.target = target
    this.focusPending = !!ctx.comment
    this.ctx = { ...ctx, baseBranchOverride: this.baseBranchOverride }

    if (this.panel && this.controller) {
      this.reveal()
      const nextId = this.catalog.defaultSourceId(this.ctx)
      const sourceId = changed ? nextId : (this.controller.currentId ?? nextId)
      this.prPolling.sync(this.ctx, sourceId, this.panel.visible)
      this.openContext(changed)
      if (changed) this.controller.stop()
      this.controller.setContext(this.ctx)
      if (nextId && nextId !== this.controller.currentId) {
        void this.activate(nextId, generation)
        return
      }
      if (nextId) void this.reactivate(nextId, generation)
      else this.focus()
      return
    }

    this.createPanel()
  }

  /**
   * Entry point for the `aks-copilot.new.showChanges` command. Composes the
   * PanelContext from the arg + injected session/workspace lookups so
   * callers don't have to know about it.
   *
   * When `turnId` is passed, opens the panel scoped to that single turn with
   * the source picker hidden — the view becomes a static "diff of this turn"
   * rather than the switchable workspace/session viewer.
   */
  openFromCommand(arg?: OpenArgs): void {
    const sessionId = arg?.sessionId ?? this.sessionIdProvider()
    const dir = openDirectory(arg, sessionId, this.sessionDirectoryProvider)
    this.openPanel(
      buildPanelContext(arg, sessionId, dir, openSource(arg, sessionId)),
      openTarget(arg, this.commentHandler),
    )
  }

  /**
   * Called when VS Code restores a serialized panel after restart. State
   * is not persisted, so we discard the panel instead of rewiring it.
   */
  deserializePanel(panel: vscode.WebviewPanel): void {
    panel.dispose()
  }

  dispose(): void {
    this.prPolling.stop()
    this.target = undefined
    this.controller?.dispose()
    this.controller = undefined
    this.fontConfigDisposable?.dispose()
    this.fontConfigDisposable = undefined
    this.disposePanel()
    this.output.dispose()
  }

  private createPanel(): void {
    const panel = vscode.window.createWebviewPanel(
      DiffViewerProvider.viewType,
      "Changes",
      this.ctx?.beside ? vscode.ViewColumn.Beside : vscode.ViewColumn.One,
      {
        enableScripts: true,
        retainContextWhenHidden: true,
        localResourceRoots: [this.extensionUri],
      },
    )
    panel.iconPath = {
      light: vscode.Uri.joinPath(this.extensionUri, "assets", "icons", "aks-light.svg"),
      dark: vscode.Uri.joinPath(this.extensionUri, "assets", "icons", "aks-dark.svg"),
    }
    panel.webview.html = this.getHtml(panel.webview)
    this.panel = panel

    this.controller = new SourceController(
      (id, ctx) => this.catalog.build(id, ctx),
      (ctx) => this.catalog.listAvailable(ctx),
      (msg) => void panel.webview.postMessage(msg),
    )
    this.controller.setVisible(panel.visible).catch((err) => this.log("Failed to update diff visibility:", err))
    if (this.ctx) this.controller.setContext(this.ctx)

    this.fontConfigDisposable?.dispose()
    this.fontConfigDisposable = watchFontSizeConfig((msg) => void panel.webview.postMessage(msg))

    this.panelDisposables.push(
      panel.webview.onDidReceiveMessage((msg) => this.onMessage(msg as Record<string, unknown>)),
      panel.onDidChangeViewState(() =>
        this.controller?.setVisible(panel.visible).catch((err) => this.log("Failed to update diff visibility:", err)),
      ),
      panel.onDidDispose(() => this.onPanelDisposed()),
      panel.onDidChangeViewState((state) => this.prPolling.setVisible(state.webviewPanel.visible)),
    )
    this.openContext(false)
    this.prPolling.sync(this.ctx, this.ctx?.initialSourceId, panel.visible)
  }

  private onPanelDisposed(): void {
    this.log("Panel disposed")
    this.controller?.dispose()
    this.controller = undefined
    this.prPolling.stop()
    this.target = undefined
    this.fontConfigDisposable?.dispose()
    this.fontConfigDisposable = undefined
    this.baseBranchOverride = undefined
    this.disposePanel()
  }

  private disposePanel(): void {
    for (const d of this.panelDisposables) d.dispose()
    this.panelDisposables = []
    this.panel = undefined
  }

  private onMessage(msg: Record<string, unknown>): void {
    if (this.actions.handle(msg) || this.reviews.handle(msg)) return
    const handler = this.getMessageHandlers()[msg.type as string]
    handler?.(msg)
  }

  private async onCommentReaction(msg: Record<string, unknown>): Promise<void> {
    const request = reactionRequest(msg)
    if (!request) return
    const { commentId, reaction, add } = request
    const result = (success: boolean, error?: string) => {
      void this.panel?.webview.postMessage({
        type: "agentManager.commentReactionResult",
        worktreeId: "diff",
        commentId,
        reaction,
        add,
        success,
        ...(error ? { error } : {}),
      })
    }
    const pr = this.prPolling.getStatus()
    if (!hasReactionComment(pr, commentId)) {
      result(false, "PR comment not found. Refresh and try again.")
      return
    }
    const dir = this.ctx?.dir ?? this.ctx?.workspaceRoot ?? getWorkspaceRoot()
    if (!dir) {
      result(false, "The PR comment directory is unavailable.")
      return
    }
    try {
      await (add ? addCommentReaction(commentId, reaction, dir) : removeCommentReaction(commentId, reaction, dir))
      result(true)
      this.prPolling.refresh()
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      this.log("Failed to update PR comment reaction:", message)
      result(false, ghErrorReason(message))
    }
  }

  private getHtml(webview: vscode.Webview): string {
    return buildDiffViewerHtml(webview, this.extensionUri, this.connection)
  }
}

export interface DiffViewerProvider extends DiffViewerMethods {}

Object.assign(DiffViewerProvider.prototype, diffViewerMethods)
