/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * Inline chat entry points, ported from github-copilot's
 * `src/extension/inlineChat/vscode-node/inlineChatCommands.ts`.
 *
 * Copilot does not drive the inline widget directly. Its editor commands
 * (`explain`, `fix`, `generate`) hand off to VS Code's own inline chat through
 * `vscode.editorChat.start`, passing:
 *
 *   message      the prompt, including any `/command` prefix
 *   autoSend     submit immediately instead of leaving the input filled
 *   initialRange the range the edit applies to (the selection)
 *   attachments  extra URIs to include as context
 *
 * That is why Copilot's inline edits never become chat sessions: the request
 * goes to the editor participant (`locations: ["editor"]`), which is scoped to
 * the range and produces a diff to accept, and nothing is appended to the chat
 * transcript.
 *
 * The command ids are the ones this fork already ships, so existing keybindings
 * and context menus keep working; only where they route changes.
 */

import * as vscode from "vscode"

/** `initialRange` for a prompt: the selection, or the cursor line when empty. */
function initial_range(): vscode.Range | undefined {
	const editor = vscode.window.activeTextEditor
	if (!editor) {
		return undefined
	}
	return editor.selection
}

/** Diagnostics intersecting the selection, as text — Copilot's `doFix` does this. */
function diagnostics_in_selection(): string {
	const editor = vscode.window.activeTextEditor
	if (!editor) {
		return ""
	}
	return vscode.languages
		.getDiagnostics(editor.document.uri)
		.filter((d) => !editor.selection.isEmpty && !!d.range.intersection(editor.selection))
		.map((d) => d.message)
		.join(", ")
}

interface editor_chat_start_options {
	message?: string
	autoSend?: boolean
	initialRange?: vscode.Range
	attachments?: vscode.Uri[]
}

/** Hand a prompt to VS Code's inline chat, exactly as the reference does. */
async function start_inline_chat(options: editor_chat_start_options): Promise<void> {
	await vscode.commands.executeCommand("vscode.editorChat.start", options)
}

/**
 * Register the editor commands that open inline chat.
 *
 * Each returns the promise from the command so a caller (test, menu) can await
 * the inline session, matching the reference's `doExplain`/`doFix`/`doGenerate`.
 */
export function registerAksCopilotInlineChat(): vscode.Disposable {
	const disposables: vscode.Disposable[] = []

	// Copilot: doExplain — `/explain` plus the selection as context.
	disposables.push(
		vscode.commands.registerCommand("aks-copilot.new.explainCode", async (arg?: unknown) => {
			const message = typeof arg === "string" && arg ? arg : "/explain "
			await start_inline_chat({ message, initialRange: initial_range() })
		}),
	)

	// Copilot: doFix — `/fix` with the diagnostics in the selection, auto-sent.
	disposables.push(
		vscode.commands.registerCommand("aks-copilot.new.fixCode", async () => {
			const diagnostics = diagnostics_in_selection()
			await start_inline_chat({
				message: `/fix ${diagnostics}`.trimEnd(),
				autoSend: true,
				initialRange: initial_range(),
			})
		}),
	)

	// Copilot: doGenerate — `/generate`, left unsent so the user can refine it.
	disposables.push(
		vscode.commands.registerCommand("aks-copilot.new.improveCode", async () => {
			await start_inline_chat({ message: "/improve ", initialRange: initial_range() })
		}),
	)

	// Plain inline chat over the current selection, for the Ctrl+I-equivalent entry
	// points and the editor context menu.
	disposables.push(
		vscode.commands.registerCommand("aks-copilot.new.inlineChat", async () => {
			await start_inline_chat({ message: "", initialRange: initial_range() })
		}),
	)

	// Generate tests for the selection, handed to inline chat like the others.
	disposables.push(
		vscode.commands.registerCommand("aks-copilot.new.testsCode", async () => {
			await start_inline_chat({ message: "/tests ", autoSend: true, initialRange: initial_range() })
		}),
	)

	return vscode.Disposable.from(...disposables)
}
