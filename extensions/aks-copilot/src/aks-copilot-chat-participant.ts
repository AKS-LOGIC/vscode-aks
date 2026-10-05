import * as vscode from "vscode"
import type { aks_copilot_connection_service } from "./services/cli-backend/connection-service"
import { aks_copilot_resolve_engine_mode } from "./chat/aks-copilot-engine-modes"
import { aks_copilot_is_known_engine_mode } from "./chat/aks-copilot-mode-registry"
import {
	aks_copilot_permission_confirmation,
	aks_copilot_permission_message,
	aks_copilot_reply_to_confirmations,
	type aks_copilot_confirmation,
} from "./chat/aks-copilot-approvals"
import {
	aks_copilot_create_pending_edits,
	aks_copilot_edits_begin,
	aks_copilot_edits_end,
	aks_copilot_edits_present,
} from "./chat/aks-copilot-edits"
import { aks_copilot_model_selection } from "./chat/aks-copilot-model-selection"
import {
	aks_copilot_emit_growth,
	aks_copilot_emit_error,
	aks_copilot_emit_aborted,
} from "./chat/aks-copilot-response-parts"
import { AksCopilotTitleProvider, type chat_title_provider } from "./chat/aks-copilot-title-provider"
import { aks_copilot_error_message } from "./chat/aks-copilot-error"
import { emit_aks_copilot_reasoning } from "./chat/aks-copilot-reasoning"
import { registerAksCopilotSessionContent } from "./chat/aks-copilot-session-content"
import { aks_copilot_reference_parts, aks_copilot_tool_reference_parts, aks_copilot_editor_context, aks_copilot_editor_parts } from "./chat/aks-copilot-prompt-parts"
import {
	aks_copilot_create_tool_invocations,
	aks_copilot_tool_update,
	aks_copilot_tool_finish_all,
} from "./chat/aks-copilot-tool-invocations"
import {
	aks_copilot_decide_permission,
	aks_copilot_permission_prompt,
	aks_copilot_permission_roots,
} from "./chat/aks-copilot-permission-policy"
import {
	aks_copilot_permission_client,
	aks_copilot_permission_directories,
	aks_copilot_list_pending_permissions,
} from "./chat/aks-copilot-permission-recovery"

/**
 * Native chat participant for aks-copilot.
 *
 * The workbench draws the chat UI; aks-copilot streams content from its agent
 * engine into a `ChatResponseStream`. This participant is the default agent
 * (`product.json.defaultChatAgent`), replacing GitHub Copilot.
 *
 * The participant id here MUST match `contributes.chatParticipants[].id` in
 * package.json.
 */

export const aks_copilot_participant_id = "aks-copilot"
/** Inline chat (Ctrl+I). Separate participant so inline edits never become chat sessions. */
export const aks_copilot_inline_participant_id = "aks-copilot.editor"
const aks_copilot_session_metadata_key = "aks_copilot_session_id"
const aks_copilot_conversation_state_key = "aks-copilot.chat.sessions"

interface AksCopilotPart {
	readonly id?: string
	readonly type?: string
	readonly text?: string
	readonly tool?: string
	readonly callID?: string
	readonly state?: {
		readonly status?: string
		readonly input?: Record<string, unknown>
		readonly metadata?: Record<string, unknown>
	}
}

interface AksCopilotEvent {
	readonly type?: string
	readonly properties?: {
		readonly sessionID?: string
		readonly part?: AksCopilotPart
		readonly reason?: string
		readonly status?: { readonly type?: string; readonly attempt?: number; readonly message?: string }
		readonly error?: { readonly message?: string; readonly name?: string; readonly data?: { readonly message?: string } }
	}
	readonly data?: { readonly sessionID?: string; readonly part?: AksCopilotPart }
}

/** The workspace directory the engine should run against. */
function aks_copilot_workspace_directory(): string {
	return vscode.workspace.workspaceFolders?.[0]?.uri.fsPath ?? process.cwd()
}

