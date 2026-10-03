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
	aks_copilot_filter_providers,
	aks_copilot_onDidChangeEnabledProviders,
} from "./aks-copilot-provider-settings"

const VENDOR = "aks-copilot"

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
	const provider = {
		onDidChangeLanguageModelChatInformation: change.event,
		async provideLanguageModelChatInformation(): Promise<vscode.LanguageModelChatInformation[]> {
			const directory = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath ?? process.cwd()
			const all = await engine_providers(connection_service, directory)
			const enabled = aks_copilot_enabled_providers(context)
			return aks_copilot_model_catalog(aks_copilot_filter_providers(all, enabled))
		},
		async provideLanguageModelChatResponse(
			_model: unknown,
			_messages: unknown,
			_options: unknown,
			progress: { report(part: unknown): void },
		): Promise<void> {
			// The participant owns responses; this path is only reached if some
			// other consumer selects an aks-copilot model directly.
			progress.report(new vscode.LanguageModelTextPart("aks-copilot models are served by the aks-copilot chat participant."))
		},
	}
	const registration = lm.registerLanguageModelChatProvider(VENDOR, provider)
	const state = connection_service.onStateChange(() => change.fire())
	const enabled = aks_copilot_onDidChangeEnabledProviders(() => change.fire())
	return vscode.Disposable.from(registration, state, enabled, change)
}

export { engine_providers as aks_copilot_engine_providers }
