/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * Registers the in-process VS Code tools MCP server with the engine.
 *
 * The engine is an external agent, so the editor's tools reach it over MCP:
 * the server runs here (with `vscode.lm` access) and the engine connects to it
 * as a remote MCP server, one registration per workspace directory.
 */

import * as vscode from "vscode"
import type { aks_copilot_connection_service } from "../cli-backend"
import { startVscodeToolsMcpServer, VSCODE_TOOLS_MCP_NAME, type VscodeToolsMcpServer } from "./server"

export class VscodeToolsMcpService implements vscode.Disposable {
	private server: VscodeToolsMcpServer | undefined
	private readonly registered = new Set<string>()
	private readonly disposables: vscode.Disposable[] = []

	constructor(private readonly connection_service: aks_copilot_connection_service) {}

	async start(): Promise<void> {
		try {
			this.server = await startVscodeToolsMcpServer()
		} catch (error) {
			console.error("[aks-copilot] could not start the VS Code tools MCP server:", error)
			return
		}
		const unsubscribe = this.connection_service.onStateChange(() => void this.sync())
		this.disposables.push(new vscode.Disposable(typeof unsubscribe === "function" ? unsubscribe : () => undefined))
		await this.sync()
	}

	private directories(): string[] {
		return (vscode.workspace.workspaceFolders ?? []).map((folder) => folder.uri.fsPath)
	}

	private async sync(): Promise<void> {
		let client: ReturnType<aks_copilot_connection_service["getClient"]> | undefined
		try {
			client = this.connection_service.getClient()
		} catch {
			// Not connected yet; the state-change listener will retry.
			return
		}
		if (!client || !this.server) return
		for (const directory of this.directories()) {
			if (this.registered.has(directory)) continue
			try {
				const { data: status } = await client.mcp.add(
					{
						name: VSCODE_TOOLS_MCP_NAME,
						config: { type: "remote", url: this.server.url, enabled: true, timeout: 60000 },
						directory,
					},
					{ throwOnError: true },
				)
				if (status[VSCODE_TOOLS_MCP_NAME]?.status === "connected") {
					this.registered.add(directory)
				}
			} catch (error) {
				console.error("[aks-copilot] failed to register the VS Code tools MCP server:", error)
			}
		}
	}

	dispose(): void {
		for (const d of this.disposables) d.dispose()
		this.disposables.length = 0
		this.server?.dispose()
		this.server = undefined
	}
}
