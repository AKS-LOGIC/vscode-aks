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
import { PROVIDER_PRIORITY } from "../shared/provider-model"

const KEY = "aks-copilot.enabledProviders"
const MODELS_KEY = "aks-copilot.enabledModels"
const AUTHENTICATED_KEY = "aks-copilot.authenticatedProviders"
const SECRET_PREFIX = "aks-copilot.providerKey."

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

/**
 * Provider ids an earlier build saved, mapped to the id they became.
 *
 * `devpass` was renamed to the engine's own `llmgateway`, and `aks-copilot` was
 * the single vendor every provider was registered under before each got its own.
 * Settings and globalState outlive the build that wrote them, so a rename leaves
 * an enabled set that matches nothing — which is how the picker ends up with no
 * models at all. Map on read so an existing install keeps its selection.
 */
const LEGACY_PROVIDER_ID: Readonly<Record<string, string>> = {
	devpass: "llmgateway",
	"aks-copilot": "llmgateway",
}

function normalize_provider_ids(ids: readonly string[]): string[] {
	const out: string[] = []
	const seen = new Set<string>()
	for (const id of ids) {
		const resolved = LEGACY_PROVIDER_ID[id] ?? id
		if (!seen.has(resolved)) {
			seen.add(resolved)
			out.push(resolved)
		}
	}
	return out
}

/** Models keyed by provider id; the keys migrate the same way the ids do. */
function normalize_models_by_provider(models: Readonly<Record<string, readonly string[]>>): Record<string, readonly string[]> {
	const out: Record<string, readonly string[]> = {}
	for (const [providerID, modelIDs] of Object.entries(models)) {
		const resolved = LEGACY_PROVIDER_ID[providerID] ?? providerID
		// Two legacy keys can map to one provider; keep the wider model set.
		const merged = new Set([...(out[resolved] ?? []), ...modelIDs])
		out[resolved] = [...merged]
	}
	return out
}

export function aks_copilot_enabled_providers(context: vscode.ExtensionContext): readonly string[] {
	const fromSettings = section().get<string[]>("providers.enabled")
	// Distinguish "the user chose nothing yet" from "the user turned everything
	// off". An empty array is an explicit choice and is honoured; an absent one
	// means first run, where shipping two providers and showing none of them is
	// just a dead end - the picker comes up empty with nothing to enable.
	if (Array.isArray(fromSettings)) {
		return normalize_provider_ids(fromSettings)
	}
	const fromState = context.globalState.get<string[]>(KEY)
	if (Array.isArray(fromState)) {
		return normalize_provider_ids(fromState)
	}
	// First run: surface every provider this fork ships so the picker is usable
	// before the user has expressed a preference.
	return [...PROVIDER_PRIORITY]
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
		return normalize_models_by_provider(fromSettings)
	}
	return normalize_models_by_provider((context.globalState.get<EnabledModels>(MODELS_KEY) ?? {}) as EnabledModels)
}

const onDidChange = new vscode.EventEmitter<void>()
export const aks_copilot_onDidChangeEnabledProviders = onDidChange.event

/**
 * Provider ids the extension itself authenticated.
 *
 * A custom provider (devpass, commandcode) is defined by the extension, not the
 * engine - it is just a base URL and a key - so the engine never reports it as
 * connected and cannot be the source of truth for it. The extension records the
 * sign-in itself, at the moment it holds the key, and the model provider treats
 * that exactly like the engine's connected set.
 */
export function aks_copilot_authenticated_providers(context: vscode.ExtensionContext): readonly string[] {
	return normalize_provider_ids(context.globalState.get<string[]>(AUTHENTICATED_KEY) ?? [])
}

/** Record a successful sign-in; stores the key when one was supplied. */
export async function aks_copilot_set_provider_authenticated(
	context: vscode.ExtensionContext,
	id: string,
	key?: string,
): Promise<void> {
	if (key) {
		await context.secrets.store(SECRET_PREFIX + id, key)
	}
	const current = new Set(context.globalState.get<string[]>(AUTHENTICATED_KEY) ?? [])
	current.add(id)
	await context.globalState.update(AUTHENTICATED_KEY, [...current])
}

/** Forget a sign-out: drops both the marker and any stored key. */
export async function aks_copilot_clear_provider_authenticated(
	context: vscode.ExtensionContext,
	id: string,
): Promise<void> {
	await context.secrets.delete(SECRET_PREFIX + id)
	const current = (context.globalState.get<string[]>(AUTHENTICATED_KEY) ?? []).filter((entry) => entry !== id)
	await context.globalState.update(AUTHENTICATED_KEY, current)
}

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
