import * as vscode from "vscode"
import type { PRReviewContext } from "../agent-manager/pr/review-context"
import type { PRStatus } from "../agent-manager/types"
import { appendOutput, getWorkspaceRoot, openRelativeFile } from "../review-utils"
import { getDiffMarkdownRender, getUserDiffStyle, setDiffMarkdownRender, setUserDiffStyle } from "../review-settings"
import { thread } from "../shared/pr-review"
import { isHttpsUrl } from "../shared/review-comments"
import type { aks_copilot_connection_service } from "../services/cli-backend"
import { getWebviewFontSize } from "../utils"
import type { DiffSourceCatalog } from "./sources/catalog"
import { SourceController } from "./SourceController"
import type { PanelContext } from "./types"
import type { createDiffPRPolling } from "./pr-poller"
import type { CommentHandler } from "./diff-viewer-open"

export interface DiffViewerHost {
  panel: vscode.WebviewPanel | undefined
  ctx: PanelContext | undefined
  controller: SourceController | undefined
  target: CommentHandler | undefined
  baseBranchOverride: string | undefined
  focusPending: boolean
  openGeneration: number
  readonly identity: string
  readonly prPolling: ReturnType<typeof createDiffPRPolling>
  readonly extensionUri: vscode.Uri
  readonly connection: aks_copilot_connection_service
  readonly catalog: DiffSourceCatalog
  readonly output: vscode.OutputChannel
  onCommentReaction(msg: Record<string, unknown>): Promise<void>
}

export interface DiffViewerMethods {
  sendBranches(): Promise<void>
  onWebviewReady(): void
  activate(id: string, generation: number, jump?: boolean): Promise<void>
  reactivate(id: string, generation: number): Promise<void>
  resetView(): void
  reveal(): void
  openContext(changed: boolean): void
  contextKey(ctx: PanelContext): string
  sendComments(): void
  focus(): void
  commentContext(): { token: string; directory: string; branch: string; pr: PRStatus } | undefined
  reviewContext(message: Record<string, unknown>): PRReviewContext
  log(...args: unknown[]): void
  getMessageHandlers(): Record<string, (msg: Record<string, unknown>) => void>
}

type Host = DiffViewerHost & DiffViewerMethods

