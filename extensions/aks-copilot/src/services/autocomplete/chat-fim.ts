import type { ResponseMetaData } from "./types"

/**
 * Chat-completion-based fill-in-the-middle for providers that expose only an
 * OpenAI-compatible `/chat/completions` endpoint. LLM Gateway / DevPass coding
 * plans are the motivating case: they have no `/completions` endpoint, so the
 * backend FIM route cannot serve them.
 *
 * This runs in the extension host so no backend route is needed. The streamed
 * text is passed through the same autocomplete post-processing as backend FIM.
 *
 * The module deliberately has no `vscode` import so it can be unit tested and
 * exercised against a real gateway.
 */

export const CHAT_FIM_SYSTEM =
  "You are a fill-in-the-middle code completion engine. " +
  "The user message contains <CURSOR> where the completion belongs. " +
  "Reply with ONLY the exact code to insert at <CURSOR>. " +
  "Do not repeat surrounding code, do not explain, do not use markdown fences."

export const CURSOR = "<CURSOR>"

export interface ChatMessage {
  role: "system" | "user" | "assistant"
  content: string
}

export function buildFimMessages(prefix: string, suffix: string): ChatMessage[] {
  return [
    { role: "system", content: CHAT_FIM_SYSTEM },
    { role: "user", content: `${prefix}${CURSOR}${suffix}` },
  ]
}

/** Remove a markdown fence if the model wrapped the completion in one. */
export function cleanCompletion(text: string): string {
  const trimmed = text.trim()
  const fence = trimmed.match(/^```[a-zA-Z0-9_-]*\r?\n([\s\S]*?)\r?\n?```$/)
  if (fence && typeof fence[1] === "string") return fence[1]
  return trimmed
}

export interface ChatFimInput {
  baseURL: string
  apiKey: string
  model: string
  prefix: string
  suffix: string
  temperature: number
  maxTokens: number
  onChunk: (text: string) => void
  signal?: AbortSignal
}

export interface StreamUsage {
  inputTokens: number
  outputTokens: number
}

/**
 * Providers that do not understand `reasoning_effort` reject it with a 400.
 * Remember per base URL whether the parameter is accepted so only the first
 * request pays for the retry.
 */
const reasoningCapability = new Map<string, boolean>()

export function resetReasoningCapability(): void {
  reasoningCapability.clear()
}

class ChatFimError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message)
  }
}

function endpoint(baseURL: string): string {
  return `${baseURL.replace(/\/+$/, "")}/chat/completions`
}

async function requestChat(input: ChatFimInput, reasoningOff: boolean): Promise<ResponseMetaData> {
  const response = await fetch(endpoint(input.baseURL), {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${input.apiKey}` },
    body: JSON.stringify({
      model: input.model,
      messages: buildFimMessages(input.prefix, input.suffix),
      max_tokens: input.maxTokens,
      temperature: input.temperature,
      stream: true,
      ...(reasoningOff ? { reasoning_effort: "none" } : {}),
    }),
    signal: input.signal,
  })
  if (!response.ok) {
    const detail = await response.text().catch(() => "")
    throw new ChatFimError(
      `Chat completion failed (${response.status})${detail ? `: ${detail.slice(0, 300)}` : ""}`,
      response.status,
    )
  }
  if (!response.body) throw new ChatFimError("Chat completion returned no body", response.status)
  const usage: StreamUsage = { inputTokens: 0, outputTokens: 0 }
  await readCompletionStream(response.body, input.onChunk, usage)
  return {
    cost: 0,
    inputTokens: usage.inputTokens,
    outputTokens: usage.outputTokens,
    cacheWriteTokens: 0,
    cacheReadTokens: 0,
  }
}

interface Frame {
  choices?: Array<{ delta?: { content?: unknown }; text?: unknown }>
  usage?: { prompt_tokens?: unknown; completion_tokens?: unknown }
}

function handleFrame(line: string, onDelta: (text: string) => void, usage: StreamUsage): void {
  const trimmed = line.trim()
  if (!trimmed.startsWith("data:")) return
  const data = trimmed.slice("data:".length).trim()
  if (!data || data === "[DONE]" || !data.startsWith("{")) return
  let frame: Frame
  try {
    frame = JSON.parse(data) as Frame
  } catch {
    console.debug("[aks-copilot New] chat-fim: ignoring malformed SSE frame")
    return
  }
  const delta = frame.choices?.[0]?.delta?.content ?? frame.choices?.[0]?.text
  if (typeof delta === "string" && delta) onDelta(delta)
  if (frame.usage) {
    if (typeof frame.usage.prompt_tokens === "number") usage.inputTokens = frame.usage.prompt_tokens
    if (typeof frame.usage.completion_tokens === "number") usage.outputTokens = frame.usage.completion_tokens
  }
}

/** Parse an OpenAI-compatible SSE body, invoking `onDelta` for each token. */
export async function readCompletionStream(
  body: ReadableStream<Uint8Array>,
  onDelta: (text: string) => void,
  usage: StreamUsage,
): Promise<void> {
  const reader = body.getReader()
  const decoder = new TextDecoder()
  let buffer = ""
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    let index = buffer.indexOf("\n")
    while (index !== -1) {
      const line = buffer.slice(0, index)
      buffer = buffer.slice(index + 1)
      index = buffer.indexOf("\n")
      handleFrame(line, onDelta, usage)
    }
  }
  if (buffer) handleFrame(buffer, onDelta, usage)
}

export async function generateChatFim(input: ChatFimInput): Promise<ResponseMetaData> {
  const known = reasoningCapability.get(input.baseURL)
  if (known !== false) {
    try {
      return await requestChat(input, true)
    } catch (error) {
      if (known === undefined && error instanceof ChatFimError && error.status === 400) {
        reasoningCapability.set(input.baseURL, false)
        return requestChat(input, false)
      }
      throw error
    }
  }
  return requestChat(input, false)
}
