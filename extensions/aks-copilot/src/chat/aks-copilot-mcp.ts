/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * Surface the engine's MCP servers to VS Code.
 *
 * The engine owns its MCP configuration (the `mcp` section of its config). A
 * registered `lm.registerMcpServerDefinitionProvider` makes those servers appear
 * in VS Code's own MCP UI and available to the language model tooling, instead
 * of being visible only to the engine.
 *
 * The published @types/vscode predates these APIs, so they are reached through
 * narrow structural casts.
 */

import * as vscode from "vscode"
import type { aks_copilot_connection_service } from "../services/cli-backend"

interface engine_mcp_config {
	readonly type?: "local" | "remote"
	readonly command?: readonly string[]
	readonly environment?: Record<string, string>
	readonly env?: Record<string, string>
	readonly url?: string
	readonly headers?: Record<string, string>
	readonly enabled?: boolean
}

interface mcp_api {
	readonly McpStdioServerDefinition?: new (
		label: string,
		command: string,
		args?: string[],
		env?: Record<string, string>,
	) => unknown
	readonly McpHttpServerDefinition?: new (
		label: string,
		uri: vscode.Uri,
		headers?: Record<string, string>,
	) => unknown
	registerMcpServerDefinitionProvider?(
		id: string,
		provider: { provideMcpServerDefinitions(token: vscode.CancellationToken): vscode.ProviderResult<unknown[]> },
	): vscode.Disposable
}

export function registerAksCopilotMcp(connection_service: aks_copilot_connection_service): vscode.Disposable {
	const api = (vscode as unknown as { lm?: mcp_api }).lm
	if (!api?.registerMcpServerDefinitionProvider) {
		return new vscode.Disposable(() => undefined)
	}

	return api.registerMcpServerDefinitionProvider("aks-copilot", {
		async provideMcpServerDefinitions(): Promise<unknown[]> {
			const directory = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath ?? process.cwd()
			let configured: Record<string, engine_mcp_config> = {}
			try {
				const client = await connection_service.getClientAsync(directory)
				const cfg = await (client as unknown as {
					global: {
						config: { get: (o: unknown) => Promise<{ data?: { mcp?: Record<string, engine_mcp_config> } }> }
					}
				}).global.config.get({})
				configured = cfg.data?.mcp ?? {}
			} catch {
				return []
			}

			const servers: unknown[] = []
			for (const [name, config] of Object.entries(configured)) {
				if (config.type === "local" && config.command?.length && api.McpStdioServerDefinition) {
					const [command, ...args] = config.command
					servers.push(
						new api.McpStdioServerDefinition(name, command, args, { ...(config.environment ?? config.env) }),
					)
					continue
				}
				if (config.type === "remote" && config.url && api.McpHttpServerDefinition) {
					servers.push(new api.McpHttpServerDefinition(name, vscode.Uri.parse(config.url), { ...config.headers }))
				}
			}
			return servers
		},
	})
}
