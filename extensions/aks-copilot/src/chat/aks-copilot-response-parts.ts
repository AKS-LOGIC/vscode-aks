/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * Response shaping for assistant text, ported from github-copilot's
 * `src/extension/chatSessions/common/sessionEventRenderer.ts`.
 *
 * Two things that module does before text reaches the chat:
 *
 * 1. `extractPRMetadata` — an assistant message can carry a `<pr_metadata …/>`
 *    tag describing a pull request. Copilot lifts that out and renders it as a
 *    native `ChatResponsePullRequestPart` instead of leaving markup in the text.
 *
 * 2. `appendAssistantMessageContent` — text is emitted once, through a single
 *    path, so a message that arrives both as deltas and as a whole is not shown
 *    twice.
 *
 * The engine streams cumulative snapshots per part id, so the caller tracks how
 * much of each part has been emitted and forwards only the growth.
 */

import * as vscode from "vscode"

interface pull_request_part_ctor {
	new (value: {
		uri?: vscode.Uri
		title?: string
		description?: string
		author?: string
		linkTag?: string
	}): unknown
}

const PR_METADATA_REGEX =
	/<pr_metadata\s+uri="(?<uri>[^"]+)"\s+title="(?<title>[^"]+)"\s+description="(?<description>[^"]+)"\s+author="(?<author>[^"]+)"\s+linkTag="(?<linkTag>[^"]+)"\s*\/?>/

/**
 * Remove the scaffolding tags the engine wraps around a message, ported from
 * github-copilot's `stripReminders`:
 *
 *     <reminder>…</reminder>, <attachments>…</attachments>,
 *     <userRequest>…</userRequest>, <user_query>…</user_query>,
 *     <context>…</context>, <current_datetime>…</current_datetime>,
 *     <pr_metadata …/>
 *
 * These are prompt-assembly tags, not content. Left in, they show up as raw XML
 * in the chat, so Copilot strips them before the message is rendered.
 */
export function aks_copilot_strip_scaffolding(text: string): string {
	return text
		.replace(/<reminder>[\s\S]*?<\/reminder>\s*/g, "")
		.replace(/<attachments>[\s\S]*?<\/attachments>\s*/g, "")
		.replace(/<userRequest>[\s\S]*?<\/userRequest>\s*/g, "")
		.replace(/<user_query>[\s\S]*?<\/user_query>\s*/g, "")
		.replace(/<context>[\s\S]*?<\/context>\s*/g, "")
		.replace(/<current_datetime>[\s\S]*?<\/current_datetime>\s*/g, "")
		.replace(/<pr_metadata[^>]*\/?>\s*/g, "")
		.trim()
}

export interface aks_copilot_response_text {
	/** Text with any PR metadata tag removed. */
	readonly cleaned: string
	/** The PR the tag described, when there was one. */
	readonly pullRequest?: {
		readonly uri: vscode.Uri
		readonly title: string
		readonly description: string
		readonly author: string
		readonly linkTag: string
	}
}

/**
 * Split a PR metadata tag out of assistant text.
 *
 * Ported from the reference's `extractPRMetadata`, which matches the tag, drops
 * it from the message and returns the parts separately so the chat shows a PR
 * card rather than an XML attribute list.
 */
export function aks_copilot_extract_pull_request(content: string): aks_copilot_response_text {
	const match = PR_METADATA_REGEX.exec(content)
	if (!match?.groups) {
		return { cleaned: content }
	}
	const { uri, title, description, author, linkTag } = match.groups
	return {
		cleaned: content.replace(PR_METADATA_REGEX, "").trimStart(),
		pullRequest: {
			uri: vscode.Uri.parse(uri ?? ""),
			title: title ?? "",
			description: description ?? "",
			author: author ?? "",
			linkTag: linkTag ?? "",
		},
	}
}

interface response_stream_ext {
	push?(part: unknown): void
}

