/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * Native tool-invocation UI for the engine's tool calls.
 *
 * The engine runs its own tool loop and reports each call as a `tool` part that
 * moves through `pending` → `running` → `completed`/`error`. The workbench needs
 * that lifecycle as `ChatToolInvocationPart`s: one pushed when the call starts
 * (`isComplete: false`) and the same part pushed again when it finishes
 * (`isComplete: true`).
 *
 * The lifecycle is ported from github-copilot's `processToolExecutionStart` /
 * `processToolExecutionComplete` in `copilotCLITools.ts`, which keep the created
 * `ChatToolInvocationPart` in a map keyed by `toolCallId` and mutate it on
 * completion (`isComplete = true`, `isError`, `isConfirmed`) before pushing it
 * again. `enablePartialUpdate` is what routes the second push to the workbench's
 * `externalToolInvocationUpdate` (create-or-update / complete) instead of
 * appending a second entry.
 *
 * Without the completing push the invocation never resolves and the chat sticks
 * on its working indicator ("Evaluating") for the rest of the turn.
 */

import * as vscode from "vscode"

/** The lifecycle the engine reports for a tool call. */
export interface aks_copilot_tool_part {
	readonly id?: string
	readonly callID?: string
	readonly tool?: string
	readonly state?: {
		readonly status?: string
		readonly input?: Record<string, unknown>
		readonly metadata?: Record<string, unknown>
		readonly output?: unknown
		readonly error?: unknown
	}
}

interface tool_invocation_part {
	toolName: string
	toolCallId: string
	isError?: boolean
	isComplete?: boolean
	isConfirmed?: boolean
	invocationMessage?: string
	pastTenseMessage?: string
	enablePartialUpdate?: boolean
	presentation?: "hidden" | "hiddenAfterComplete"
}

interface tool_invocation_stream {
	push?(part: unknown): void
}

type tool_invocation_ctor = new (toolName: string, toolCallId: string, errorMessage?: string) => tool_invocation_part

/**
 * The workbench's `ChatToolInvocationPart`. Not in the extension's published
 * `vscode` typings (it is behind `chatParticipantAdditions`), but present on the
 * API surface, and `push` only accepts a real instance of it.
 */
function tool_invocation_ctor(): tool_invocation_ctor | undefined {
	return (vscode as unknown as { ChatToolInvocationPart?: tool_invocation_ctor }).ChatToolInvocationPart
}

/** Human label for a tool call, e.g. "read" → "Read". */
function tool_label(tool: string): string {
	const trimmed = tool.trim()
	return trimmed ? trimmed.charAt(0).toUpperCase() + trimmed.slice(1) : "Tool"
}

export interface aks_copilot_tool_invocations {
	/** Pushed invocations by tool call id, so completion can mutate the same part. */
	readonly parts: Map<string, tool_invocation_part>
}

export function aks_copilot_create_tool_invocations(): aks_copilot_tool_invocations {
	return { parts: new Map() }
}

function call_id(part: aks_copilot_tool_part): string {
	return part.callID ?? part.id ?? part.tool ?? ""
}

/**
 * Handle one tool-part update from the engine.
 *
 * Starts an invocation on `pending`/`running` and completes it on
 * `completed`/`error`. Both directions are idempotent: the engine repeats a
 * status while input streams, and only the first start and first finish matter.
 */
export function aks_copilot_tool_update(
	stream: vscode.ChatResponseStream,
	part: aks_copilot_tool_part,
	invocations: aks_copilot_tool_invocations,
): void {
	const tool = part.tool
	const status = part.state?.status
	if (!tool || !status) {
		return
	}
	const push = (stream as unknown as tool_invocation_stream).push?.bind(stream)
	const Ctor = tool_invocation_ctor()
	if (!push || !Ctor) {
		return
	}

	const id = call_id(part)
	if (!id) {
		return
	}

	if (status === "pending" || status === "running") {
		if (invocations.parts.has(id)) {
			return
		}
		const created = new Ctor(tool, id)
		created.isComplete = false
		created.isConfirmed = true
		created.enablePartialUpdate = true
		created.invocationMessage = `${tool_label(tool)}: ${describe_input(part)}`
		created.pastTenseMessage = `${tool_label(tool)}ed`
		invocations.parts.set(id, created)
		push(created)
		return
	}

	if (status !== "completed" && status !== "error") {
		return
	}
	const existing = invocations.parts.get(id)
	if (!existing) {
		// A finish without a start (a turn resumed mid-call): still show it, as
		// complete, so the call is not invisible.
		const created = new Ctor(tool, id)
		created.isComplete = true
		created.isConfirmed = true
		created.enablePartialUpdate = true
		created.invocationMessage = `${tool_label(tool)}: ${describe_input(part)}`
		created.pastTenseMessage = `${tool_label(tool)}ed`
		invocations.parts.set(id, created)
		push(created)
		return
	}
	if (existing.isComplete) {
		return
	}
	existing.isComplete = true
	existing.isError = status === "error"
	existing.isConfirmed = true
	existing.invocationMessage = `${tool_label(tool)}: ${describe_input(part)}`
	existing.pastTenseMessage = status === "error" ? `${tool_label(tool)} failed` : `${tool_label(tool)}ed`
	// Ported from github-copilot's genericToolInvocationCompleted: the workbench
	// renders ChatSimpleToolResultData as collapsible input/output, so the user
	// sees what the tool was asked and what it returned.
	if (status === "completed") {
		const output = part.state?.output
		if (output !== undefined) {
			;(existing as { toolSpecificData?: unknown }).toolSpecificData = {
				input: JSON.stringify(part.state?.input ?? {}, null, 2),
				output: typeof output === "string" ? output : JSON.stringify(output, null, 2),
			}
		}
	}
	push(existing)
}

/** Short summary of the tool's input, for the invocation's label. */
function describe_input(part: aks_copilot_tool_part): string {
	const input = part.state?.input ?? {}
	for (const key of ["filePath", "path", "pattern", "query", "command", "url", "note"]) {
		const value = input[key]
		if (typeof value === "string" && value.trim()) {
			const one_line = value.trim().split("\n")[0] ?? ""
			return one_line.length > 60 ? `${one_line.slice(0, 57)}...` : one_line
		}
	}
	return "..."
}

/**
 * Complete every invocation still open. Called when a turn ends so a tool the
 * engine never finished does not keep the chat's working indicator alive.
 */
export function aks_copilot_tool_finish_all(
	stream: vscode.ChatResponseStream,
	invocations: aks_copilot_tool_invocations,
): void {
	const push = (stream as unknown as tool_invocation_stream).push?.bind(stream)
	if (!push) {
		return
	}
	for (const part of invocations.parts.values()) {
		if (part.isComplete) {
			continue
		}
		part.isComplete = true
		part.isConfirmed = true
		part.pastTenseMessage = part.invocationMessage
		push(part)
	}
	invocations.parts.clear()
}
