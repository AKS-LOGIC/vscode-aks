/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * Backs the `aks-copilot-session:` scheme with the workbench's native chat.
 *
 * GitHub Copilot renders its sessions in native chat by registering a
 * `chatSessionContentProvider`. This fork listed sessions natively but opened
 * the legacy webview to display one. Registering a content provider makes the
 * Sessions tab open the native transcript and send new turns to the same
 * participant handler, so the webview is no longer on the path.
 */

import * as vscode from "vscode"
import type { aks_copilot_connection_service } from "../services/cli-backend"
import { AKS_SESSION_SCHEME, parseSessionResource } from "./aks-copilot-sessions"
import type { AksCopilotSessionStore } from "../aks-copilot-chat-participant"

interface engine_text_part {
	readonly type?: string
	readonly text?: string
}

interface engine_message {
	readonly type?: string
	readonly text?: string
	readonly content?: readonly engine_text_part[]
}

interface chat_content_api {
	registerChatSessionContentProvider?(
		scheme: string,
		provider: unknown,
		participant: vscode.ChatParticipant,
	): vscode.Disposable
}

/** The proposed turn classes, which the published types do not carry. */
const TurnTypes = vscode as unknown as {
	ChatRequestTurn2: new (
		prompt: string,
		command: string | undefined,
		references: readonly unknown[],
		participant: string,
		toolReferences: readonly unknown[],
		editedFileEvents: readonly unknown[] | undefined,
		id: string | undefined,
		modelId: string | undefined,
		modeInstructions: unknown,
	) => unknown
	ChatResponseTurn2: new (
		id: string | undefined,
		response: readonly unknown[],
		result: unknown,
		participant: string,
		command: string | undefined,
	) => unknown
}

/**
 * Rebuild the native history from the engine transcript so a reopened session
 * shows its prior turns. Only user prompts and assistant text are mapped; tool
 * and reasoning parts are not replayed.
 */
async function build_history(
	connection_service: aks_copilot_connection_service,
	session_id: string,
	directory: string,
	participantId: string,
): Promise<unknown[]> {
	const history: unknown[] = []
	try {
		const client = await connection_service.getClientAsync(directory)
		const response = await (
			client as unknown as {
				session: {
					messages: (
						input: { sessionID: string; directory: string },
						options: { throwOnError: true },
					) => Promise<{ data?: { data?: readonly engine_message[] } }>
				}
			}
		).session.messages({ sessionID: session_id, directory }, { throwOnError: true })
		for (const message of response.data?.data ?? []) {
			if (message.type === "user" && typeof message.text === "string") {
				history.push(
					new TurnTypes.ChatRequestTurn2(message.text, undefined, [], participantId, [], undefined, undefined, undefined, undefined),
				)
				continue
			}
			if (message.type === "assistant") {
				const parts = (message.content ?? [])
					.filter((part) => part.type === "text" && typeof part.text === "string")
					.map((part) => new vscode.ChatResponseMarkdownPart(part.text ?? ""))
				if (parts.length) {
					history.push(new TurnTypes.ChatResponseTurn2(undefined, parts, {}, participantId, undefined))
				}
			}
		}
	} catch (error) {
		console.warn("[aks-copilot] could not load native session history:", error)
	}
	return history
}

/**
 * Register the native content provider for aks-copilot sessions. Environments
 * without the proposed API get a no-op disposable.
 */
export function registerAksCopilotSessionContent(
	connection_service: aks_copilot_connection_service,
	participant: vscode.ChatParticipant,
	store: AksCopilotSessionStore,
	participantId: string,
	handleRequest: (
		request: vscode.ChatRequest,
		chat_context: vscode.ChatContext,
		stream: vscode.ChatResponseStream,
		token: vscode.CancellationToken,
	) => Promise<vscode.ChatResult>,
): vscode.Disposable {
	const api = (vscode as unknown as { chat?: chat_content_api }).chat
	if (!api?.registerChatSessionContentProvider) {
		return new vscode.Disposable(() => undefined)
	}

	const provider = {
		async provideChatSessionContent(resource: vscode.Uri): Promise<unknown> {
			const parsed = parseSessionResource(resource)
			if (!parsed) {
				return { history: [] }
			}
			// Route this resource's turns to the engine session it names.
			store.set(resource.toString(), parsed.sessionId)
			const history = await build_history(connection_service, parsed.sessionId, parsed.dir, participantId)
			return {
				history,
				requestHandler: (
					request: vscode.ChatRequest,
					chat_context: vscode.ChatContext,
					stream: vscode.ChatResponseStream,
					token: vscode.CancellationToken,
				) => handleRequest(request, chat_context, stream, token),
			}
		},
	}

	return api.registerChatSessionContentProvider(AKS_SESSION_SCHEME, provider, participant)
}
