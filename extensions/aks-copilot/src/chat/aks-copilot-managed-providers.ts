/**
 * The providers this fork manages: the engine's managed ids (llmgateway,
 * displayed as "DevPass (LLM Gateway)") plus the extension-defined templates
 * (commandcode). Every other provider the engine reports is hidden.
 */

import * as vscode from "vscode"
import type { aks_copilot_connection_service } from "../services/cli-backend"
import { aks_copilot_engine_providers } from "./aks-copilot-model-provider"
import { aks_copilot_template_providers } from "./aks-copilot-template-provider"
import { MANAGED_ENGINE_PROVIDERS } from "../shared/provider-model"
import type { aks_copilot_engine_provider } from "./aks-copilot-model-catalog"

export async function aks_copilot_managed_providers(
	connection_service: aks_copilot_connection_service,
): Promise<aks_copilot_engine_provider[]> {
	const directory = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath ?? process.cwd()
	const engine = await aks_copilot_engine_providers(connection_service, directory)
	const managed = engine.filter((provider) =>
		(MANAGED_ENGINE_PROVIDERS as readonly string[]).includes(provider.id),
	)
	const templated = await aks_copilot_template_providers(
		connection_service,
		new Set(managed.map((provider) => provider.id)),
	)
	return [...managed, ...templated]
}