export const diffViewerMethods: DiffViewerMethods & ThisType<Host> = {
  getMessageHandlers(): Record<string, (msg: Record<string, unknown>) => void> {
    return {
      webviewReady: () => this.onWebviewReady(),
      selectSource: (msg) => {
        if (typeof msg.id !== "string") return
        this.focusPending = false
        void this.activate(msg.id, this.openGeneration, false)
      },
      "diffViewer.sendComments": (msg) => {
        if (Array.isArray(msg.comments)) this.target?.(msg.comments, !!msg.autoSend)
      },
      "agentManager.copyToClipboard": (msg) => {
        if (typeof msg.text === "string") void vscode.env.clipboard.writeText(msg.text)
      },
      "agentManager.commentReaction": (msg) => void this.onCommentReaction(msg),
      openExternal: (msg) => {
        if (typeof msg.url !== "string" || !isHttpsUrl(msg.url)) return
        void vscode.env.openExternal(vscode.Uri.parse(msg.url))
      },
      "diffViewer.close": () => this.panel?.dispose(),
      "diffViewer.setDiffStyle": (msg) => {
        if (msg.style === "unified" || msg.style === "split") void setUserDiffStyle(msg.style)
      },
      "diffViewer.setMarkdownRender": (msg) => {
        if (typeof msg.render === "boolean") void setDiffMarkdownRender(msg.render)
      },
      "diffViewer.revertFile": (msg) => {
        if (typeof msg.file === "string") void this.controller?.revertFile(msg.file)
      },
      "diffViewer.requestFile": (msg) => {
        if (typeof msg.file === "string") void this.controller?.requestFile(msg.file)
      },
      "diffViewer.requestBranches": () => {
        void this.sendBranches()
      },
      "diffViewer.setBaseBranch": (msg) => {
        const branch = typeof msg.branch === "string" && msg.branch.length > 0 ? msg.branch : undefined
        this.baseBranchOverride = branch
        if (this.ctx) {
          this.openGeneration += 1
          this.ctx = { ...this.ctx, baseBranchOverride: branch }
          this.controller?.setContext(this.ctx)
          this.sendComments()
        }
        void this.controller?.reactivate()
        void this.sendBranches()
      },
      openFile: (msg) => {
        if (typeof msg.filePath !== "string") return
        openRelativeFile(
          this.ctx?.dir ?? this.ctx?.workspaceRoot,
          msg.filePath,
          typeof msg.line === "number" ? msg.line : undefined,
        )
      },
    }
  },

  async sendBranches(): Promise<void> {
    if (!this.panel) return
    const ctx = this.ctx
    const branch = this.baseBranchOverride
    try {
      const result = await this.catalog.listWorkspaceBranches(branch, ctx?.dir)
      if (!result || !this.panel || ctx !== this.ctx || branch !== this.baseBranchOverride) return
      void this.panel.webview.postMessage({
        type: "diffViewer.branches",
        branches: result.branches,
        defaultBranch: result.defaultBranch,
        autoBase: result.autoBase,
        currentBase: result.currentBase,
        isAuto: result.isAuto,
        currentBranch: result.currentBranch,
      })
    } catch (err) {
      this.log("Failed to list workspace branches:", err instanceof Error ? err.message : String(err))
    }
  },

  onWebviewReady(): void {
    if (!this.panel) return
    void this.panel.webview.postMessage({
      type: "ready",
      vscodeLanguage: vscode.env.language,
      languageOverride: vscode.workspace.getConfiguration("aks-copilot.new").get<string>("language"),
      fontSize: getWebviewFontSize(),
      workspaceDirectory: this.ctx?.dir ?? getWorkspaceRoot(),
    })
    void this.panel.webview.postMessage({ type: "diffViewer.markdownRender", render: getDiffMarkdownRender() })
    const style = getUserDiffStyle()
    if (style) void this.panel.webview.postMessage({ type: "diffViewer.initialDiffStyle", style })
    this.openContext(false)
    const initial = this.ctx ? this.catalog.defaultSourceId(this.ctx) : undefined
    if (!initial) {
      this.focus()
      return
    }
    if (this.controller?.currentId === initial) {
      void this.reactivate(initial, this.openGeneration)
      return
    }
    void this.activate(initial, this.openGeneration)
  },

  async activate(id: string, generation: number, jump = true): Promise<void> {
    if (!this.panel || !this.controller) return
    if (this.controller.currentId === id) return

    this.prPolling.sync(this.ctx, id, this.panel.visible)
    this.resetView()
    await this.controller.activate(id).catch((err) => {
      const message = err instanceof Error ? err.message : String(err)
      this.log("Failed to activate source:", message)
    })
    if (generation !== this.openGeneration) return
    this.sendComments()
    if (jump) this.focus()
  },

  async reactivate(id: string, generation: number): Promise<void> {
    if (!this.panel || !this.controller || this.controller.currentId !== id) return
    await this.controller.reactivate().catch((err) => {
      const message = err instanceof Error ? err.message : String(err)
      this.log("Failed to reactivate source:", message)
    })
    if (generation !== this.openGeneration) return
    this.sendComments()
    this.focus()
  },

  resetView(): void {
    if (!this.panel) return
    void this.panel.webview.postMessage({ type: "diffViewer.loading", loading: true })
    void this.panel.webview.postMessage({ type: "diffViewer.diffs", diffs: [] })
    void this.panel.webview.postMessage({ type: "diffViewer.notice", notice: undefined })
  },

  reveal(): void {
    if (!this.panel) return
    this.panel.reveal(this.ctx?.beside ? vscode.ViewColumn.Beside : (this.panel.viewColumn ?? vscode.ViewColumn.One))
  },

  openContext(changed: boolean): void {
    if (!this.panel || !this.ctx) return
    if (changed) {
      this.resetView()
      void this.panel.webview.postMessage({ type: "diffViewer.prComments", comments: [] })
    }
    void this.panel.webview.postMessage({ type: "diffViewer.context", key: this.contextKey(this.ctx) })
    void this.panel.webview.postMessage({ type: "diffViewer.initialFile", file: this.ctx.initialFile })
    if (this.ctx.initialMarkdown !== undefined)
      void this.panel.webview.postMessage({ type: "diffViewer.initialMarkdown", render: this.ctx.initialMarkdown })
    this.sendComments()
  },

  contextKey(ctx: PanelContext): string {
    return JSON.stringify([ctx.sessionId ?? "", ctx.dir ?? ctx.workspaceRoot ?? ""])
  },

  sendComments(): void {
    if (!this.panel) return
    const live = this.prPolling.getStatus()?.comments?.comments ?? []
    const selected = this.ctx?.comment ? thread(this.ctx.comment) : undefined
    const match = selected
      ? live.find((comment) => comment.threadId === selected.threadId || comment.id === selected.threadId)
      : undefined
    const comments = selected && !match ? [...live, { ...selected, outdated: true }] : live
    const ctx = this.commentContext()
    const target = ctx
      ? {
          projectId: ctx.token,
          worktreeId: "diff",
          prNumber: ctx.pr.number,
          prUrl: ctx.pr.url,
          baseRefOid: ctx.pr.baseRefOid,
          headRefOid: ctx.pr.headRefOid,
        }
      : undefined
    void this.panel.webview.postMessage({
      type: "diffViewer.prComments",
      comments,
      target,
      threads: live.map((comment) => comment.threadId),
    })
    if (!match || !this.focusPending) return
    this.focusPending = false
    this.focus()
  },

  focus(): void {
    if (!this.panel || !this.ctx?.comment?.file) return
    const id = this.ctx.comment.id
    const comment =
      this.prPolling.getStatus()?.comments?.comments.find((item) => item.threadId === id || item.id === id) ??
      thread(this.ctx.comment)
    void this.panel.webview.postMessage({
      type: "diffViewer.focusComment",
      id: comment.threadId,
      file: comment.file ?? this.ctx.comment.file,
    })
  },

  commentContext() {
    const pr = this.prPolling.getStatus()
    const branch = this.prPolling.getBranch()
    const directory = this.ctx?.sessionId ? this.ctx.dir : (this.ctx?.dir ?? this.ctx?.workspaceRoot)
    if (!this.panel || !pr || !branch || !directory) return
    return {
      token: JSON.stringify([this.identity, this.openGeneration, branch, pr.number, pr.url]),
      directory,
      branch,
      pr,
    }
  },

  reviewContext(message: Record<string, unknown>): PRReviewContext {
    const ctx = this.commentContext()
    if (
      !ctx ||
      message.projectId !== ctx.token ||
      message.worktreeId !== "diff" ||
      message.prNumber !== ctx.pr.number ||
      message.prUrl !== ctx.pr.url
    )
      throw new Error("Pull request context changed. Refresh and try again.")
    return {
      pr: ctx.pr,
      directory: ctx.directory,
      branch: ctx.branch,
      worktreeId: "diff",
      projectId: ctx.token,
    }
  },
  log(...args: unknown[]): void {
    appendOutput(this.output, "DiffViewerProvider", ...args)
  },
}
