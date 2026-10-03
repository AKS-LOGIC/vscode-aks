import * as vscode from "vscode"
import { isPRReactionContent, addCommentReaction } from "../agent-manager/pr/PRActions"
import type { PRStatus } from "../agent-manager/types"
import { getWorkspaceRoot } from "../review-utils"
import { buildWebviewHtml } from "../utils"
import type { PRReviewCommentData } from "../shared/review-comments"
import type { aks_copilot_connection_service } from "../services/cli-backend"
import { turnSourceId } from "./sources/turn"
import { WORKSPACE_SOURCE_ID } from "./sources/worktree"
import type { PanelContext } from "./types"

export type CommentHandler = (comments: unknown[], autoSend: boolean) => void
export type OpenArgs = {
  sessionId?: string
  turnId?: string
  initialSourceId?: string
  directory?: string
  file?: string
  comment?: PRReviewCommentData
  onComments?: CommentHandler
  beside?: boolean
}

export type ReactionRequest = {
  commentId: string
  reaction: Parameters<typeof addCommentReaction>[1]
  add: boolean
}

export function openDirectory(
  arg: OpenArgs | undefined,
  sessionId: string | undefined,
  lookup: (id: string) => string | undefined,
) {
  if (arg && "directory" in arg) return arg.directory
  if (!sessionId) return undefined
  return lookup(sessionId)
}

export function openSource(arg: OpenArgs | undefined, sessionId: string | undefined): string | undefined {
  if (arg?.comment) return WORKSPACE_SOURCE_ID
  if (!arg?.turnId || !sessionId) return arg?.initialSourceId
  return turnSourceId(sessionId, arg.turnId)
}

export function openTarget(arg: OpenArgs | undefined, handler: CommentHandler | undefined): CommentHandler | undefined {
  return typeof arg?.onComments === "function" ? arg.onComments : handler
}

export function reactionRequest(msg: Record<string, unknown>): ReactionRequest | undefined {
  if (typeof msg.commentId !== "string") return
  if (!isPRReactionContent(msg.reaction)) return
  if (typeof msg.add !== "boolean") return
  return { commentId: msg.commentId, reaction: msg.reaction, add: msg.add }
}

export function hasReactionComment(pr: PRStatus | undefined, id: string): boolean {
  return (
    pr?.comments?.comments.some((comment) => comment.id === id) ||
    pr?.conversation?.some((comment) => comment.id === id) ||
    false
  )
}

export function buildPanelContext(
  arg: OpenArgs | undefined,
  sessionId: string | undefined,
  dir: string | undefined,
  source: string | undefined,
): PanelContext {
  const ctx: PanelContext = {
    workspaceRoot: getWorkspaceRoot(),
    sessionId,
    dir,
    comment: arg?.comment,
    beside: arg?.beside,
    initialSourceId: source,
    initialFile: arg?.file ?? arg?.comment?.file,
    hidePicker: !!(!arg?.comment && arg?.turnId && sessionId),
  }
  if (arg?.comment) {
    ctx.initialMarkdown = false
    return ctx
  }
  if (typeof arg?.file === "string" && /\.(md|mdx|markdown)$/i.test(arg.file)) {
    ctx.initialMarkdown = true
  }
  return ctx
}

export function buildDiffViewerHtml(
  webview: vscode.Webview,
  extensionUri: vscode.Uri,
  connection: aks_copilot_connection_service,
): string {
  return buildWebviewHtml(webview, {
    scriptUri: webview.asWebviewUri(vscode.Uri.joinPath(extensionUri, "dist", "diff-viewer.js")),
    styleUri: webview.asWebviewUri(vscode.Uri.joinPath(extensionUri, "dist", "diff-viewer.css")),
    iconsBaseUri: webview.asWebviewUri(vscode.Uri.joinPath(extensionUri, "assets", "icons")),
    workerUri: webview.asWebviewUri(vscode.Uri.joinPath(extensionUri, "dist", "shiki-worker.js")),
    title: "Changes",
    port: connection.getServerInfo()?.port,
    extraStyles: "#root { display: flex; flex-direction: column; }",
  })
}
