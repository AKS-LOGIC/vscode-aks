/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * In-process MCP server exposing VS Code's tools to the engine.
 *
 * GitHub Copilot gives its CLI agent the editor's tools by running an in-process
 * HTTP MCP server inside the extension host and pointing the agent at it. The
 * engine here is the same kind of external agent, so the fork does the same:
 * `vscode.lm.tools` are listed over MCP and invoked through `vscode.lm.invokeTool`.
 *
 * Streamable HTTP is handled by the MCP SDK; only the tool surface is ours.
 */

import * as http from "node:http"
import { randomUUID } from "node:crypto"
import * as vscode from "vscode"
import { Server } from "@modelcontextprotocol/sdk/server/index.js"
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js"
import { CallToolRequestSchema, ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js"

export const VSCODE_TOOLS_MCP_NAME = "aks-copilot-vscode-tools"

export interface VscodeToolsMcpServer extends vscode.Disposable {
	/** URL the engine should connect to. */
	readonly url: string
}

export async function startVscodeToolsMcpServer(): Promise<VscodeToolsMcpServer> {
	const server = new Server(
		{ name: VSCODE_TOOLS_MCP_NAME, version: "1.0.0" },
		{ capabilities: { tools: {} } },
	)

	server.setRequestHandler(ListToolsRequestSchema, async () => ({
		tools: (vscode.lm.tools ?? []).map((tool) => ({
			name: tool.name,
			description: tool.description,
			inputSchema: (tool.inputSchema as Record<string, unknown>) ?? { type: "object" },
		})),
	}))

	server.setRequestHandler(CallToolRequestSchema, async (request) => {
		const result = await vscode.lm.invokeTool(request.params.name, {
			input: (request.params.arguments as Record<string, unknown>) ?? {},
		})
		const content = (result.content ?? []).map((part) => ({
			type: "text" as const,
			text: part instanceof vscode.LanguageModelTextPart ? part.value : "",
		}))
		return { content }
	})

	const transport = new StreamableHTTPServerTransport({
		sessionIdGenerator: () => randomUUID(),
		enableJsonResponse: true,
	})
	await server.connect(transport)

	const httpServer = http.createServer((req, res) => {
		if (req.url?.startsWith("/mcp")) {
			transport.handleRequest(req, res).catch((error: unknown) => {
				console.error("[aks-copilot] VS Code tools MCP request failed:", error)
				if (!res.headersSent) {
					res.statusCode = 500
					res.end()
				}
			})
			return
		}
		res.statusCode = 404
		res.end()
	})

	await new Promise<void>((resolve) => httpServer.listen(0, "127.0.0.1", resolve))
	const address = httpServer.address()
	const port = typeof address === "object" && address ? address.port : 0

	return {
		url: `http://127.0.0.1:${port}/mcp`,
		dispose() {
			httpServer.close()
			void server.close()
		},
	}
}
