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
