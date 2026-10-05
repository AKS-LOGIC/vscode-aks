/**
 * Native edit attribution for aks-copilot.
 *
 * The engine edits files itself and reports a unified `patch`; it does not emit
 * `TextEdit`s. The workbench computes agent diffs by snapshotting a file when an
 * external edit starts and again when it stops, so we must bracket the engine's
 * own edit: start `stream.externalEdit` while the tool part is `running` and
 * resolve it when that call completes (`completed`/`error`).
 *
 * File paths are known while the tool runs for `edit`/`write` (input.filePath)
 * and `apply_patch` (parsed from the patch headers).
 */

import * as path from "node:path"
import * as vscode from "vscode"

export interface aks_copilot_edit_part {
	readonly id?: string
	readonly tool?: string
	readonly callID?: string
	readonly state?: {
		readonly status?: string
		readonly input?: Record<string, unknown>
		readonly metadata?: Record<string, unknown>
	}
}

const PATCH_HEADERS = ["*** Add File:", "*** Delete File:", "*** Update File:", "*** Move to:"]

export interface aks_copilot_pending_edits {
	readonly resolvers: Map<string, () => void>
}

export function aks_copilot_create_pending_edits(): aks_copilot_pending_edits {
	return { resolvers: new Map() }
}

/** Extract file paths from an `apply_patch` body. */
export function aks_copilot_patch_file_paths(patch_text: string): string[] {
	const files: string[] = []
	for (const line of patch_text.split("\n")) {
		const trimmed = line.trim()
		for (const header of PATCH_HEADERS) {
			if (trimmed.startsWith(header)) {
				const value = trimmed.slice(header.length).trim()
				if (value) {
					files.push(value)
				}
				break
			}
		}
	}
	return files
}

function input_string(part: aks_copilot_edit_part, key: string): string | undefined {
	const value = part.state?.input?.[key]
	return typeof value === "string" && value ? value : undefined
}

/** Target file paths for a running tool part, resolved against the workspace. */
export function aks_copilot_edit_targets(part: aks_copilot_edit_part): string[] {
	if (part.tool === "edit" || part.tool === "write") {
		const file = input_string(part, "filePath")
		return file ? [file] : []
	}
	if (part.tool === "apply_patch") {
		const patch = input_string(part, "patchText")
		return patch ? aks_copilot_patch_file_paths(patch) : []
	}
	return []
}

function to_uri(file: string, directory: string): vscode.Uri {
	return vscode.Uri.file(path.isAbsolute(file) ? file : path.join(directory, file))
}

function part_key(part: aks_copilot_edit_part): string | undefined {
	return part.callID ?? part.id
}

interface external_edit_stream {
	externalEdit?(target: vscode.Uri | vscode.Uri[], callback: () => Thenable<unknown>): Thenable<unknown>
}

/** Start an external edit bracket for a running file-mutating tool part. */
export function aks_copilot_edits_begin(
	stream: vscode.ChatResponseStream,
	part: aks_copilot_edit_part,
	pending: aks_copilot_pending_edits,
	directory: string,
): void {
	if (part.state?.status !== "running") {
		return
	}
	const key = part_key(part)
	const files = aks_copilot_edit_targets(part)
	if (!key || !files.length || pending.resolvers.has(key)) {
		return
	}
	const external = stream as unknown as external_edit_stream
	if (!external.externalEdit) {
		return
	}
	const gate = Promise.withResolvers<void>()
	pending.resolvers.set(key, gate.resolve)
	const uris = files.map((file) => to_uri(file, directory))
	void Promise.resolve(external.externalEdit(uris, () => gate.promise)).catch(() => undefined)
}

/** Resolve the external edit started for this tool part. */
export function aks_copilot_edits_end(part: aks_copilot_edit_part, pending: aks_copilot_pending_edits): void {
	const status = part.state?.status
	if (status !== "completed" && status !== "error") {
		return
	}
	const key = part_key(part)
	if (!key) {
		return
	}
	const resolve = pending.resolvers.get(key)
	if (resolve) {
		pending.resolvers.delete(key)
		resolve()
	}
}

interface edit_presentation_stream {
	push?(part: unknown): void
}

interface text_edit_part_ctor {
	new (target: vscode.Uri, edits: vscode.TextEdit[] | true): unknown
}

/**
 * Present a completed file-mutating tool call as a reviewable edit, ported from
 * github-copilot's `sessionEventRenderer.ts` `tool.execution_complete` branch:
 *
 * ```
 * for (const uri of editedUris) {
 *     push(new ChatResponseMarkdownPart('\n````\n'))
 *     push(new ChatResponseCodeblockUriPart(uri, true, editId))
 *     push(new ChatResponseTextEditPart(uri, []))   // open the group
 *     push(new ChatResponseTextEditPart(uri, true)) // close it
 *     push(new ChatResponseMarkdownPart('\n````\n'))
 * }
 * ```
 *
 * The engine edits files itself and reports a patch rather than `TextEdit`s, so
 * the group is opened with an empty edit list: the workbench snapshots the file
 * around the edit and renders the diff itself. `presentation: 'hidden'` keeps the
 * raw tool row out of the way once the edit is shown.
 *
 * This is what turns an engine edit into the accept/reject diff inline chat and
 * the chat editor show. Without it an edit lands silently with nothing to review.
 */
export function aks_copilot_edits_present(
	stream: vscode.ChatResponseStream,
	part: aks_copilot_edit_part,
	directory: string,
): void {
	const status = part.state?.status
	if (status !== "completed" && status !== "error") {
		return
	}
	const files = aks_copilot_edit_targets(part)
	if (!files.length) {
		return
	}
	const push = (stream as unknown as edit_presentation_stream).push?.bind(stream)
	const TextEditPart = (vscode as unknown as { ChatResponseTextEditPart?: text_edit_part_ctor })
		.ChatResponseTextEditPart
	const CodeblockUriPart = (vscode as unknown as {
		ChatResponseCodeblockUriPart?: new (uri: vscode.Uri, isEdit: boolean, editId: string) => unknown
	}).ChatResponseCodeblockUriPart
	const MarkdownPart = (vscode as unknown as { ChatResponseMarkdownPart?: new (value: string) => unknown })
		.ChatResponseMarkdownPart
	if (!push || !TextEditPart) {
		return
	}
	const editId = part_key(part) ?? String(files[0])
	for (const file of files) {
		const uri = to_uri(file, directory)
		if (MarkdownPart) {
			push(new MarkdownPart("\n````\n"))
		}
		if (CodeblockUriPart) {
			push(new CodeblockUriPart(uri, true, editId))
		}
		push(new TextEditPart(uri, []))
		push(new TextEditPart(uri, true))
		if (MarkdownPart) {
			push(new MarkdownPart("\n````\n"))
		}
	}
}
