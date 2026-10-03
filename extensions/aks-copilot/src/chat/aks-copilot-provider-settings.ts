/**
 * Persisted set of enabled aks-copilot engine providers.
 *
 * Default is empty: no provider's models are exposed until the user enables it,
 * so the native model picker starts clean. Pure helpers stay testable; the
 * storage/event helpers need the extension host.
 */

import * as vscode from "vscode"

const KEY = "aks-copilot.enabledProviders"

export function aks_copilot_enabled_providers(context: vscode.ExtensionContext): readonly string[] {
	return context.globalState.get<string[]>(KEY) ?? []
}

const onDidChange = new vscode.EventEmitter<void>()
export const aks_copilot_onDidChangeEnabledProviders = onDidChange.event

export async function aks_copilot_set_enabled_providers(
	context: vscode.ExtensionContext,
	ids: readonly string[],
): Promise<void> {
	await context.globalState.update(KEY, [...ids])
	onDidChange.fire()
}

/** Filter engine providers down to the enabled set. */
export function aks_copilot_filter_providers<T extends { readonly id: string }>(
	providers: readonly T[],
	enabled: readonly string[],
): T[] {
	const set = new Set(enabled)
	return providers.filter((provider) => set.has(provider.id))
}