/**
 * Resolve the engine session for an event. `resolveEventSessionId` handles
 * events that only carry a messageID; direct `properties.sessionID` covers
 * turn/status/error events (notably `session.turn.close`, which the naive
 * part-only filter would otherwise drop and hang the turn).
 */
function aks_copilot_event_session_id(event: AksCopilotEvent, connection_service: aks_copilot_connection_service): string | undefined {
	// The private chat proposal exposes a durable conversation key per request.
	return (
		event.properties?.sessionID ??
		event.data?.sessionID ??
		connection_service.resolveEventSessionId(event as never)
	)
}

function aks_copilot_part_of(event: AksCopilotEvent): AksCopilotPart | undefined {
	if (event.type === "message.part.updated") {
		return event.properties?.part
	}
	if (event.type === "message.part.updated.1") {
		return event.data?.part
	}
	return undefined
}

/** Durable per-conversation key, when the private proposal is active. */
function aks_copilot_conversation_key(request: vscode.ChatRequest): string | undefined {
	const extended = request as unknown as { sessionResource?: vscode.Uri; sessionId?: string }
	return extended.sessionResource?.toString() ?? extended.sessionId
}

function aks_copilot_history_session(history: readonly unknown[]): string | undefined {
	for (let index = history.length - 1; index >= 0; index--) {
		const turn = history[index] as { result?: { metadata?: Record<string, unknown> } }
		const value = turn?.result?.metadata?.[aks_copilot_session_metadata_key]
		if (typeof value === "string" && value) {
			return value
		}
	}
	return undefined
}

/**
 * Engine agent for the selected native chat mode, or `undefined` for the engine
 * default. Unknown custom agents are dropped so a workspace `.agent.md` cannot
 * select a non-existent engine agent.
 */
function aks_copilot_engine_mode_for(request: vscode.ChatRequest): string | undefined {
	const resolved = aks_copilot_resolve_engine_mode(request as never)
	return resolved && aks_copilot_is_known_engine_mode(resolved) ? resolved : undefined
}

export interface AksCopilotSessionStore {
	get(key: string): string | undefined
	set(key: string, value: string): void
}

async function aks_copilot_resolve_session(
	client: { session: { create: (input: unknown, options: unknown) => Promise<{ data?: { id?: string } }> } },
	request: vscode.ChatRequest,
	chat_context: vscode.ChatContext,
	store: AksCopilotSessionStore,
	directory: string,
): Promise<string> {
	const conversation = aks_copilot_conversation_key(request)
	const stored = conversation ? store.get(conversation) : undefined
	const session_id = stored ?? aks_copilot_history_session(chat_context.history)
	if (session_id) {
		if (conversation) store.set(conversation, session_id)
		return session_id
	}
	const { data } = await client.session.create({ directory }, { throwOnError: true })
	const created = data?.id
	if (!created) {
		throw new Error("The aks agent engine did not return a session id.")
	}
	if (conversation) store.set(conversation, created)
	return created
}

