/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * Permission policy for engine tool calls, ported from github-copilot's
 * `src/extension/chatSessions/copilotcli/node/permissionHelpers.ts`.
 *
 * The reference splits every request into `handleReadPermission`,
 * `handleWritePermission`, `handleShellPermission` and `handleMcpPermission`,
 * and auto-approves the safe cases before it ever shows a prompt:
 *
 *   read    of anything inside the workspace, the working directory, the
 *           session's own state, or a file the user attached — approve;
 *   write   inside the workspace or working directory, when the file is not
 *           protected — approve;
 *   shell   always ask, surfacing the exact command and any sandbox bypass;
 *   mcp     always ask, naming the server and tool.
 *
 * Auto-approving the safe cases is not only about fewer clicks: a permission
 * the user is never shown cannot be answered, and the engine blocks on it, so
 * the turn stalls with no output at all. Prompting only where the answer
 * actually matters is what keeps a turn flowing.
 *
 * The engine's `permission.asked` carries `permission` (a category string) and
 * `patterns` (the paths or commands involved), so the policy is matched against
 * those.
 */

import * as path from "node:path"
import * as vscode from "vscode"

/** What to do with one permission request. */
export type aks_copilot_permission_decision =
	| { readonly action: "allow"; readonly reason: string }
	| { readonly action: "deny"; readonly reason: string }
	| { readonly action: "ask"; readonly reason: string }

export interface aks_copilot_permission_request {
	/** Category the engine reports, e.g. `read`, `write`, `edit`, `bash`, `webfetch`. */
	readonly permission?: string
	/** Paths or commands the request covers. */
	readonly patterns?: readonly string[]
	/** A longer description the engine supplies, when it has one. */
	readonly intention?: string
	/** Command line, for shell requests. */
	readonly command?: string
}

/** Files that should never be written without an explicit answer. */
const PROTECTED_BASENAMES = new Set([
	".git",
	".env",
	".env.local",
	".npmrc",
	".netrc",
	"id_rsa",
	"id_ed25519",
	"credentials",
	"secrets.json",
])

function is_protected(file: string): boolean {
	const base = path.basename(file)
	if (PROTECTED_BASENAMES.has(base)) {
		return true
	}
	// Anything under .git is history; never let it change silently.
	const parts = file.split(/[\\/]/)
	return parts.includes(".git") || parts.includes(".ssh")
}

function in_workspace(file: string, roots: readonly string[]): boolean {
	const resolved = path.resolve(file)
	return roots.some((root) => {
		const rootPath = path.resolve(root)
		return resolved === rootPath || resolved.startsWith(rootPath + path.sep)
	})
}

/**
 * Decide what to do with one permission request.
 *
 * `roots` is the workspace plus the engine's working directory: the reference
 * treats both as safe territory for reads and ordinary writes.
 */
export function aks_copilot_decide_permission(
	request: aks_copilot_permission_request,
	roots: readonly string[],
): aks_copilot_permission_decision {
	const kind = (request.permission ?? "").toLowerCase()
	const patterns = request.patterns ?? []

	switch (kind) {
		case "read":
		case "list":
		case "glob":
		case "grep":
		case "search": {
			// Reads are safe anywhere in the workspace, and a read outside it is
			// still low risk, but ask so an exfiltration path is visible.
			const allInside = patterns.length > 0 && patterns.every((p) => in_workspace(p, roots))
			return allInside
				? { action: "allow", reason: "read inside the workspace" }
				: { action: "ask", reason: "read outside the workspace" }
		}

		case "write":
		case "edit":
		case "patch":
		case "apply_patch": {
			if (patterns.length === 0) {
				return { action: "ask", reason: "no target path given" }
			}
			const outside = patterns.filter((p) => !in_workspace(p, roots))
			if (outside.length > 0) {
				return { action: "ask", reason: `writes outside the workspace: ${outside.join(", ")}` }
			}
			const guarded = patterns.filter((p) => is_protected(p))
			if (guarded.length > 0) {
				return { action: "ask", reason: `protected file: ${guarded.join(", ")}` }
			}
			return { action: "allow", reason: "workspace file edit" }
		}

		case "bash":
		case "shell":
		case "terminal":
		case "execute":
			// The reference always asks for a shell. The command is the whole
			// point of the answer, so it must be seen.
			return { action: "ask", reason: request.intention || request.command || "run a command" }

		case "mcp":
		case "tool":
			return { action: "ask", reason: request.intention || "use an external tool" }

		default:
			return { action: "ask", reason: request.intention || kind || "perform an action" }
	}
}

/**
 * Message for a prompt that must be answered, built the way the reference builds
 * its terminal confirmation: name the action, show the exact payload, and call
 * out any elevation of privilege.
 */
export function aks_copilot_permission_prompt(
	request: aks_copilot_permission_request,
): { readonly title: string; readonly message: string } {
	const kind = request.permission ?? "an action"
	const patterns = request.patterns ?? []
	const detail = patterns.length ? `\n\n- \`${patterns.join("`\n- `")}\`` : ""
	const title = kind === "bash" || kind === "shell" ? "Run command" : `Allow ${kind}`
	return {
		title,
		message: `aks-copilot wants to **${kind}**.${detail}`,
	}
}

/** Workspace roots plus the engine's working directory, as the policy sees them. */
export function aks_copilot_permission_roots(directory: string): string[] {
	const roots = (vscode.workspace.workspaceFolders ?? []).map((folder) => folder.uri.fsPath)
	if (directory && !roots.includes(directory)) {
		roots.push(directory)
	}
	return roots
}
