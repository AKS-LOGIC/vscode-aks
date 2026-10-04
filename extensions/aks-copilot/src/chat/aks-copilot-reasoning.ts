/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * Reasoning/thinking streaming for the chat participant.
 *
 * Extracted from aks-copilot-chat-participant.ts to keep that file within the
 * pure-code-line budget enforced by check:loc.
 */

import * as vscode from "vscode"

/**
 * `thinkingProgress` is proposed (chatParticipantAdditions, which this extension
 * declares) and is absent from the published @types/vscode, so it is reached
 * through a narrow structural cast rather than an `any`.
 */
interface thinking_stream extends vscode.ChatResponseStream {
	thinkingProgress?(delta: { text?: string | string[]; id: string; metadata?: Record<string, unknown> }): void
}

/**
 * Emit the newly-appended part of a reasoning delta.
 *
 * The engine reports cumulative text per id, so only the growth since the last
 * call is forwarded. Previously this ran through `stream.progress` and truncated
 * each delta at 160 characters; it now uses the real thinking stream and sends
 * the whole delta, falling back to progress on a host without the method.
 */
export function emit_aks_copilot_reasoning(
	stream: vscode.ChatResponseStream,
	id: string,
	text: string,
	emitted: Map<string, number>,
): void {
	const key = `reasoning:${id}`
	const previous = emitted.get(key) ?? 0
	if (text.length <= previous) {
		return
	}
	const delta = text.slice(previous)
	emitted.set(key, text.length)

	const thinking = stream as thinking_stream
	if (thinking.thinkingProgress) {
		thinking.thinkingProgress({ text: delta, id })
		return
	}
	stream.progress(delta.slice(0, 160))
}