export async function aks_copilot_handle_request(
	connection_service: aks_copilot_connection_service,
	store: AksCopilotSessionStore,
	request: vscode.ChatRequest,
	chat_context: vscode.ChatContext,
	stream: vscode.ChatResponseStream,
	token: vscode.CancellationToken,
): Promise<vscode.ChatResult> {
	const directory = aks_copilot_workspace_directory()

	let client: Awaited<ReturnType<aks_copilot_connection_service["getClientAsync"]>>
	try {
		client = await connection_service.getClientAsync(directory)
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error)
		stream.markdown(`aks-copilot could not connect to its agent engine: ${message}`)
		return { errorDetails: { message } }
	}

	// Confirmation-only request: the user answered a native permission prompt.
	// Reply to the engine and stop; the original turn's handler streams on.
	// github-copilot handles this first and answers with visible text
	// (remoteAgents.ts: "Your preference has been saved."), so the accepting
	// request is never a blank turn.
	const extended_request = request as unknown as {
		acceptedConfirmationData?: aks_copilot_confirmation[]
		rejectedConfirmationData?: aks_copilot_confirmation[]
	}
	const answered = (extended_request.acceptedConfirmationData?.length ?? 0) +
		(extended_request.rejectedConfirmationData?.length ?? 0)
	if (await aks_copilot_reply_to_confirmations(client as never, {
		accepted: extended_request.acceptedConfirmationData,
		rejected: extended_request.rejectedConfirmationData,
	})) {
		stream.markdown(
			answered === 1
				? "\n\nPermission recorded — resuming.\n"
				: `\n\n${answered} permissions recorded — resuming.\n`,
		)
		return {}
	}

	let session_id: string
	try {
		session_id = await aks_copilot_resolve_session(client as never, request, chat_context, store, directory)
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error)
		stream.markdown(`aks-copilot could not start a session: ${message}`)
		return { errorDetails: { message } }
	}

	// Re-surface anything the engine is still blocked on. Ported from the kilo
	// reference's fetchAndSendPendingPermissions: a permission that arrived
	// before this participant was listening would otherwise stall the turn with
	// no output at all, because the engine waits on an answer nobody can give.
	const clientPermissions = aks_copilot_permission_client(connection_service)
	if (clientPermissions) {
		const pending = await aks_copilot_list_pending_permissions(
			clientPermissions,
			aks_copilot_permission_directories(directory, [directory]),
			new Set([session_id]),
		)
		for (const permission of pending) {
			const prompt = aks_copilot_permission_prompt({
				permission: permission.permission,
				patterns: permission.patterns,
				intention: permission.metadata?.description as string | undefined,
			})
			const confirmable = stream as unknown as {
				confirmation?: (title: string, message: string, data: unknown, buttons?: string[]) => void
			}
			stream.markdown(`\n\n${prompt.message}\n\n`)
			confirmable.confirmation?.(
				prompt.title,
				prompt.message,
				{ requestID: permission.id, directory: permission.directory },
				["Allow Once", "Reject"],
			)
		}
	}

	// `markdown` appends, so track the emitted offset per part and forward only
	// the delta from each growing snapshot.
	const emitted = new Map<string, number>()
	const completion = Promise.withResolvers<void>()
	// Proposed API: native tool-invocation UI. The invocation lifecycle (start →
	// complete) is what clears the chat's working indicator, so tools are tracked
	// by call id and completed from the engine's tool-part status.
	const tool_invocations = aks_copilot_create_tool_invocations()
	const pending_edits = aks_copilot_create_pending_edits()

	const unsubscribe = connection_service.onEventFiltered(
		(event) => aks_copilot_event_session_id(event as AksCopilotEvent, connection_service) === session_id,
		(event) => {
			const typed = event as AksCopilotEvent
			if (typed.type === "permission.asked") {
				const data = aks_copilot_permission_confirmation(typed as never, directory)
				const properties = typed.properties as
					| {
							readonly permission?: string
							readonly patterns?: readonly string[]
							readonly intention?: string
							readonly command?: string
					  }
					| undefined
				const request = {
					permission: properties?.permission,
					patterns: properties?.patterns,
					intention: properties?.intention,
					command: properties?.command,
				}
				// Ported from github-copilot's permissionHelpers: auto-approve the
				// safe cases instead of prompting. A prompt nobody answers blocks the
				// engine forever, so only ask where the answer matters.
				const decision = aks_copilot_decide_permission(request, aks_copilot_permission_roots(directory))
				if (decision.action !== "ask" && data) {
					void (client as never as {
						permission: { reply: (i: unknown, o?: unknown) => Promise<unknown> }
					})
						.permission.reply(
							{ requestID: data.requestID, directory: data.directory, reply: decision.action === "allow" ? "once" : "reject" },
							{ throwOnError: false },
						)
						.catch(() => undefined)
					return
				}
				if (data) {
					const confirmable = stream as unknown as {
						confirmation?: (title: string, message: string, data: unknown, buttons?: string[]) => void
					}
					const prompt = aks_copilot_permission_prompt(request)
					// Buttons are not decoration: github-copilot always passes them
					// (remoteAgents.ts `responseStream.confirmation(..., [Authorize, ...])`),
					// and without them the part renders no action to accept or refuse, so
					// the engine waits on a prompt the user cannot answer. The markdown
					// line above it guarantees the turn is never a blank "no response".
					stream.markdown(`\n\n${prompt.message}\n\n`)
					confirmable.confirmation?.(prompt.title, prompt.message, data, ["Allow Once", "Reject"])
				}
				return
			}
			if (typed.type === "session.error") {
				aks_copilot_emit_error(stream, undefined, aks_copilot_error_message(typed.properties?.error))
				completion.resolve()
				return
			}
			if (typed.type === "session.turn.close") {
				// Nothing can arrive after this, so any invocation the engine never
				// finished is closed here rather than left spinning.
				aks_copilot_tool_finish_all(stream, tool_invocations)
				const reason = typed.properties?.reason
				if (reason && reason !== "completed") {
					// As the reference's `abort` branch renders it, so a stop reads as a
					// status line rather than model output.
					aks_copilot_emit_aborted(stream, reason)
				}
				completion.resolve()
				return
			}
			if (typed.type === "session.status") {
				const status = typed.properties?.status
				// `busy` is the engine's normal working state, not something to tell the
				// user: `progress` messages persist, so announcing it here left "busy"
				// on screen after the answer had already finished. Surface only the
				// states that are actually worth reporting.
				if (status?.type === "retry") {
					stream.progress(`Retrying (attempt ${status.attempt ?? 1}): ${status.message ?? ""}`.trim())
				} else if (status?.type === "pending" || status?.type === "connecting") {
					stream.progress(`aks-copilot is ${status.type}`)
				}
				return
			}
			const part = aks_copilot_part_of(typed)
			if (!part) {
				return
			}
			if (part.type === "text" && typeof part.text === "string" && part.id) {
				// Growth only: the engine re-sends a part's whole text on each update.
				aks_copilot_emit_growth(stream, `text:${part.id}`, part.text, emitted)
			} else if (part.type === "reasoning" && typeof part.text === "string" && part.id) {
				emit_aks_copilot_reasoning(stream, part.id, part.text, emitted)
			} else if (part.type === "tool" && part.tool) {
				if (part.state?.status === "running") {
					aks_copilot_edits_begin(stream, part, pending_edits, directory)
				} else if (part.state?.status === "completed" || part.state?.status === "error") {
					aks_copilot_edits_end(part, pending_edits)
					// Engine edits become an accept/reject diff, the way
					// github-copilot's sessionEventRenderer presents them.
					aks_copilot_edits_present(stream, part, directory)
				}
				// Drives the native invocation UI: starts on pending/running, completes
				// on completed/error. Never finishing a started call is what leaves the
				// chat showing its working indicator forever.
				aks_copilot_tool_update(stream, part, tool_invocations)
			}
		},
	)

	const cancellation = token.onCancellationRequested(() => {
		void client.session.abort({ sessionID: session_id }, { throwOnError: true }).catch(() => undefined)
		completion.resolve()
	})

	try {
		const selection = aks_copilot_model_selection(request as never)
		const editor_context = aks_copilot_editor_context(request, directory)
		await client.session.promptAsync({
			sessionID: session_id,
			directory,
			parts: [
				...aks_copilot_reference_parts(request),
				...aks_copilot_tool_reference_parts(request),
				// Inline requests carry their code on `location2`, not in `prompt`.
				...aks_copilot_editor_parts(request),
				{ type: "text", text: request.prompt },
			],
			agent: aks_copilot_engine_mode_for(request),
			// `variant` is the reasoning level the picker chose; the engine maps it to
			// the model's own `reasoningEffort`. Omitted when the picker has no choice
			// in play, so the engine falls back to the model default.
			...(selection ? { model: { providerID: selection.providerID, modelID: selection.modelID } } : {}),
			...(selection?.variant ? { variant: selection.variant } : {}),
			...(editor_context ? { editorContext: editor_context } : {}),
		} as never)
		await completion.promise
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error)
		stream.markdown(`\n\n**aks-copilot error:** ${message}`)
		return { errorDetails: { message } }
	} finally {
		cancellation.dispose()
		unsubscribe()
	}

	return { metadata: { [aks_copilot_session_metadata_key]: session_id } }
}

