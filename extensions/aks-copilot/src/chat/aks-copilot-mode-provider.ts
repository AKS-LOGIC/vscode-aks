/**
 * Exposes the aks-copilot engine's agents as native chat custom agents.
 *
 * Registering a custom-agent provider makes each engine mode selectable in the
 * workbench's agent/mode picker. Selecting one sends the mode's URI to the
 * participant, which forwards the engine agent name on the next prompt.
 */

import * as vscode from "vscode"
import type { aks_copilot_connection_service } from "../services/cli-backend"
import {
	aks_copilot_agent_file_content,
	aks_copilot_selectable_agents,
	type aks_copilot_engine_agent,
} from "./aks-copilot-mode-agent-files"
import { aks_copilot_set_known_modes } from "./aks-copilot-mode-registry"

interface aks_copilot_agents_client {
	readonly app: {
		agents(
			input: { directory: string },
			options: { throwOnError: true },
		): Promise<{ data?: readonly aks_copilot_engine_agent[] }>
	}
}

interface chat_resource {
	readonly uri: vscode.Uri
}

interface custom_agent_provider {
	readonly onDidChangeCustomAgents: vscode.Event<void>
	provideCustomAgents(context: unknown, token: vscode.CancellationToken): Promise<readonly chat_resource[] | undefined>
}

interface chat_api_with_providers {
	registerCustomAgentProvider(provider: custom_agent_provider): vscode.Disposable
}

function aks_copilot_custom_agent_api(): chat_api_with_providers | undefined {
	const chat = (vscode as unknown as { chat?: Partial<chat_api_with_providers> }).chat
	return chat && typeof chat.registerCustomAgentProvider === "function"
		? (chat as chat_api_with_providers)
		: undefined
}

/** Read the previous file and write only on change, to avoid watcher loops. */
async function aks_copilot_write_if_changed(uri: vscode.Uri, content: string): Promise<void> {
	try {
		const previous = await vscode.workspace.fs.readFile(uri)
		if (Buffer.from(previous).toString("utf8") === content) {
			return
		}
	} catch {
		// Missing file: fall through and create it.
	}
	await vscode.workspace.fs.writeFile(uri, Buffer.from(content, "utf8"))
}

export class aks_copilot_mode_provider implements vscode.Disposable {
	private readonly change_emitter = new vscode.EventEmitter<void>()
	readonly onDidChangeCustomAgents = this.change_emitter.event

	constructor(
		private readonly context: vscode.ExtensionContext,
		private readonly connection_service: aks_copilot_connection_service,
	) {}

	/** Signal the workbench to re-query this provider. */
	refresh(): void {
		this.change_emitter.fire()
	}

	async provideCustomAgents(
		_context: unknown,
		token: vscode.CancellationToken,
	): Promise<readonly chat_resource[] | undefined> {
		const directory = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath ?? process.cwd()
		let client: aks_copilot_agents_client
		try {
			client = (await this.connection_service.getClientAsync(directory)) as unknown as aks_copilot_agents_client
		} catch {
			return []
		}
		const response = await client.app
			.agents({ directory }, { throwOnError: true })
			.catch(() => ({ data: undefined }))
		const agents = aks_copilot_selectable_agents(response.data ?? [])
		aks_copilot_set_known_modes(agents.map((agent) => agent.name))
		console.log(
			"[aks-copilot New] native agent modes:",
			agents.map((agent) => agent.name).join(", ") || "(none)",
		)

		const folder = vscode.Uri.joinPath(this.context.globalStorageUri, "agents")
		const resources: chat_resource[] = []
		for (const agent of agents) {
			if (token.isCancellationRequested) {
				break
			}
			const uri = vscode.Uri.joinPath(folder, `${agent.name}.agent.md`)
			await aks_copilot_write_if_changed(uri, aks_copilot_agent_file_content(agent))
			resources.push({ uri })
		}
		return resources
	}

	dispose(): void {
		this.change_emitter.dispose()
	}
}

/**
 * Register the mode provider. Returns a disposable that also unregisters it.
 * Environments without the proposed API return a no-op disposable.
 */
export function aks_copilot_register_mode_provider(
	context: vscode.ExtensionContext,
	connection_service: aks_copilot_connection_service,
): vscode.Disposable {
	const api = aks_copilot_custom_agent_api()
	if (!api) {
		return new vscode.Disposable(() => undefined)
	}
	const provider = new aks_copilot_mode_provider(context, connection_service)
	const registration = api.registerCustomAgentProvider(provider)
	const state = connection_service.onStateChange(() => provider.refresh())
	// Materialize agent files eagerly so modes exist before the picker is first
	// opened, and so the known-mode registry is populated for early prompts.
	const cancellation = new vscode.CancellationTokenSource()
	void provider.provideCustomAgents(undefined, cancellation.token).catch((error: unknown) => {
		console.warn("[aks-copilot New] native mode discovery failed:", error)
	})
	return vscode.Disposable.from(registration, state, provider, cancellation)
}
