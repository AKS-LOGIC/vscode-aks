import type { SearchEngine } from "./engines"
import { SEARCH_ENGINES } from "./engines"
import { search, type SearchResponse } from "./search"

/**
 * Minimal stdio MCP server exposing `websearch(query, numResults?)`, backed by
 * the browser search service. No MCP SDK dependency: the stdio transport is
 * newline-delimited JSON-RPC 2.0, which is small enough to implement directly.
 *
 * The bundled entry point is `dist/browser-search-mcp.js`; the extension
 * registers it with `client.mcp.add` under the server name `aks-copilot-search`, which
 * makes the tool id `aks-copilot-search_websearch`.
 */

export const SERVER_NAME = "aks-copilot-search"
export const TOOL_NAME = "websearch"
export const TOOL_ID = `${SERVER_NAME}_${TOOL_NAME}`
export const PROTOCOL_VERSION = "2024-11-05"

/**
 * System-prompt guidance. The CLI backend injects an MCP server's initialize
 * `instructions` into the model's system prompt under `mcp_instructions`, which
 * is how the model learns to use this browser-backed search instead of the
 * disabled built-in `websearch`.
 */
export const INSTRUCTIONS =
  "Web search is provided by this server's websearch tool (aks-copilot-search_websearch); the built-in websearch tool is disabled. " +
  "Call it whenever the user asks to search the web or when up-to-date information is needed. " +
  "Never use webfetch to open a search-engine results page (google.com/search, bing.com/search, duckduckgo.com/?q=, search.brave.com); those are blocked. Use websearch for every web lookup. " +
  "Each search opens a scratch tab in the user's own browser and closes it afterwards, so their tabs are never touched. " +
  "Pass one focused query; numResults defaults to 8 and is capped at 25. Results come back as JSON with title, url, and snippet. " +
  "If the response has degraded:true or an empty result list, the search page was blocked or empty: wait briefly and retry, or try a different engine."

type JsonRpcRequest = {
  jsonrpc?: string
  id?: string | number | null
  method?: string
  params?: Record<string, unknown>
}

export interface ToolDefinition {
  name: string
  description: string
  inputSchema: Record<string, unknown>
}

export const TOOL: ToolDefinition = {
  name: TOOL_NAME,
  description:
    "Search the web through the user's own Vivaldi browser and return live results as JSON. " +
    "Runs headful, opens a scratch tab, and closes it afterwards.",
  inputSchema: {
    type: "object",
    properties: {
      query: { type: "string", description: "The search query." },
      numResults: { type: "number", description: "Maximum results to return (1-25, default 8)." },
    },
    required: ["query"],
    additionalProperties: false,
  },
}

export interface SearchRunner {
  run(input: { query: string; engine: SearchEngine; count?: number; customUrl?: string }): Promise<SearchResponse>
}

function engineFromEnv(env: Record<string, string | undefined>): SearchEngine {
  const value = (env.KILO_SEARCH_ENGINE ?? "google") as SearchEngine
  return SEARCH_ENGINES.includes(value) ? value : "google"
}

function result(id: JsonRpcRequest["id"], value: unknown) {
  return { jsonrpc: "2.0", id: id ?? null, result: value }
}

function failure(id: JsonRpcRequest["id"], code: number, message: string) {
  return { jsonrpc: "2.0", id: id ?? null, error: { code, message } }
}

/**
 * Handle one JSON-RPC message. Returns the response object, or undefined for
 * notifications (which must not be answered). Exported for unit tests.
 */
export async function handleRequest(
  message: JsonRpcRequest,
  runner: SearchRunner,
  env: Record<string, string | undefined> = process.env,
): Promise<unknown | undefined> {
  const method = message.method
  if (method === "initialize") {
    return result(message.id, {
      protocolVersion: PROTOCOL_VERSION,
      capabilities: { tools: {} },
      serverInfo: { name: SERVER_NAME, version: "1.0.0" },
      instructions: INSTRUCTIONS,
    })
  }
  if (method === "notifications/initialized" || method?.startsWith("notifications/")) return undefined
  if (method === "ping") return result(message.id, {})
  if (method === "tools/list") return result(message.id, { tools: [TOOL] })
  if (method !== "tools/call") return failure(message.id, -32601, `Method not found: ${method}`)

  const params = message.params ?? {}
  if (params.name !== TOOL_NAME) return failure(message.id, -32602, `Unknown tool: ${String(params.name)}`)
  const args = (params.arguments ?? {}) as { query?: unknown; numResults?: unknown }
  if (typeof args.query !== "string" || !args.query.trim()) {
    return result(message.id, {
      content: [{ type: "text", text: "websearch requires a non-empty query" }],
      isError: true,
    })
  }
  const count = typeof args.numResults === "number" ? args.numResults : undefined
  try {
    const response = await runner.run({
      query: args.query,
      engine: engineFromEnv(env),
      count,
      customUrl: env.KILO_SEARCH_CUSTOM_URL,
    })
    return result(message.id, { content: [{ type: "text", text: JSON.stringify(response) }] })
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error)
    return result(message.id, { content: [{ type: "text", text: detail }], isError: true })
  }
}

function write(message: unknown): void {
  process.stdout.write(`${JSON.stringify(message)}\n`)
}

export function main(): void {
  const runner: SearchRunner = { run: (input) => search(input) }
  const pending = new Set<Promise<void>>()
  let buffer = ""
  process.stdin.setEncoding("utf8")
  process.stdin.on("data", (chunk: string) => {
    buffer += chunk
    let index = buffer.indexOf("\n")
    while (index !== -1) {
      const line = buffer.slice(0, index).trim()
      buffer = buffer.slice(index + 1)
      index = buffer.indexOf("\n")
      if (!line) continue
      let parsed: JsonRpcRequest
      try {
        parsed = JSON.parse(line) as JsonRpcRequest
      } catch {
        continue
      }
      const job = handleRequest(parsed, runner)
        .then((response) => {
          if (response !== undefined) write(response)
        })
        .catch((error: unknown) => console.error("[aks-copilot-search] request failed:", error))
      pending.add(job)
      void job.then(() => pending.delete(job))
    }
  })
  // A client closing stdin must not drop in-flight responses: drain first.
  process.stdin.on("end", () => {
    void Promise.allSettled([...pending]).then(() => process.exit(0))
  })
}

// Only start the stdio loop when this module is the CJS entry point, so tests
// can import the handlers without attaching stdin listeners.
const isEntryPoint = typeof require !== "undefined" && typeof module !== "undefined" && require.main === module
if (isEntryPoint) main()
