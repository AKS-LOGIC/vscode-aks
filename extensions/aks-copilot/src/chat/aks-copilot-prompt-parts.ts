/**
 * Prompt parts the participant builds from a VS Code chat request.
 *
 * Files/drag-drop become engine file parts; tool references become a short text
 * instruction because the engine's prompt has no tool part.
 */

import * as vscode from "vscode"

export function aks_copilot_reference_parts(request: vscode.ChatRequest): Array<Record<string, unknown>> {
	const parts: Array<Record<string, unknown>> = []
	for (const reference of request.references ?? []) {
		const value = reference.value
		const uri =
			value instanceof vscode.Uri
				? value
				: value && typeof value === "object" && "uri" in value
					? (value as vscode.Location).uri
					: undefined
		if (!uri || uri.scheme !== "file") {
			continue
		}
		// Containment: never forward paths outside the workspace, matching the
		// webview's file-mention rules.
		if (!vscode.workspace.getWorkspaceFolder(uri)) {
			continue
		}
		parts.push({
			type: "file",
			mime: "text/plain",
			url: uri.toString(),
			filename: uri.path.split("/").pop(),
			source: { type: "file", path: uri.fsPath },
		})
	}
	return parts
}

export function aks_copilot_tool_reference_parts(request: vscode.ChatRequest): Array<Record<string, unknown>> {
	const names = (request.toolReferences ?? [])
		.map((tool) => tool.name)
		.filter((name): name is string => typeof name === "string" && name.length > 0)
	return names.length ? [{ type: "text", text: `Tools the user referenced: ${names.join(", ")}` }] : []
}

/**
 * Editor state for the engine's `editorContext`: which file the user is in, and
 * what is on screen. Without this an inline (Ctrl+I) request reaches the engine
 * as bare prompt text with no code to act on, so "generate comments" over a
 * selection produces nothing.
 */
export function aks_copilot_editor_context(
	request: vscode.ChatRequest,
	directory: string,
): Record<string, unknown> | undefined {
	const data = (request as unknown as { location2?: unknown }).location2
	const editor = (data as { editor?: vscode.TextEditor } | undefined)?.editor
	const document = editor?.document
	if (!document || document.uri.scheme !== "file") {
		return undefined
	}
	const tabs = vscode.window.tabGroups.all
		.flatMap((group) => group.tabs)
		.map((tab) => (tab.input as { uri?: vscode.Uri })?.uri)
		.filter((uri): uri is vscode.Uri => uri instanceof vscode.Uri && uri.scheme === "file")
		.map((uri) => uri.fsPath)
	return {
		directory,
		activeFile: document.uri.fsPath,
		visibleFiles: vscode.window.visibleTextEditors
			.map((e) => e.document.uri.fsPath)
			.filter((file) => file.length > 0),
		openTabs: tabs,
	}
}

/**
 * The user's inline selection and surrounding code as a prompt part.
 *
 * Inline chat sends only the typed instruction; the selected code lives on
 * `location2`. Forwarding it is what makes an inline edit possible at all.
 */
export function aks_copilot_editor_parts(request: vscode.ChatRequest): Array<Record<string, unknown>> {
	const data = (request as unknown as { location2?: unknown }).location2
	const editor_data = data as
		| { document?: vscode.TextDocument; selection?: vscode.Selection; wholeRange?: vscode.Range }
		| undefined
	const document = editor_data?.document
	if (!document || document.uri.scheme !== "file") {
		return []
	}
	const selection = editor_data?.selection
	const parts: Array<Record<string, unknown>> = []

	// The selection is the region to act on; an empty selection means the whole
	// range inline chat prepared, or the whole file as a last resort.
	const target =
		selection && !selection.isEmpty
			? selection
			: editor_data?.wholeRange && !editor_data.wholeRange.isEmpty
				? editor_data.wholeRange
				: undefined
	const body = target ? document.getText(target) : document.getText()
	if (!body.trim()) {
		return []
	}
	parts.push({
		type: "text",
		text:
			`File: ${document.uri.fsPath}\n` +
			(target
				? `Selected range: lines ${target.start.line + 1}-${target.end.line + 1}\n`
				: "Whole file is in scope.\n") +
			"```\n" +
			body +
			"\n```",
	})
	return parts
}
