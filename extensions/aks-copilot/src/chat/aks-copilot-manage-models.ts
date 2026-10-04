/**
 * Model & provider management hub for aks-copilot.
 *
 * The entry point (the model picker's gear, via the vendor's managementCommand)
 * offers three actions: enabling/disabling providers, signing in to a provider
 * with an API key or OAuth, and opening the workbench's native model list.
 */

import * as vscode from "vscode"
import type { aks_copilot_connection_service } from "../services/cli-backend"
import { aks_copilot_login_provider } from "./aks-copilot-provider-login"
import { aks_copilot_template_providers } from "./aks-copilot-template-provider"
import {
	aks_copilot_enabled_providers,
	aks_copilot_set_enabled_providers,
} from "./aks-copilot-provider-settings"

interface engine_model {
	readonly id: string
}

interface engine_provider {
	readonly id: string
	readonly name?: string
	readonly models?: Record<string, engine_model>
}

interface provider_choice extends vscode.QuickPickItem {
	readonly id: string
}

type hub_action = "providers" | "login" | "credentials" | "models" | "list"

function workspace_directory(): string {
	return vscode.workspace.workspaceFolders?.[0]?.uri.fsPath ?? process.cwd()
}

async function engine_provider_list(
	connection_service: aks_copilot_connection_service,
	directory: string,
): Promise<readonly engine_provider[]> {
	try {
		const client = await connection_service.getClientAsync(directory)
		const response = await (client as never as {
			provider: { list: (input: unknown, options: unknown) => Promise<{ data?: { all?: engine_provider[] } }> }
		}).provider
			.list({ directory }, { throwOnError: true })
			.catch(() => ({ data: undefined }))
		return response.data?.all ?? []
	} catch {
		return []
	}
}

/** Multi-select of engine providers; persists the enabled set. */
async function configure_providers(
	context: vscode.ExtensionContext,
	connection_service: aks_copilot_connection_service,
): Promise<void> {
	const engine = await engine_provider_list(connection_service, workspace_directory())
	// Templates the engine does not implement (devpass, commandcode) are still
	// selectable here: signing in registers them with the engine, and enabling
	// them is what exposes their models.
	const known = new Set(engine.map((provider) => provider.id))
	// Custom providers the engine does not implement (devpass, commandcode) are
	// first-class here too: their models come from their own base URL, exactly as
	// the native model provider reports them.
	const templated = await aks_copilot_template_providers(connection_service, known)
	const providers = [...engine, ...templated]
	const enabled = new Set(aks_copilot_enabled_providers(context))
	const choices = await vscode.window.showQuickPick(
		providers.map((provider) => ({
			id: provider.id,
			label: provider.name ?? provider.id,
			description: provider.id,
			detail: `${Object.keys(provider.models ?? {}).length} models`,
			picked: enabled.has(provider.id),
		})) satisfies provider_choice[],
		{
			canPickMany: true,
			title: "aks-copilot providers",
			placeHolder: "Enable providers to expose their models (all disabled by default)",
			matchOnDescription: true,
			matchOnDetail: true,
		},
	)
	if (choices === undefined) {
		return
	}
	await aks_copilot_set_enabled_providers(context, choices.map((choice) => choice.id))
	void vscode.window.showInformationMessage(`aks-copilot: ${choices.length} provider(s) enabled`)
}

export async function aks_copilot_manage_models(
	context: vscode.ExtensionContext,
	connection_service: aks_copilot_connection_service,
): Promise<void> {
	const picked = await vscode.window.showQuickPick<vscode.QuickPickItem & { action: hub_action }>(
		[
			{
				action: "providers",
				label: "$(server) Configure Providers",
				detail: "Enable or disable engine providers (all disabled by default)",
			},
			{
				action: "login",
				label: "$(sign-in) Sign in to a Provider",
				detail: "Enter an API key or complete OAuth for a provider",
			},
			{
				action: "credentials",
				label: "$(key) Manage Provider Credentials",
				detail: "Replace an API key or sign out of a provider",
			},
			{
				action: "models",
				label: "$(checklist) Choose Models",
				detail: "Pick which models of an enabled provider are exposed (all off by default)",
			},
			{
				action: "list",
				label: "$(list-unordered) Open Language Models",
				detail: "Show the native model list with per-model visibility toggles",
			},
		],
		{ title: "aks-copilot: Manage Models & Providers", placeHolder: "Choose an action" },
	)
	if (!picked) {
		return
	}
	switch (picked.action) {
		case "providers":
			await configure_providers(context, connection_service)
			return
		case "login":
			await aks_copilot_login_provider(context, connection_service)
			return
		case "credentials":
			await vscode.commands.executeCommand("aks-copilot.new.manageCredentials")
			return
		case "models":
			await vscode.commands.executeCommand("aks-copilot.new.chooseModels")
			return
		case "list":
			await vscode.commands.executeCommand("workbench.action.chat.manage")
			return
	}
}
