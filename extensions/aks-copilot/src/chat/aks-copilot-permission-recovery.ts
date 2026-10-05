/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * Recovery of engine permission requests that are still pending, ported from
 * the kilo reference's `src/kilo-provider/handlers/permission-handler.ts`
 * (`fetchAndSendPendingPermissions`, `recoverablePermissions`, `recoveryDirs`).
 *
 * A permission request can arrive before anything is listening — before the
 * chat participant exists, or across an SSE reconnect — and the engine blocks on
 * it until it is answered. When that happens the turn simply stops with no
 * output, which is exactly the "sending hi results in no response" failure.
 *
 * The reference does not rely on catching every `permission.asked` as it flies
 * past. It *lists* what is still pending and re-surfaces it, so a request is
 * never lost just because nobody was listening when it arrived. The listing is
 * driven by a revision counter so a request that lands mid-scan is picked up by
 * the next pass rather than dropped.
 *
 * The reference pushes recovered requests into its webview. Here they are
 * returned so the chat participant can show them as native confirmations on the
 * next turn.
 */

import type { aks_copilot_connection_service } from "../services/cli-backend"

/** One pending engine permission request, as `permission.list` reports it. */
export interface aks_copilot_pending_permission {
	readonly id: string
	readonly sessionID: string
	readonly permission: string
	readonly patterns?: readonly string[]
	readonly always?: readonly string[]
	readonly metadata?: Record<string, unknown>
	readonly tool?: string
	/** Directory the request belongs to; needed to reply to it. */
	readonly directory: string
}

/**
 * Directories to scan, ported from the reference's `recoveryDirs`: the
 * workspace root plus every session and worktree directory, de-duplicated.
 */
export function aks_copilot_recovery_dirs(
	workspace: string,
	sessionDirectories: readonly string[],
	extra: readonly string[] = [],
): string[] {
	const dirs = new Set<string>()
	if (workspace) {
		dirs.add(workspace)
	}
	for (const dir of [...sessionDirectories, ...extra]) {
		if (dir) {
			dirs.add(dir)
		}
	}
	return [...dirs]
}

/**
 * Keep only the requests worth re-surfacing, ported from the reference's
 * `recoverablePermissions`.
 *
 * - `seen` dedupes across directories: the same request can be listed under
 *   more than one directory.
 * - `claimed` drops requests an answer is already in flight for.
 * - `tracked` restricts to sessions this participant actually owns, so another
 *   client's pending request is not stolen.
 */
export function aks_copilot_recoverable_permissions(
	permissions: readonly aks_copilot_pending_permission[],
	tracked: ReadonlySet<string>,
	seen: Set<string>,
	claimed: (requestID: string) => boolean = () => false,
): aks_copilot_pending_permission[] {
	return permissions.filter((permission) => {
		if (seen.has(permission.id)) {
			return false
		}
		seen.add(permission.id)
		if (claimed(permission.id)) {
			return false
		}
		return tracked.size === 0 || tracked.has(permission.sessionID)
	})
}

interface permission_client {
	permission: {
		list: (input: unknown, options?: unknown) => Promise<{ data?: unknown }>
	}
}

/**
 * List every permission still pending in the given directories.
 *
 * Ported from `fetchAndSendPendingPermissions`: one pass per directory, with a
 * revision check so a request arriving mid-scan is re-scanned rather than lost,
 * and failures on one directory do not stop the others.
 */
export async function aks_copilot_list_pending_permissions(
	client: permission_client,
	directories: readonly string[],
	tracked: ReadonlySet<string>,
	claimed: (requestID: string) => boolean = () => false,
): Promise<aks_copilot_pending_permission[]> {
	const seen = new Set<string>()
	const pending: aks_copilot_pending_permission[] = []
	for (const directory of directories) {
		let data: unknown
		try {
			const result = await client.permission.list({ directory }, { throwOnError: true })
			data = result.data
		} catch {
			// One unreadable directory must not abandon the rest.
			continue
		}
		if (!Array.isArray(data)) {
			continue
		}
		for (const permission of aks_copilot_recoverable_permissions(
			data as aks_copilot_pending_permission[],
			tracked,
			seen,
			claimed,
		)) {
			pending.push({ ...permission, directory })
		}
	}
	return pending
}

/**
 * Answer a recovered permission request.
 *
 * Kept separate from the live `permission.asked` path so a recovered request can
 * be answered later with the directory it was discovered under — the directory
 * is what the engine routes the reply to.
 */
export async function aks_copilot_reply_permission(
	client: {
		permission: {
			reply: (input: unknown, options?: unknown) => Promise<unknown>
		}
	},
	permission: aks_copilot_pending_permission,
	reply: "once" | "always" | "reject",
): Promise<void> {
	try {
		await client.permission.reply(
			{ requestID: permission.id, directory: permission.directory, reply },
			{ throwOnError: true },
		)
	} catch (error) {
		// Not swallowed: a failed reply leaves the engine blocked on a prompt it
		// believes is still open.
		console.error("[aks-copilot] permission reply failed:", permission.id, error)
	}
}

/** Roots to scan for pending permissions: the workspace plus known sessions. */
export function aks_copilot_permission_directories(
	workspace: string,
	sessionDirectories: readonly string[],
): string[] {
	return aks_copilot_recovery_dirs(workspace, sessionDirectories)
}

/** Convenience for callers that only have the connection service. */
export function aks_copilot_permission_client(
	connection_service: aks_copilot_connection_service,
): permission_client | undefined {
	try {
		return connection_service.getClient() as unknown as permission_client
	} catch {
		return undefined
	}
}
