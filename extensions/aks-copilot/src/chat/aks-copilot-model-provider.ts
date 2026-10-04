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
import {
	aks_copilot_enabled_providers,
	aks_copilot_enabled_models,
	aks_copilot_filter_models,
	aks_copilot_filter_providers,
	aks_copilot_onDidChangeEnabledProviders,
} from "./aks-copilot-provider-settings"


interface engine_provider_list {
	readonly all?: aks_copilot_engine_provider[]
}

interface lm_provider_api {
	registerLanguageModelChatProvider?(vendor: string, provider: unknown): vscode.Disposable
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
	const change = new vscode.EventEmitter<void>()

	// One registration per engine provider, so each vendor gets its own name and
	// its own model list in the model picker instead of collapsing everything
	// under the extension id. `aks-copilot` is the extension, not a provider.
	const registrations = new Map<string, vscode.Disposable>()
	const provider_info = (id: string): Promise<readonly aks_copilot_engine_provider[]> => {
		const directory = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath ?? process.cwd()
		return engine_providers(connection_service, directory).then((all) => {
			const enabled = aks_copilot_enabled_providers(context)
			const enabledModels = aks_copilot_enabled_models(context)
			return [...aks_copilot_filter_providers(all, enabled)]
				.filter((p) => p.id === id)
				.map((p) => ({
					...p,
					// A model is only exposed once explicitly enabled: enabling a
					// provider never bulk-enables its models.
					models: Object.fromEntries(
						aks_copilot_filter_models(id, Object.values(p.models ?? {}), enabledModels).map((m) => [m.id, m]),
					),
				}))
		})
	}

	const register_one = (id: string, source: string) => {
		if (registrations.has(id)) return
		const provider = {
			onDidChangeLanguageModelChatInformation: change.event,
			async provideLanguageModelChatInformation(): Promise<vscode.LanguageModelChatInformation[]> {
				return aks_copilot_model_catalog(await provider_info(id))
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
	}

	const sync = async () => {
		const directory = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath ?? process.cwd()
		const all = await engine_providers(connection_service, directory)
		const enabled = aks_copilot_enabled_providers(context)
		for (const p of aks_copilot_filter_providers(all, enabled)) {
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
		// `change` is a local EventEmitter with no subscribers left once the
		// registrations are disposed; nothing references it after teardown.
	})
}

export { engine_providers as aks_copilot_engine_providers }
