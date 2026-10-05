/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * Chat session titles, ported from github-copilot's
 * `src/extension/prompt/node/title.ts` (`ChatTitleProvider`).
 *
 * The reference takes the first user message and asks a small utility model for
 * a short title. That infrastructure (an endpoint provider, a rendered title
 * prompt) is Copilot-specific, so this derives the title from the first prompt
 * directly and passes it through the fork's existing `parseSessionTitle`
 * sanitiser — which strips control characters and bidi marks so a title cannot
 * visually spoof the UI.
 *
 * The provider is what makes a session show a name in the workbench's session
 * list instead of "New session", which is the visible part of the Copilot
 * behaviour.
 */

import * as vscode from "vscode"
import { parseSessionTitle, SESSION_TITLE_LIMIT } from "../shared/session-title"

/**
 * The proposed `ChatTitleProvider` shape. It is not in the published
 * `@types/vscode`, so it is declared structurally here and assigned through a
 * narrow cast rather than an `any`.
 */
export interface chat_title_provider {
	provideChatTitle(
		context: vscode.ChatContext,
		token: vscode.CancellationToken,
	): Promise<string | undefined>
}

/** First user prompt in the conversation, as the reference reads it. */
function first_prompt(context: vscode.ChatContext): string {
	for (const turn of context.history) {
		const request = turn as { prompt?: unknown }
		if (typeof request.prompt === "string" && request.prompt.trim()) {
			return request.prompt.trim()
		}
	}
	return ""
}

/**
 * A readable title for one prompt.
 *
 * Takes the first non-empty line, drops a leading slash-command prefix so
 * "/fix the type error" titles as "fix the type error", and truncates at the
 * sanitiser's limit.
 */
export function aks_copilot_derive_title(prompt: string): string {
	const line = prompt.split("\n").find((candidate) => candidate.trim())?.trim() ?? ""
	const withoutCommand = line.replace(/^\/[a-z-]+\s+/i, "")
	const candidate = withoutCommand || line
	if (candidate.length <= SESSION_TITLE_LIMIT) {
		return candidate
	}
	return `${candidate.slice(0, SESSION_TITLE_LIMIT - 1).trimEnd()}…`
}

/**
 * Titles for chat sessions, as the reference's `provideChatTitle` does: read the
 * first user message and answer with a short name for the conversation.
 */
export class AksCopilotTitleProvider implements chat_title_provider {
	async provideChatTitle(
		context: vscode.ChatContext,
		_token: vscode.CancellationToken,
	): Promise<string | undefined> {
		const prompt = first_prompt(context)
		if (!prompt) {
			return undefined
		}
		const parsed = parseSessionTitle(aks_copilot_derive_title(prompt))
		if ("error" in parsed) {
			return undefined
		}
		return parsed.value
	}
}
