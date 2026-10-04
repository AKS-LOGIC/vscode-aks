/**
 * Exposes the aks-copilot engine's models as native language models.
 *
 * The workbench model picker is populated from `vscode.lm` providers, so the
 * engine's provider catalog is registered here. Only providers the user enabled
 * contribute models — every provider and model is disabled by default. The
 * participant never calls `sendRequest` on these models; it forwards the
 * selected `<providerID>/<modelID>` to the engine, so the response is inert.
 */

import * as vscode from "vscode"
import type { aks_copilot_connection_service } from "../services/cli-backend"
import { aks_copilot_model_catalog, type aks_copilot_engine_provider } from "./aks-copilot-model-catalog"
import { aks_copilot_template_provider } from "./aks-copilot-template-provider"
import { PROVIDER_TEMPLATES } from "../shared/provider-templates"
import {
	aks_copilot_enabled_providers,
	aks_copilot_enabled_models,
	aks_copilot_authenticated_providers,
	aks_copilot_filter_providers,
	aks_copilot_onDidChangeEnabledProviders,
} from "./aks-copilot-provider-settings"


interface engine_provider_list {
	readonly all?: aks_copilot_engine_provider[]
	readonly connected?: string[]
}


/**
 * Provider ids the engine considers authenticated.
 *
 * A provider that is merely present must not reach the model list: an
 * unauthenticated provider would render models the user cannot use. Registering
 * is gated on this set, so a provider appears only after sign-in.
 */
async function engine_connected(
	connection_service: aks_copilot_connection_service,
	directory: string,
): Promise<ReadonlySet<string>> {
	try {
		const client = await connection_service.getClientAsync(directory)
		const response = await (client as never as {
			provider: { list: (input: unknown, options: unknown) => Promise<{ data?: engine_provider_list }> }
		}).provider
			.list({ directory }, { throwOnError: true })
			.catch(() => ({ data: undefined }))
		return new Set(response.data?.connected ?? [])
	} catch {
		return new Set()
	}
}

/**
 * Provider ids the engine config defines.
 *
 * The extension writes one at sign-in (register_template_provider), so a config
 * entry for a custom provider is evidence of a prior sign-in even when this
 * session's own authentication record is empty.
 */
async function configured_providers(
	connection_service: aks_copilot_connection_service,
	directory: string,
): Promise<ReadonlySet<string>> {
	try {
		const client = await connection_service.getClientAsync(directory)
		const cfg = await (client as unknown as {
			global: { config: { get: (o: unknown) => Promise<{ data?: { provider?: Record<string, unknown> } }> } }
		}).global.config.get({})
		return new Set(Object.keys(cfg.data?.provider ?? {}))
	} catch {
		return new Set()
	}
}

interface lm_provider_api {
	registerLanguageModelChatProvider?(vendor: string, provider: unknown): vscode.Disposable
}

function normalized_url(url: string | undefined): string | undefined {
	return url ? url.replace(/\/+$/, "") : undefined
}

/**
 * The base URL each engine provider serves, taken from its first model.
 *
 * A custom provider (devpass) and an engine provider (llmgateway) can be the
 * same gateway under two names: both point at api.llmgateway.io and are called
 * DevPass. Matching them by base URL lets a credential for one authenticate the
 * other, so the gateway appears whichever name the user signed in under.
 */
function engine_provider_base_urls(
	providers: readonly aks_copilot_engine_provider[],
): Map<string, string> {
	const urls = new Map<string, string>()
	for (const provider of providers) {
		for (const model of Object.values(provider.models ?? {})) {
			const url = normalized_url(model.api?.url)
			if (url) {
				urls.set(provider.id, url)
				break
			}
		}
	}
	return urls
}