/**
 * Register the aks-copilot chat participant. Returns a disposable the caller
 * pushes onto the extension context.
 */
/**
 * Inline chat (Ctrl+I) handler.
 *
 * Inline chat is not a chat request. GitHub Copilot routes it to a separate
 * participant (`github.copilot.editingSessionEditor`, `locations: ["editor"]`,
 * no modes) with its own `Intent.InlineChat` flow, and it never opens a chat
 * session — the edit is scoped to the editor and the result is a diff to accept.
 *
 * So this handler runs one ephemeral engine turn and deliberately does none of
 * the chat plumbing:
 *
 * - no conversation -> session map entry (nothing to resume),
 * - no session metadata on the result (so it never appears in chat history),
 * - no follow-ups.
 *
 * The code to act on is forwarded from `location2` (the selection) along with
 * the editor context, and the engine's own file edits are surfaced through
 * `externalEdit`, which inline chat renders as a reviewable diff.
 */
export async function aks_copilot_handle_inline_request(
	connection_service: aks_copilot_connection_service,
	request: vscode.ChatRequest,
	stream: vscode.ChatResponseStream,
	token: vscode.CancellationToken,
): Promise<vscode.ChatResult> {
	const directory = aks_copilot_workspace_directory()

	let client: Awaited<ReturnType<aks_copilot_connection_service["getClientAsync"]>>
	try {
		client = await connection_service.getClientAsync(directory)
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error)
		stream.markdown(`aks-copilot could not connect to its agent engine: ${message}`)
		return { errorDetails: { message } }
	}

	// Throwaway session: created for this turn and never recorded anywhere.
	let session_id: string
	try {
		const { data } = await (client as never as {
			session: { create: (input: unknown, options: unknown) => Promise<{ data?: { id?: string } }> }
		}).session.create({ directory }, { throwOnError: true })
		const created = data?.id
		if (!created) {
			throw new Error("The aks agent engine did not return a session id.")
		}
		session_id = created
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error)
		stream.markdown(`aks-copilot could not start an inline session: ${message}`)
		return { errorDetails: { message } }
	}

	const emitted = new Map<string, number>()
	const completion = Promise.withResolvers<void>()
	const tool_invocations = aks_copilot_create_tool_invocations()
	const pending_edits = aks_copilot_create_pending_edits()

	const unsubscribe = connection_service.onEventFiltered(
		(event) => aks_copilot_event_session_id(event as AksCopilotEvent, connection_service) === session_id,
		(event) => {
			const typed = event as AksCopilotEvent
			if (typed.type === "session.turn.close") {
				aks_copilot_tool_finish_all(stream, tool_invocations)
				completion.resolve()
				return
			}
			if (typed.type === "session.error") {
				aks_copilot_emit_error(stream, undefined, aks_copilot_error_message(typed.properties?.error))
				completion.resolve()
				return
			}
			const part = aks_copilot_part_of(typed)
			if (!part) {
				return
			}
			if (part.type === "text" && typeof part.text === "string" && part.id) {
				// Growth only: the engine re-sends a part's whole text on each update.
				aks_copilot_emit_growth(stream, `text:${part.id}`, part.text, emitted)
			} else if (part.type === "tool" && part.tool) {
				if (part.state?.status === "running") {
					aks_copilot_edits_begin(stream, part, pending_edits, directory)
				} else if (part.state?.status === "completed" || part.state?.status === "error") {
					aks_copilot_edits_end(part, pending_edits)
					// Engine edits become an accept/reject diff, the way
					// github-copilot's sessionEventRenderer presents them.
					aks_copilot_edits_present(stream, part, directory)
				}
				aks_copilot_tool_update(stream, part, tool_invocations)
			}
		},
	)

	const cancellation = token.onCancellationRequested(() => {
		void (client as never as { session: { abort: (i: unknown, o: unknown) => Promise<unknown> } })
			.session.abort({ sessionID: session_id }, { throwOnError: true })
			.catch(() => undefined)
		completion.resolve()
	})

	try {
		const selection = aks_copilot_model_selection(request as never)
		const editor_context = aks_copilot_editor_context(request, directory)
		await (client as never as {
			session: { promptAsync: (input: unknown, options?: unknown) => Promise<unknown> }
		}).session.promptAsync({
			sessionID: session_id,
			directory,
			parts: [
				...aks_copilot_editor_parts(request),
				{ type: "text", text: request.prompt },
			],
			...(selection ? { model: { providerID: selection.providerID, modelID: selection.modelID } } : {}),
			...(selection?.variant ? { variant: selection.variant } : {}),
			...(editor_context ? { editorContext: editor_context } : {}),
		})
		await completion.promise
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error)
		stream.markdown(`\n\n**aks-copilot error:** ${message}`)
		return { errorDetails: { message } }
	} finally {
		cancellation.dispose()
		unsubscribe()
	}

	// No metadata: an inline turn must not surface as a chat session.
	return {}
}

