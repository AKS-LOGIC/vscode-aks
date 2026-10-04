/**
 * Persisted set of enabled aks-copilot engine providers, and of the individual
 * models exposed from each.
 *
 * Defaults are empty at both levels: no provider's models are exposed until the
 * user enables the provider, and no model is exposed until the user enables it
 * individually. Enabling a provider therefore never bulk-enables its models —
 * adding or signing in to a provider leaves every one of its models off until
 * the user opts in. Pure helpers stay testable; the storage/event helpers need
 * the extension host.
 */

import * as vscode from "vscode"

const KEY = "aks-copilot.enabledProviders"
const MODELS_KEY = "aks-copilot.enabledModels"

/**
 * Settings section backing the native Settings UI entries. Enablement is stored
 * here so it is visible and editable under Settings, not only through the quick
 * pick commands. The globalState keys remain as a fallback so existing installs
 * keep their selection after the move.
 */
const SECTION = "aks-copilot.new"

function section(): vscode.WorkspaceConfiguration {
	return vscode.workspace.getConfiguration(SECTION)
}

export function aks_copilot_enabled_providers(context: vscode.ExtensionContext): readonly string[] {
	const fromSettings = section().get<string[]>("providers.enabled")
	if (Array.isArray(fromSettings) && fromSettings.length > 0) {
		return fromSettings
	}
	return context.globalState.get<string[]>(KEY) ?? []
}

/**
 * Models the user has explicitly enabled, keyed by provider id.
 *
 * Absent/undefined means "no models enabled" for that provider — never "all".
 */
export type EnabledModels = Readonly<Record<string, readonly string[]>>

export function aks_copilot_enabled_models(context: vscode.ExtensionContext): EnabledModels {
	const fromSettings = section().get<EnabledModels>("models.enabled")
	if (fromSettings && Object.keys(fromSettings).length > 0) {
		return fromSettings
	}
	return (context.globalState.get<EnabledModels>(MODELS_KEY) ?? {}) as EnabledModels
}

const onDidChange = new vscode.EventEmitter<void>()
export const aks_copilot_onDidChangeEnabledProviders = onDidChange.event

export async function aks_copilot_set_enabled_providers(
	context: vscode.ExtensionContext,
	ids: readonly string[],
): Promise<void> {
	await context.globalState.update(KEY, [...ids])
	// Mirror into settings so the native Settings UI shows the current selection.
	await section().update("providers.enabled", [...ids], vscode.ConfigurationTarget.Global)
	onDidChange.fire()
}

/** Enable or disable one model on one provider. Idempotent. */
export async function aks_copilot_set_model_enabled(
	context: vscode.ExtensionContext,
	providerID: string,
	modelID: string,
	enabled: boolean,
): Promise<void> {
	const current = { ...((context.globalState.get<EnabledModels>(MODELS_KEY) ?? {}) as EnabledModels) }
	const ids = new Set(current[providerID] ?? [])
	if (enabled) {
		ids.add(modelID)
	} else {
		ids.delete(modelID)
	}
	current[providerID] = [...ids]
	await context.globalState.update(MODELS_KEY, current)
	await section().update("models.enabled", current, vscode.ConfigurationTarget.Global)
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

/**
 * Keep only the models explicitly enabled for their provider.
 *
 * A model whose provider is missing from `enabledModels` is dropped: the
 * default is "off", so enabling a provider does not enable its models.
 */
export function aks_copilot_filter_models<T extends { readonly id: string }>(
	providerID: string,
	models: readonly T[],
	enabledModels: EnabledModels,
): T[] {
	const allowed = new Set(enabledModels[providerID] ?? [])
	return models.filter((model) => allowed.has(model.id))
}
