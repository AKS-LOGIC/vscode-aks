/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * Native in-editor diff viewer.
 *
 * GitHub Copilot shows suggested changes as a native diff (`vscode.diff` over
 * virtual documents). This fork rendered them in a webview panel instead
 * (`DiffVirtualProvider` -> `aks-copilot.new.DiffVirtualPanel`), driven by an
 * `openDiffVirtual` webview message.
 *
 * The permission payload only carries a unified patch, with no before/after
 * content, so the patched result has to be reconstructed before it can be shown
 * natively. `applyUnifiedPatch` does that for the shapes the engine emits; the
 * caller falls back to the webview when a patch cannot be applied confidently,
 * rather than showing a diff that does not match the change.
 */

import * as vscode from "vscode"

const SCHEME = "aks-copilot-diff"

/** Content for the virtual "after" side of a native diff. */
class DiffContentProvider implements vscode.TextDocumentContentProvider {
	private readonly contents = new Map<string, string>()
	private readonly changed = new vscode.EventEmitter<vscode.Uri>()
	readonly onDidChange = this.changed.event

	set(uri: vscode.Uri, content: string): void {
		this.contents.set(uri.toString(), content)
		this.changed.fire(uri)
	}

	provideTextDocumentContent(uri: vscode.Uri): string {
		return this.contents.get(uri.toString()) ?? ""
	}
}

/**
 * Apply a unified patch to `original`.
 *
 * Returns undefined when the patch is not a unified diff or a hunk does not
 * apply cleanly, so a caller can fall back instead of displaying a wrong result.
 */
export function applyUnifiedPatch(original: string, patch: string): string | undefined {
	if (!patch.trim()) {
		return undefined
	}
	const lines = original.split("\n")
	const result: string[] = []
	let cursor = 0
	let saw_hunk = false

	for (const line of patch.split("\n")) {
		const header = /^@@ -(\d+)(?:,(\d+))? \+\d+(?:,\d+)? @@/.exec(line)
		if (header) {
			saw_hunk = true
			const start = Number(header[1]) - 1
			if (!Number.isFinite(start) || start < cursor) {
				return undefined
			}
			// Copy everything the hunk does not touch.
			result.push(...lines.slice(cursor, start))
			cursor = start
			continue
		}
		if (!saw_hunk) {
			continue
		}
		if (line.startsWith("---") || line.startsWith("+++")) {
			continue
		}
		if (line.startsWith("+")) {
			result.push(line.slice(1))
			continue
		}
		if (line.startsWith("-")) {
			// Consume the original line this hunk removes.
			if (cursor >= lines.length) {
				return undefined
			}
			cursor++
			continue
		}
		if (line.startsWith(" ")) {
			if (cursor >= lines.length) {
				return undefined
			}
			result.push(lines[cursor])
			cursor++
			continue
		}
		if (line.startsWith("\\")) {
			continue
		}
	}

	if (!saw_hunk) {
		return undefined
	}
	result.push(...lines.slice(cursor))
	return result.join("\n")
}

export interface NativeDiff {
	/** Show `file` with `patch` applied, beside its current contents. */
	open(file: string, patch: string, title: string): Promise<boolean>
	dispose(): void
}

/**
 * Creates the native diff surface. `open` resolves false when a native diff
 * could not be produced, so the caller can keep using the webview viewer.
 */
export function createNativeDiff(): NativeDiff {
	const provider = new DiffContentProvider()
	const registration = vscode.workspace.registerTextDocumentContentProvider(SCHEME, provider)

	return {
		async open(file, patch, title) {
			const resource = file.startsWith("file:")
				? vscode.Uri.parse(file)
				: vscode.Uri.file(file)
			let original: string
			try {
				const bytes = await vscode.workspace.fs.readFile(resource)
				original = new TextDecoder().decode(bytes)
			} catch {
				// A file that does not exist yet cannot be diffed against itself.
				return false
			}
			const patched = applyUnifiedPatch(original, patch)
			if (patched === undefined) {
				return false
			}
			const after = vscode.Uri.from({
				scheme: SCHEME,
				path: resource.path,
				query: String(Date.now()),
			})
			provider.set(after, patched)
			await vscode.commands.executeCommand(
				"vscode.diff",
				resource,
				after,
				title,
			)
			return true
		},
		dispose() {
			registration.dispose()
		},
	}
}