async function engine_providers(
	connection_service: aks_copilot_connection_service,
	directory: string,
): Promise<readonly aks_copilot_engine_provider[]> {
	try {
		const client = await connection_service.getClientAsync(directory)
		const response = await (client as never as {
			provider: { list: (input: unknown, options: unknown) => Promise<{ data?: engine_provider_list }> }
		}).provider
			.list({ directory }, { throwOnError: true })
			.catch(() => ({ data: undefined }))
		return response.data?.all ?? []
	} catch {
		return []
	}
}

export function aks_copilot_register_model_provider(
	context: vscode.ExtensionContext,
	connection_service: aks_copilot_connection_service,
): vscode.Disposable {
	const lm = (vscode as unknown as { lm?: lm_provider_api }).lm
	if (!lm?.registerLanguageModelChatProvider) {
		return new vscode.Disposable(() => undefined)
	}
	const log = vscode.window.createOutputChannel("aks_copilot Models", { log: true })
	const change = new vscode.EventEmitter<void>()

	// One registration per engine provider, so each vendor gets its own name and
	// its own model list in the model picker instead of collapsing everything
	// under the extension id. `aks-copilot` is the extension, not a provider.
	const registrations = new Map<string, vscode.Disposable>()
	/**
	 * A custom provider (devpass, commandcode) fronts many models and the engine
	 * does not report it at all, so its model list comes from the shared template
	 * fetcher used by the pickers as well.
	 */
	const provider_info = (id: string): Promise<readonly aks_copilot_engine_provider[]> => {
		const directory = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath ?? process.cwd()
		const template = PROVIDER_TEMPLATES[id as keyof typeof PROVIDER_TEMPLATES]
		if (template) {
			return aks_copilot_template_provider(connection_service, template).then((provider) => [provider])
		}
		return engine_providers(connection_service, directory).then((all) => {
			const enabled = aks_copilot_enabled_providers(context)
			const enabledModels = aks_copilot_enabled_models(context)
			void enabledModels
			// Keep every model on the provider: filtering them to zero makes the
			// provider invisible to VS Code entirely. Whether a model reaches the
			// picker is expressed by isUserSelectable in the catalog instead.
			return [...aks_copilot_filter_providers(all, enabled)].filter((p) => p.id === id)
		})
	}

	const register_one = (id: string, source: string) => {
		if (registrations.has(id)) return
		const provider = {
			onDidChangeLanguageModelChatInformation: change.event,
			async provideLanguageModelChatInformation(): Promise<vscode.LanguageModelChatInformation[]> {
				const providers = await provider_info(id)
				const info = aks_copilot_model_catalog(providers, aks_copilot_enabled_models(context))
				log.appendLine(`[models] provide "${id}": providers=${providers.length} models=${info.length}`)
				return info
			},
			async provideLanguageModelChatResponse(
				_model: unknown,
				_messages: unknown,
				_options: unknown,
				progress: { report(part: unknown): void },
			): Promise<void> {
				// The participant owns responses; this path is only reached if some
				// other consumer selects one of these models directly.
				progress.report(
					new vscode.LanguageModelTextPart(`${source} models are served by the aks-copilot chat participant.`),
				)
			},
		}
		registrations.set(id, lm.registerLanguageModelChatProvider!(id, provider))
		// The workbench only resolves a vendor's models when the provider's
		// onDidChange fires or the picker asks. Registering alone does not, and we
		// register *after* the state change that fired `change`, so without this
		// the vendor stays unresolved and the picker shows "No models available".
		change.fire()
	}

	// The set of vendors we are allowed to register. The workbench THROWS on an
	// undeclared vendor, which aborts the whole registration loop — so one
	// provider the engine reports but the manifest does not declare would stop
	// every other provider registering too. Derive the set from our own manifest
	// rather than hardcoding names the engine may not match.
	const declared_vendors = new Set<string>(
		(
			(vscode.extensions.getExtension("aks.aks-copilot")?.packageJSON?.contributes
				?.languageModelChatProviders ?? []) as Array<{ vendor?: string }>
		)
			.map((entry) => entry.vendor)
			.filter((vendor): vendor is string => typeof vendor === "string"),
	)

	const sync = async () => {
		const directory = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath ?? process.cwd()
		const engine = await engine_providers(connection_service, directory)
		// Template providers (devpass, commandcode) are not engine providers, so
		// they must be merged in or they could never register.
		const known_ids = new Set(engine.map((p) => p.id))
		const templated = Object.values(PROVIDER_TEMPLATES)
			.filter((template) => !known_ids.has(template.id))
			.map((template) => ({
				id: template.id,
				name: template.name,
				models: Object.fromEntries(Object.keys(template.models).map((id) => [id, { name: id }])),
			}))
		const all = [...engine, ...templated]
		const enabled = aks_copilot_enabled_providers(context)
		const engineConnected = await engine_connected(connection_service, directory)
		const configured = await configured_providers(connection_service, directory)
		// Custom providers (devpass, commandcode) are the extension's own: the
		// engine neither lists nor connects them, so their sign-in is recorded by
		// the extension - and a config entry written at an earlier sign-in counts
		// too. This is what makes them first-class instead of engine-dependent.
		const authed = new Set<string>([
			...engineConnected,
			...configured,
			...aks_copilot_authenticated_providers(context),
		])
		// A credential for a custom provider authenticates the engine provider
		// serving the same base URL (devpass <-> llmgateway): one gateway, two
		// names, so the user's key applies whichever name they signed in under.
		const template_urls: Map<string, string | undefined> = new Map(
			Object.values(PROVIDER_TEMPLATES).map((template) => [template.id, normalized_url(template.baseURL)]),
		)
		for (const [id, url] of engine_provider_base_urls(engine)) {
			if ([...authed].some((entry) => template_urls.get(entry) === url)) {
				authed.add(id)
			}
		}
		log.appendLine(
			`[models] engine=${engine.length} templated=${templated.length} ` +
				`enabled=${JSON.stringify(enabled)} connected=${JSON.stringify([...engineConnected])} ` +
				`authenticated=${JSON.stringify([...authed])} declared=${JSON.stringify([...declared_vendors])}`,
		)
		for (const p of aks_copilot_filter_providers(all, enabled)) {
			// Not authenticated: do not expose it. An unauthenticated provider
			// would list models the user cannot actually call.
			if (!authed.has(p.id)) {
				log.appendLine(`[models] skip "${p.id}": not authenticated`)
				continue
			}
			if (!declared_vendors.has(p.id)) {
				log.appendLine(`[models] skip "${p.id}": not declared in contributes.languageModelChatProviders`)
				console.warn(
					`[aks-copilot] not registering model vendor "${p.id}": not declared in contributes.languageModelChatProviders`,
				)
				continue
			}
			log.appendLine(`[models] registering vendor "${p.id}" (${p.name || p.id})`)
			register_one(p.id, p.name || p.id)
		}
	}

	void sync()

	const state = connection_service.onStateChange(() => {
		change.fire()
		void sync()
	})
	const enabled = aks_copilot_onDidChangeEnabledProviders(() => {
		change.fire()
		void sync()
	})
	// Event subscriptions come in two shapes: `connection_service.onStateChange`
	// returns a bare unsubscribe function, while the vscode EventEmitter `.event`
	// returns a Disposable. Handle both.
	const unsubscribe = (s: unknown) => {
		if (typeof s === "function") {
			;(s as () => void)()
		} else if (s && typeof (s as { dispose?: unknown }).dispose === "function") {
			;(s as { dispose(): void }).dispose()
		}
	}
	return new vscode.Disposable(() => {
		for (const d of registrations.values()) d.dispose()
		registrations.clear()
		unsubscribe(state)
		unsubscribe(enabled)
		log.dispose()
		// `change` is a local EventEmitter with no subscribers left once the
		// registrations are disposed; nothing references it after teardown.
	})
}

export { engine_providers as aks_copilot_engine_providers }
