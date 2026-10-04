/**
 * Maps aks-copilot engine permission requests onto the native chat
 * confirmation flow. The webview was the only approval UI before; this lets the
 * workbench ask the user inline and reply to the engine.
 */

export interface aks_copilot_permission_event {
	readonly type?: string
	readonly properties?: {
		readonly id?: string
		readonly sessionID?: string
		readonly permission?: string
		readonly patterns?: readonly string[]
	}
}

export interface aks_copilot_confirmation {
	readonly requestID: string
	readonly directory: string
}

/** Build the confirmation payload for a `permission.asked` event. */
export function aks_copilot_permission_confirmation(
	event: aks_copilot_permission_event,
	directory: string,
): aks_copilot_confirmation | undefined {
	const id = event.properties?.id
	if (event.type !== "permission.asked" || !id) {
		return undefined
	}
	return { requestID: id, directory }
}

/** Human-readable message for the inline confirmation. */
export function aks_copilot_permission_message(event: aks_copilot_permission_event): string {
	const permission = event.properties?.permission ?? "an action"
	const patterns = event.properties?.patterns ?? []
	const detail = patterns.length ? `\n\n- \`${patterns.join("`\n- `")}\`` : ""
	return `aks-copilot is requesting permission to run **${permission}**.${detail}`
}

export interface aks_copilot_permission_reply {
	readonly accepted?: readonly aks_copilot_confirmation[]
	readonly rejected?: readonly aks_copilot_confirmation[]
}

/**
 * Reply to engine permissions carried by the native confirmation data of the
 * current request. Returns true when a reply was sent, so the caller can skip
 * starting a new prompt for a confirmation-only request.
 */
export async function aks_copilot_reply_to_confirmations(
	client: { permission: { reply: (input: unknown, options?: unknown) => Promise<unknown> } },
	replies: aks_copilot_permission_reply,
): Promise<boolean> {
	const accepted = replies.accepted ?? []
	const rejected = replies.rejected ?? []
	if (!accepted.length && !rejected.length) {
		return false
	}
	for (const item of accepted) {
		await client
			.permission.reply({ requestID: item.requestID, directory: item.directory, reply: "once" })
			.catch((error: unknown) => {
				// Not swallowing this: a reply that silently fails leaves the engine
				// blocked on a prompt it believes is still open, and the turn hangs
				// with no further output.
				console.error("[aks-copilot] permission reply failed:", item.requestID, error)
			})
	}
	for (const item of rejected) {
		await client
			.permission.reply({ requestID: item.requestID, directory: item.directory, reply: "reject" })
			.catch((error: unknown) => {
				console.error("[aks-copilot] permission reject failed:", item.requestID, error)
			})
	}
	return true
}