export function register_aks_copilot_chat_participant(
	connection_service: aks_copilot_connection_service,
	context: vscode.ExtensionContext,
): vscode.Disposable {
	// Durable conversation -> engine session map. The in-memory Map is the hot
	// path; globalState survives reloads.
	const persisted = context.globalState.get<Record<string, string>>(aks_copilot_conversation_state_key) ?? {}
	const sessions = new Map<string, string>(Object.entries(persisted))
	const store: AksCopilotSessionStore = {
		get: (key) => sessions.get(key),
		set: (key, value) => {
			sessions.set(key, value)
			void context.globalState.update(aks_copilot_conversation_state_key, Object.fromEntries(sessions))
		},
	}

	const participant = vscode.chat.createChatParticipant(aks_copilot_participant_id, (request, chat_context, stream, token) =>
		aks_copilot_handle_request(connection_service, store, request, chat_context, stream, token),
	)
	try {
		participant.iconPath = new vscode.ThemeIcon("aks-logo")
	} catch {
		// Cosmetic only; a missing icon id must not break registration.
	}
	participant.followupProvider = {
		provideFollowups(): vscode.ChatFollowup[] {
			return []
		},
	}
	// Titles for sessions, as github-copilot's ChatTitleProvider supplies: a
	// conversation shows a name in the session list instead of "New session".
	// `titleProvider` is proposed and absent from the published typings.
	;(participant as unknown as { titleProvider?: chat_title_provider }).titleProvider =
		new AksCopilotTitleProvider()
	// Open sessions in native chat, not the legacy webview.
	const sessionContent = registerAksCopilotSessionContent(connection_service, participant, store, aks_copilot_participant_id, (req, ctx, stream, token) => aks_copilot_handle_request(connection_service, store, req, ctx, stream, token))

	// Inline chat gets its own participant, as github-copilot does with
	// `github.copilot.editingSessionEditor` (`locations: ["editor"]`, no modes).
	// Keeping it separate is what keeps inline edits out of chat history: the
	// panel participant persists sessions, this one never does.
	const inlineParticipant = vscode.chat.createChatParticipant(
		aks_copilot_inline_participant_id,
		(request, _context, stream, token) => aks_copilot_handle_inline_request(connection_service, request, stream, token),
	)
	try {
		inlineParticipant.iconPath = new vscode.ThemeIcon("aks-logo")
	} catch {
		// Cosmetic only.
	}
	inlineParticipant.followupProvider = { provideFollowups: () => [] }

	return vscode.Disposable.from(participant, sessionContent, inlineParticipant)
}
