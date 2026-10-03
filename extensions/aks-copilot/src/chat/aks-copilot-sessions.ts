/**
 * Native chat session provider.
 *
 * Replaces the webview `history` surface (components/history/{SessionList,
 * CloudSessionList,HistoryView}.tsx) with the workbench's session list via the
 * `chatSessionsProvider` proposed API. See script/check-native-surfaces.mjs,
 * which tracks this migration.
 *
 * Design notes:
 *
 * - Decision: selecting an item REOPENS that exact aks-copilot session with its
 *   transcript, rather than seeding a new workbench chat. aks-copilot owns its
 *   own session model (cloud sessions, subagents, engine transcripts), so
 *   discarding the transcript would defeat the point of a session list.
 * - Every item's `resource` is an `aks-copilot-session:` URI carrying the session
 *   id and the directory it lives in. The directory travels in the URI because
 *   the engine's `listSessions(dir)` is directory-scoped and sessions can move
 *   between worktrees.
 * - The workbench orders items itself (newest first). The webview's relative-date
 *   grouping (today/yesterday/thisWeek/...) has no native equivalent:
 *   `ChatSessionItem` has no group field, and the `groups` in this API belong to
 *   provider-option pickers (models/subagents), not session lists.
 */

import * as vscode from "vscode"
import type { Session } from "@aks-copilot/sdk/v2/client"

/** Session type registered with the workbench session list. */
export const AKS_CHAT_SESSION_TYPE = "aks-copilot.session"

/** URI scheme for aks-copilot sessions. */
export const AKS_SESSION_SCHEME = "aks-copilot-session"

/** What the provider needs from the host in order to enumerate sessions. */
export interface AksSessionSource {
	/** Directories to enumerate: the project root plus any known worktrees. */
	directories(): readonly string[]
	/** Lists root-level sessions in a directory. */
	listSessions(dir: string): Promise<readonly Session[]>
}

export function sessionResource(sessionId: string, dir: string): vscode.Uri {
	return vscode.Uri.from({
		scheme: AKS_SESSION_SCHEME,
		path: `/${sessionId}`,
		query: encodeURIComponent(dir),
	})
}

export function parseSessionResource(uri: vscode.Uri): { sessionId: string; dir: string } | undefined {
	if (uri.scheme !== AKS_SESSION_SCHEME) return undefined
	const sessionId = uri.path.replace(/^\//, "")
	if (!sessionId) return undefined
	let dir = ""
	try {
		dir = decodeURIComponent(uri.query)
	} catch {
		dir = uri.query
	}
	return { sessionId, dir }
}

/** A session plus the directory it was found in. */
interface LocatedSession {
	session: Session
	dir: string
}

/**
 * Enumerates root-level sessions across every known directory.
 *
 * Child sessions (`parentID` set) are skipped: they are subagent turns within a
 * root task, not listable sessions. Ids are deduplicated because the same
 * session can be visible from more than one worktree.
 */
async function collectSessions(source: AksSessionSource, token: vscode.CancellationToken): Promise<LocatedSession[]> {
	const dirs = [...new Set(source.directories().filter((d) => !!d))]
	const results = await Promise.all(
		dirs.map(async (dir) => {
			try {
				const sessions = await source.listSessions(dir)
				return sessions.map((session) => ({ session, dir }))
			} catch (err) {
				console.warn(`[aks-copilot] listing sessions for ${dir} failed:`, err)
				return [] as LocatedSession[]
			}
		}),
	)

	if (token.isCancellationRequested) return []

	const seen = new Set<string>()
	const out: LocatedSession[] = []
	for (const located of results.flat()) {
		const { id, parentID } = located.session
		if (parentID !== undefined && parentID !== null) continue
		if (seen.has(id)) continue
		seen.add(id)
		out.push(located)
	}
	return out
}

function statusFor(goal: unknown): vscode.ChatSessionStatus | undefined {
	if (!goal || typeof goal !== "object" || !("status" in goal)) return undefined
	const status = (goal as { status?: unknown }).status
	switch (status) {
		case "active":
			return vscode.ChatSessionStatus.InProgress
		case "complete":
			return vscode.ChatSessionStatus.Completed
		case "blocked":
			return vscode.ChatSessionStatus.Failed
		default:
			return undefined
	}
}

/**
 * Registers the native session list.
 *
 * @param source enumerates sessions for the current workspace.
 * @param onOpen invoked when the user opens a session from the list, with the
 * session id and the directory it lives in.
 */
export function registerAksCopilotSessions(
	source: AksSessionSource,
	onOpen: (sessionId: string, dir: string) => void | Promise<void>,
): vscode.Disposable {
	let pending: vscode.CancellationTokenSource | undefined

	// The workbench calls this on first load and whenever it asks for a refresh.
	const controller = vscode.chat.createChatSessionItemController(AKS_CHAT_SESSION_TYPE, async (token) => {
		pending?.cancel()
		pending = new vscode.CancellationTokenSource()
		const cancellation = pending.token

		const located = await collectSessions(source, cancellation)
		if (cancellation.isCancellationRequested || token.isCancellationRequested) return

		const items = located.map(({ session, dir }) => {
			const resource = sessionResource(session.id, dir)
			const goal = session.metadata?.["kilo.goal"] as { text?: string; status?: string } | undefined
			const item = controller.createChatSessionItem(
				resource,
				session.title?.trim() || goal?.text?.trim() || "Untitled session",
			)
			const created = typeof session.time?.created === "number" ? session.time.created : undefined
			if (created !== undefined) {
				item.timing = {
					created,
					...(typeof session.time?.updated === "number" ? { lastRequestEnded: session.time.updated } : {}),
				}
			}
			const status = statusFor(goal)
			if (status !== undefined) {
				item.status = status
			}
			if (goal?.text) {
				item.description = goal.text
			}
			return item
		})

		controller.items.replace(items)
	})

	// Surface selection back to the host so the chosen session is reopened.
	const openCommand = vscode.commands.registerCommand("aks-copilot.session.open", async (uri: vscode.Uri) => {
		await openAksCopilotSession(uri, onOpen)
	})

	return new vscode.Disposable(() => {
		pending?.cancel()
		openCommand.dispose()
		controller.dispose()
	})
}

/** Opens a session through the host's own restore path. */
export async function openAksCopilotSession(uri: vscode.Uri, onOpen: (sessionId: string, dir: string) => void | Promise<void>) {
	const parsed = parseSessionResource(uri)
	if (!parsed) return
	await onOpen(parsed.sessionId, parsed.dir)
}
