/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * Ports the marketplace/settings management surface onto the workbench's native
 * chat-customization UI via the `chatSessionCustomizationProvider` proposed API.
 *
 * The aks-copilot engine owns the authoritative lists of agents, skills and
 * instructions. Rather than teach the workbench to read the engine's layouts,
 * this provider turns what the engine reports into `ChatSessionCustomizationItem`s
 * so the native management editor can discover, group and create them.
 *
 * The webview marketplace panel is unaffected: it keeps install/remove and the
 * remote catalog, which have no workbench equivalent. What moves native is the
 * enumeration and the creation locations.
 */

import * as vscode from "vscode"
import type { aks_copilot_connection_service } from "../services/cli-backend"
import {
	aks_copilot_selectable_agents,
	type aks_copilot_engine_agent,
} from "./aks-copilot-mode-agent-files"
import { aks_copilot_materialize_agents } from "./aks-copilot-agent-materialize"
import { AKS_CHAT_SESSION_TYPE } from "./aks-copilot-sessions"

// #region Engine response shapes

interface aks_copilot_engine_skill {
	readonly name: string
	readonly description?: string
	readonly location: string
	readonly content: string
	readonly trusted?: boolean
}

interface aks_copilot_engine_rule_file {
	readonly name: string
	readonly path: string
	readonly exists: boolean
	readonly editable: boolean
	readonly content: string
}

interface aks_copilot_customizations_client {
	readonly app: {
		agents(
			input: { directory: string },
			options: { throwOnError: true },
		): Promise<{ data?: readonly aks_copilot_engine_agent[] }>
		skills(
			input: { directory: string },
			options: { throwOnError: true },
		): Promise<{ data?: readonly aks_copilot_engine_skill[] }>
	}
	readonly config: {
		rules(
			input: { directory: string; scope: "project" },
			options: { throwOnError: true },
		): Promise<{ data?: { files?: readonly aks_copilot_engine_rule_file[] } }>
	}
}

// #endregion

// #region Proposed API shapes
//
// These types ship with the `chatSessionCustomizationProvider` proposal, which
// the extension declares, but are absent from the published @types/vscode, so
// they are declared structurally and reached through one narrow cast.

type customization_source = "local" | "user" | "extension" | "plugin" | "builtin"

interface customization_type {
	readonly id: string
}

interface customization_item {
	readonly uri: vscode.Uri
	readonly type: customization_type
	readonly name: string
	readonly description?: string
	readonly source: customization_source
	readonly groupKey?: string
	readonly badge?: string
	readonly badgeTooltip?: string
	readonly userInvocable?: boolean
}

interface customization_source_folder {
	readonly uri: vscode.Uri
	readonly label: string
	readonly source: customization_source
	readonly destinationGroupId?: string
}

interface customization_provider {
	readonly onDidChange?: vscode.Event<void>
	provideChatSessionCustomizations(
		sessionResource: vscode.Uri,
		token: vscode.CancellationToken,
	): vscode.ProviderResult<customization_item[]>
	provideSourceFolders?(
		sessionResource: vscode.Uri,
		type: customization_type,
		token: vscode.CancellationToken,
	): vscode.ProviderResult<customization_source_folder[]>
}

interface customization_api {
	readonly ChatSessionCustomizationType: {
		readonly Agent: customization_type
		readonly Skill: customization_type
		readonly Instructions: customization_type
	}
	readonly chat: {
		registerChatSessionCustomizationProvider(
			chatSessionType: string,
			metadata: { readonly label: string; readonly iconId?: string; readonly supportedTypes?: readonly customization_type[] },
			provider: customization_provider,
		): vscode.Disposable
	}
}

function aks_copilot_customization_api(): customization_api | undefined {
	const api = vscode as unknown as Partial<customization_api>
	// registerChatSessionCustomizationProvider is on the `chat` namespace, not
	// the module root; checking the root always reported it as unavailable.
	return api.ChatSessionCustomizationType && typeof api.chat?.registerChatSessionCustomizationProvider === "function"
		? (api as customization_api)
		: undefined
}

