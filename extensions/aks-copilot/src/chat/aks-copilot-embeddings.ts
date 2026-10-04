/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * Vector embeddings for the fork.
 *
 * VS Code ships a proposed `embeddings` API (`lm.registerEmbeddingsProvider`,
 * `lm.computeEmbeddings`) but nothing in this fork backs it, and the engine
 * exposes no embed endpoint (`/indexing/search` is 404) - so this registers a
 * provider against a user-configured OpenAI-compatible `/embeddings` endpoint
 * and gives the coding model a `semantic_search` tool that uses it.
 *
 * The fork's two chat providers (llmgateway/DevPass, commandcode) are text-only
 * and refuse embeddings, so an embedding-capable endpoint must be configured.
 */

import * as vscode from "vscode"
import type { aks_copilot_connection_service } from "../services/cli-backend"

const SECTION = "aks-copilot.new"
export const EMBEDDINGS_MODEL = "aks-copilot/embeddings"

/** Dimension for the default OpenRouter model (nvidia/nemotron-3-embed-1b). */
const DEFAULT_DIMENSION = 2048

interface embeddings_settings {
	readonly baseURL?: string
	readonly model?: string
	readonly apiKey?: string
}

function settings(): embeddings_settings {
	const config = vscode.workspace.getConfiguration(SECTION)
	return {
		baseURL: config.get<string>("embeddings.baseURL"),
		model: config.get<string>("embeddings.model"),
		apiKey: config.get<string>("embeddings.apiKey") || process.env.OPENROUTER_API_KEY,
	}
}

/** Compute embeddings for `texts`, or throw a message the caller can surface. */
async function embed(texts: readonly string[]): Promise<number[][]> {
	const { baseURL, model, apiKey } = settings()
	if (!baseURL || !model) {
		throw new Error(
			"Embeddings are not configured. Set aks-copilot.new.embeddings.baseURL and .model (the current chat providers are text-only).",
		)
	}
	const response = await fetch(`${baseURL.replace(/\/+$/, "")}/embeddings`, {
		method: "POST",
		headers: {
			"Content-Type": "application/json",
			...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
		},
		body: JSON.stringify({ model, input: texts }),
		signal: AbortSignal.timeout(30_000),
	})
	if (!response.ok) {
		const body = await response.text().catch(() => "")
		throw new Error(`Embedding endpoint returned HTTP ${response.status}: ${body.slice(0, 200)}`)
	}
	const body = (await response.json()) as { data?: Array<{ embedding?: number[] }> }
	return (body.data ?? []).map((entry) => entry.embedding ?? [])
}

function cosine(a: readonly number[], b: readonly number[]): number {
	let dot = 0
	let na = 0
	let nb = 0
	const length = Math.min(a.length, b.length)
	for (let i = 0; i < length; i++) {
		dot += a[i] * b[i]
		na += a[i] * a[i]
		nb += b[i] * b[i]
	}
	return na && nb ? dot / (Math.sqrt(na) * Math.sqrt(nb)) : 0
}

interface embeddings_api {
	registerEmbeddingsProvider?(
		model: string,
		provider: { provideEmbeddings(input: string[], token: vscode.CancellationToken): vscode.ProviderResult<unknown[]> },
	): vscode.Disposable
	registerTool?(name: string, tool: unknown): vscode.Disposable
}

/**
 * Register the embeddings provider and the semantic-search tool. Hosts without
 * the proposed API get a no-op disposable.
 */
export function registerAksCopilotEmbeddings(): vscode.Disposable {
	const api = (vscode as unknown as { lm?: embeddings_api }).lm
	if (!api?.registerEmbeddingsProvider) {
		return new vscode.Disposable(() => undefined)
	}
	const log = vscode.window.createOutputChannel("aks_copilot Embeddings", { log: true })

	const provider = api.registerEmbeddingsProvider(EMBEDDINGS_MODEL, {
		async provideEmbeddings(input: string[]): Promise<unknown[]> {
			const vectors = await embed(input)
			log.appendLine(`[embeddings] computed ${vectors.length} vector(s) dim=${vectors[0]?.length ?? 0}`)
			return vectors.map((values) => ({ values }))
		},
	})
	log.appendLine(
		`[embeddings] registered provider "${EMBEDDINGS_MODEL}" (models: ${JSON.stringify((api as { embeddingModels?: string[] }).embeddingModels ?? [])})`,
	)

	const tool = api.registerTool
		? api.registerTool("aks_copilot_semantic_search", {
				async invoke(
					options: { input: { query?: string } },
					token: vscode.CancellationToken,
				): Promise<unknown> {
					const query = options.input?.query
					if (!query) {
						return new vscode.LanguageModelToolResult([
							new vscode.LanguageModelTextPart("A query is required."),
						])
					}
					const matches = await semanticSearch(query, token)
					return new vscode.LanguageModelToolResult([
						new vscode.LanguageModelTextPart(matches || "No matching code found."),
					])
				},
			})
		: undefined

	return tool ? vscode.Disposable.from(provider, tool, log) : vscode.Disposable.from(provider, log)
}

/** Rank workspace files by embedding similarity to `query`, bounded. */
async function semanticSearch(query: string, token: vscode.CancellationToken): Promise<string> {
	const files = await vscode.workspace.findFiles("**/*", "**/{node_modules,.git,dist,out,build}/**", 120)
	const [queryVector] = await embed([query])
	const scored: Array<{ relative: string; score: number; text: string }> = []
	for (const file of files) {
		if (token.isCancellationRequested) break
		let text: string
		try {
			text = new TextDecoder().decode(await vscode.workspace.fs.readFile(file))
		} catch {
			continue
		}
		if (!text.trim()) continue
		const excerpt = text.split("\n").slice(0, 80).join("\n")
		const [vector] = await embed([excerpt])
		if (vector) {
			scored.push({ relative: vscode.workspace.asRelativePath(file), score: cosine(queryVector, vector), text: excerpt })
		}
	}
	return scored
		.sort((a, b) => b.score - a.score)
		.slice(0, 5)
		.map((match) => `### ${match.relative} (score ${match.score.toFixed(3)})\n${match.text}`)
		.join("\n\n")
}

/**
 * Point the engine's codebase indexing at the same embedding endpoint.
 *
 * The engine exposes no embed/search HTTP surface, so its agent can only get
 * embeddings through its own indexing config. Writing it here gives the coding
 * model the same vectors the VS Code embeddings API serves.
 */
export async function configureEngineIndexing(connection_service: aks_copilot_connection_service): Promise<void> {
	const { baseURL, model, apiKey } = settings()
	if (!baseURL || !model || !apiKey) return
	const common = { enabled: true, model, dimension: DEFAULT_DIMENSION }
	const indexing = baseURL.includes("openrouter")
		? { ...common, provider: "openrouter", openrouter: { apiKey } }
		: { ...common, provider: "openai-compatible", "openai-compatible": { baseUrl: baseURL, apiKey } }
	try {
		const client = await connection_service.getClientAsync()
		await (
			client as unknown as {
				global: { config: { update: (input: unknown, options?: unknown) => Promise<unknown> } }
			}
		).global.config.update({ config: { indexing } }, { throwOnError: true })
		// Indexing stays off until the project consents, even with enabled:true.
		const directory = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath
		if (directory) {
			await (
				client as unknown as {
					indexing: { consent: (input: unknown, options?: unknown) => Promise<unknown> }
				}
			).indexing.consent({ directory, enabled: true }, { throwOnError: true })
		}
	} catch (error) {
		console.warn("[aks-copilot] could not configure engine indexing:", error)
	}
}
