/**
 * Native UI for enabling/disabling individual models.
 *
 * Models default to disabled (see chat/aks-copilot-provider-settings.ts), so
 * there must be a way to turn them on. This is a workbench quick pick rather
 * than a webview: it is the smallest VS Code-native surface that can express
 * "choose models of provider X", and it keeps the model-enablement UI out of
 * the webview settings panel.
 *
 * Run from the command palette: "aks-copilot: Choose Models".
 */

import * as vscode from "vscode"
import type { aks_copilot_connection_service } from "../services/cli-backend/connection-service"
import {
	aks_copilot_enabled_models,
	aks_copilot_enabled_providers,
	aks_copilot_filter_providers,
	aks_copilot_set_model_enabled,
} from "./aks-copilot-provider-settings"
import { aks_copilot_engine_providers } from "./aks-copilot-model-provider"
import { PROVIDER_TEMPLATES } from "../shared/provider-templates"

const COMMAND = "aks-copilot.new.chooseModels"

/**
 * Pick a provider, then toggle its models. Re-run to change the selection.
 *
 * Uses a multi-select quick pick so the whole model list is visible at once and
 * each entry carries its current state — the model list is small enough that a
 * two-step pick is faster than a settings page.
 */
export function registerAksCopilotModelPicker(
	context: vscode.ExtensionContext,
	connection_service: aks_copilot_connection_service,
): vscode.Disposable {
	const command = vscode.commands.registerCommand(COMMAND, async () => {
		const directory = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath ?? process.cwd()
		const engine = await aks_copilot_engine_providers(connection_service, directory)
		// Template providers (devpass, commandcode) are not engine providers, so
		// they have to be merged in or their models can never be chosen.
		const known = new Set(engine.map((p) => p.id))
		const templated = Object.values(PROVIDER_TEMPLATES)
			.filter((template) => !known.has(template.id))
			.map((template) => ({
				id: template.id,
				name: template.name,
				models: Object.fromEntries(Object.keys(template.models).map((id) => [id, { name: id }])),
			}))
		const all = [...engine, ...templated]
		const enabledProviders = aks_copilot_enabled_providers(context)
		const providers = aks_copilot_filter_providers(all, enabledProviders)

		if (providers.length === 0) {
			await vscode.window.showInformationMessage(vscode.l10n.t("No aks-copilot providers are enabled."))
			return
		}

		const providerPick = await vscode.window.showQuickPick(
			providers.map((p) => ({ label: p.name || p.id, description: p.id, providerID: p.id })),
			{ placeHolder: vscode.l10n.t("Choose a provider") },
		)
		if (!providerPick) return

		const enabledModels = aks_copilot_enabled_models(context)
		const current = new Set(enabledModels[providerPick.providerID] ?? [])
		const models = Object.values(providers.find((p) => p.id === providerPick.providerID)?.models ?? {})

		if (models.length === 0) {
			await vscode.window.showInformationMessage(vscode.l10n.t("This provider exposes no models."))
			return
		}

		const picks = await vscode.window.showQuickPick(
			models.map((m) => ({ label: m.name || m.id, description: m.id, picked: current.has(m.id), modelID: m.id })),
			{
				canPickMany: true,
				placeHolder: vscode.l10n.t("Models are off by default — pick the ones to enable"),
			},
		)
		if (!picks) return

		const chosen = new Set(picks.map((p) => p.modelID))
		for (const m of models) {
			const want = chosen.has(m.id)
			if (current.has(m.id) !== want) {
				await aks_copilot_set_model_enabled(context, providerPick.providerID, m.id, want)
			}
		}
	})

	return new vscode.Disposable(() => command.dispose())
}


const DEFAULT_COMMAND = "aks-copilot.new.chooseDefaultModel"

/**
 * Choose the default model per provider, written to
 * aks-copilot.new.models.default. The engine suggests a default; this overrides
 * it, and the model picker resolves through computeDefaultSelection.
 */
export function registerAksCopilotDefaultModelPicker(
	context: vscode.ExtensionContext,
	connection_service: aks_copilot_connection_service,
): vscode.Disposable {
	const command = vscode.commands.registerCommand(DEFAULT_COMMAND, async () => {
		const directory = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath ?? process.cwd()
		const engine = await aks_copilot_engine_providers(connection_service, directory)
		const known = new Set(engine.map((p) => p.id))
		const templated = Object.values(PROVIDER_TEMPLATES)
			.filter((template) => !known.has(template.id))
			.map((template) => ({ id: template.id, name: template.name, models: {} as Record<string, { name: string }> }))
		const providers = aks_copilot_filter_providers(
			[...engine, ...templated],
			aks_copilot_enabled_providers(context),
		)
		if (!providers.length) {
			void vscode.window.showInformationMessage(vscode.l10n.t("No aks-copilot providers are enabled."))
			return
		}
		const provider = await vscode.window.showQuickPick(
			providers.map((p) => ({ label: p.name || p.id, providerID: p.id })),
			{ title: vscode.l10n.t("Choose the provider for the default model") },
		)
		if (!provider) return

		const models = Object.values(providers.find((p) => p.id === provider.providerID)?.models ?? {})
		const model = await vscode.window.showQuickPick(
			models.map((m) => ({ label: m.name || m.id, modelID: m.id })),
			{ title: vscode.l10n.t("Default model for {0}", provider.providerID) },
		)
		if (!model) return

		const config = vscode.workspace.getConfiguration("aks-copilot.new")
		const current = { ...config.get<Record<string, string>>("models.default", {}) }
		current[provider.providerID] = model.modelID
		await config.update("models.default", current, vscode.ConfigurationTarget.Global)
		void vscode.window.showInformationMessage(
			vscode.l10n.t("aks-copilot: default model for {0} is now {1}.", provider.providerID, model.modelID),
		)
	})
	return new vscode.Disposable(() => command.dispose())
}

export { DEFAULT_COMMAND as AKS_CHOOSE_DEFAULT_MODEL_COMMAND }

export { COMMAND as AKS_CHOOSE_MODELS_COMMAND }