// #endregion

/** Skills inside the workspace are project-local; everything else is user-level. */
function aks_copilot_skill_source(location: string): customization_source {
	return vscode.workspace.getWorkspaceFolder(vscode.Uri.file(location)) ? "local" : "user"
}

export class aks_copilot_customization_provider implements vscode.Disposable {
	private readonly change_emitter = new vscode.EventEmitter<void>()
	readonly onDidChange = this.change_emitter.event

	constructor(
		private readonly context: vscode.ExtensionContext,
		private readonly connection_service: aks_copilot_connection_service,
		private readonly log?: vscode.OutputChannel,
	) {}

	/** Signal the management UI to re-query this provider. */
	refresh(): void {
		this.change_emitter.fire()
	}

	async provideChatSessionCustomizations(
		_sessionResource: vscode.Uri,
		token: vscode.CancellationToken,
	): Promise<customization_item[]> {
		const api = aks_copilot_customization_api()
		if (!api) {
			return []
		}
		const directory = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath ?? process.cwd()
		let client: aks_copilot_customizations_client
		try {
			client = (await this.connection_service.getClientAsync(directory)) as unknown as aks_copilot_customizations_client
		} catch {
			return []
		}

		const [agents, skills, instructions] = await Promise.all([
			this.agent_items(api, client, directory, token),
			this.skill_items(api, client, directory, token),
			this.instruction_items(api, client, directory),
		].map((p) => p.catch((error: unknown) => {
			// One failing source must not hide the others; log and continue.
			this.log?.appendLine(`[customizations] a source failed for ${directory}: ${String(error)}`)
			return [] as customization_item[]
		})))
		this.log?.appendLine(
			`[customizations] agents=${agents.length} skills=${skills.length} instructions=${instructions.length} for ${directory}`,
		)
		return [...agents, ...skills, ...instructions]
	}

	async provideSourceFolders(
		_sessionResource: vscode.Uri,
		type: customization_type,
		_token: vscode.CancellationToken,
	): Promise<customization_source_folder[]> {
		const api = aks_copilot_customization_api()
		if (!api) {
			return []
		}
		const folders: customization_source_folder[] = []
		if (type === api.ChatSessionCustomizationType.Agent) {
			folders.push({
				uri: vscode.Uri.joinPath(this.context.globalStorageUri, "agents"),
				label: "aks-copilot agents",
				source: "user",
			})
		}
		for (const folder of vscode.workspace.workspaceFolders ?? []) {
			if (type === api.ChatSessionCustomizationType.Skill) {
				folders.push({
					uri: vscode.Uri.joinPath(folder.uri, ".kilo", "skill"),
					label: `${folder.name}/.kilo/skill`,
					source: "local",
					destinationGroupId: vscode.Uri.joinPath(folder.uri, ".kilo").toString(),
				})
			}
			if (type === api.ChatSessionCustomizationType.Instructions) {
				folders.push({
					uri: folder.uri,
					label: folder.name,
					source: "local",
					destinationGroupId: folder.uri.toString(),
				})
			}
		}
		return folders
	}

	private async agent_items(
		api: customization_api,
		client: aks_copilot_customizations_client,
		directory: string,
		token: vscode.CancellationToken,
	): Promise<customization_item[]> {
		const response = await client.app
			.agents({ directory }, { throwOnError: true })
			.catch(() => ({ data: undefined }))
		const agents = aks_copilot_selectable_agents(response.data ?? [])
		const folder = vscode.Uri.joinPath(this.context.globalStorageUri, "agents")
		const uris = await aks_copilot_materialize_agents(folder, agents, token)
		return agents.map((agent, index) => ({
			uri: uris[index],
			type: api.ChatSessionCustomizationType.Agent,
			name: agent.displayName ?? agent.name,
			description: agent.description,
			source: "user",
		}))
	}