/**
 * Emit assistant text, with any embedded PR rendered as a native part.
 *
 * Ported from the reference's `appendAssistantMessageContent`: the PR part is
 * pushed first, then the remaining markdown.
 */
export function aks_copilot_emit_text(
	stream: vscode.ChatResponseStream,
	text: string,
): void {
	const { cleaned, pullRequest } = aks_copilot_extract_pull_request(text)
	if (pullRequest) {
		const Ctor = (vscode as unknown as { ChatResponsePullRequestPart?: pull_request_part_ctor })
			.ChatResponsePullRequestPart
		const push = (stream as unknown as response_stream_ext).push?.bind(stream)
		if (Ctor && push) {
			push(new Ctor(pullRequest))
		}
	}
	if (cleaned) {
		stream.markdown(cleaned)
	}
}

/** Per-part streaming state: the raw text seen so far and how much was shown. */
export interface aks_copilot_text_state {
	raw: string
	sent: number
}

/**
 * Forward only the growth of a part, with the scaffolding tags stripped.
 *
 * The engine re-sends a part's whole text on every update, so emitting each
 * snapshot verbatim would repeat the message. Stripping runs against the whole
 * accumulated text and only the difference is shown, because a tag split across
 * two updates would otherwise leak half of its markup into the chat — the
 * reference strips the complete message (`stripReminders`) rather than a delta.
 *
 * Returns the state so callers can keep it per part id.
 */
export function aks_copilot_emit_growth(
	stream: vscode.ChatResponseStream,
	id: string,
	raw: string,
	state: Map<string, aks_copilot_text_state>,
): void {
	const entry = state.get(id) ?? { raw: "", sent: 0 }
	if (raw.length < entry.raw.length) {
		// The part restarted; show it afresh.
		entry.sent = 0
	}
	entry.raw = raw
	const shown = aks_copilot_strip_scaffolding(raw)
	if (shown.length <= entry.sent) {
		state.set(id, entry)
		return
	}
	aks_copilot_emit_text(stream, shown.slice(entry.sent))
	entry.sent = shown.length
	state.set(id, entry)
}

/**
 * Report a failed turn, ported from the reference's `session.error` branch of
 * `appendResponsePartsForEvent`:
 *
 *     ctx.currentResponseParts.push(new ChatResponseMarkdownPart(
 *         `\n\n❌ Error: (${event.data.errorType}) ${event.data.message}`));
 *
 * The failure kind is kept in the text because "why did this stop" is the
 * question the format answers.
 */
export function aks_copilot_emit_error(
	stream: vscode.ChatResponseStream,
	type: string | undefined,
	message: string,
): void {
	const kind = type ? `(${type}) ` : ""
	stream.markdown(`\n\n❌ Error: ${kind}${message}`)
}

/**
 * Report a cancelled turn, ported from the reference's `abort` branch:
 *
 *     ctx.currentResponseParts.push(new ChatResponseMarkdownPart(
 *         new MarkdownString(`_Aborted: ${event.data.reason}_`)));
 *
 * Italic, so a stop reads as a status line rather than model output.
 */
export function aks_copilot_emit_aborted(stream: vscode.ChatResponseStream, reason: string): void {
	stream.markdown(`\n\n_Aborted: ${reason}_`)
}

/**
 * Surface a non-fatal warning, matching the reference's `ChatResponseWarningPart`
 * usage for ignored files and similar notices.
 */
export function aks_copilot_emit_warning(
	stream: vscode.ChatResponseStream,
	message: string,
): void {
	const WarningPart = (vscode as unknown as {
		ChatResponseWarningPart?: new (value: string) => unknown
	}).ChatResponseWarningPart
	const push = (stream as unknown as { push?: (part: unknown) => void }).push?.bind(stream)
	if (WarningPart && push) {
		push(new WarningPart(message))
		return
	}
	stream.markdown(`\n\n⚠️ ${message}`)
}