	private async skill_items(
		api: customization_api,
		client: aks_copilot_customizations_client,
		directory: string,
		token: vscode.CancellationToken,
	): Promise<customization_item[]> {
		const response = await client.app
			.skills({ directory }, { throwOnError: true })
			.catch(() => ({ data: undefined }))
		const items: customization_item[] = []
		for (const skill of response.data ?? []) {
			if (token.isCancellationRequested) {
				break
			}
			if (!skill.location) {
				continue
			}
			items.push({
				uri: vscode.Uri.file(skill.location),
				type: api.ChatSessionCustomizationType.Skill,
				name: skill.name,
				description: skill.description,
				source: aks_copilot_skill_source(skill.location),
			})
		}
		return items
	}

	private async instruction_items(
		api: customization_api,
		client: aks_copilot_customizations_client,
		directory: string,
	): Promise<customization_item[]> {
		const response = await client.config
			.rules({ directory, scope: "project" }, { throwOnError: true })
			.catch(() => ({ data: undefined }))
		return (response.data?.files ?? [])
			.filter((file) => file.exists)
			.map((file) => ({
				uri: vscode.Uri.file(file.path),
				type: api.ChatSessionCustomizationType.Instructions,
				name: file.name,
				source: "local",
				groupKey: "agent-instructions",
			}))
	}

	dispose(): void {
		this.change_emitter.dispose()
	}
}

/**
 * Register the customization provider for aks-copilot sessions. Returns a
 * disposable that also unregisters it. Hosts without the proposed API get a
 * no-op disposable.
 */
export function aks_copilot_register_customization_provider(
	context: vscode.ExtensionContext,
	connection_service: aks_copilot_connection_service,
): vscode.Disposable {
	const api = aks_copilot_customization_api()
	const log = vscode.window.createOutputChannel("aks_copilot Customizations", { log: true })
	if (!api) {
		const probe = vscode as unknown as { ChatSessionCustomizationType?: unknown; chat?: { registerChatSessionCustomizationProvider?: unknown } }
		log.appendLine(
			`[customizations] chatSessionCustomizationProvider proposal unavailable ` +
				`(ChatSessionCustomizationType=${typeof probe.ChatSessionCustomizationType}, ` +
				`chat.registerChatSessionCustomizationProvider=${typeof probe.chat?.registerChatSessionCustomizationProvider}); skipping registration`,
		)
		return new vscode.Disposable(() => log.dispose())
	}
	const provider = new aks_copilot_customization_provider(context, connection_service, log)
	const registration = api.chat.registerChatSessionCustomizationProvider(
		AKS_CHAT_SESSION_TYPE,
		{
			label: "aks-copilot",
			iconId: "sparkle",
			supportedTypes: [
				api.ChatSessionCustomizationType.Agent,
				api.ChatSessionCustomizationType.Skill,
				api.ChatSessionCustomizationType.Instructions,
			],
		},
		provider,
	)
	log.appendLine(`[customizations] registered provider for session type '${AKS_CHAT_SESSION_TYPE}'`)
	// Enumerate once at startup so the log records whether the engine actually
	// yields customizations, and so the workbench caches a populated result
	// before the management editor is first opened.
	const cancellation = new vscode.CancellationTokenSource()
	void provider
		.provideChatSessionCustomizations(vscode.Uri.parse("aks-copilot-session:/startup"), cancellation.token)
		.catch((error: unknown) => log.appendLine(`[customizations] startup enumeration failed: ${String(error)}`))
	// onStateChange returns an unsubscribe function, not a Disposable; wrap it so
	// the subscription is torn down when the extension deactivates.
	const state = new vscode.Disposable(connection_service.onStateChange(() => provider.refresh()))
	return vscode.Disposable.from(registration, state, provider, log, cancellation)
}
