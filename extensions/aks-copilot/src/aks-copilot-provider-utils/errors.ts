/**
 * Human-readable error extraction for SDK responses and config failures.
 */
import { prettifyError } from "zod/v4"

/** Extract a message from the first element of an array of strings or `{ message }` objects. */
function firstMessage(arr: unknown): string | undefined {
  if (!Array.isArray(arr) || arr.length === 0) return undefined
  const first = arr[0]
  if (typeof first === "string") return first
  if (first && typeof first === "object") {
    const msg = (first as Record<string, unknown>).message
    if (typeof msg === "string") return msg
  }
  return undefined
}

/** Extract a message from SDK error `data` field shapes (NotFoundError, ConfigInvalidError, Hono validator). */
function messageFromData(data: Record<string, unknown>): string | undefined {
  if (typeof data.message === "string") return data.message
  // ConfigInvalidError: { path, issues: [{ message, path, code }] }
  const fromIssues = firstMessage(data.issues)
  if (fromIssues) return fromIssues
  // Hono validator: { data, error: [...], success: false }
  return firstMessage(data.error)
}

function safeStringify(value: unknown): string | undefined {
  try {
    const json = JSON.stringify(value)
    if (json !== "{}" && json.length < 500) return json
  } catch (err) {
    console.warn("[aks-copilot New] getErrorMessage: JSON.stringify failed", err)
  }
  return undefined
}

export function getErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message
  if (typeof error === "string") return error
  if (!error || typeof error !== "object") return String(error)

  const obj = error as Record<string, unknown>
  if (typeof obj.message === "string") return obj.message
  if (typeof obj.error === "string") return obj.error

  // SDK throwOnError shape: { error: { message: "..." } }
  if (obj.error && typeof obj.error === "object") {
    const nested = (obj.error as Record<string, unknown>).message
    if (typeof nested === "string") return nested
  }

  if (obj.data && typeof obj.data === "object") {
    const fromData = messageFromData(obj.data as Record<string, unknown>)
    if (fromData) return fromData
  }

  // BadRequestError: { errors: [...] }
  const fromErrors = firstMessage(obj.errors)
  if (fromErrors) return fromErrors

  return safeStringify(error) ?? String(error)
}

/**
 * Format a full human-readable breakdown of a config save failure, including
 * the file path and every Zod issue. Used as the expandable details next to
 * the short getErrorMessage() summary.
 *
 * Zod issues are formatted via zod's built-in `prettifyError` so the output
 * matches Zod's canonical format (array indices rendered as `foo[0].bar`, etc).
 *
 * Returns undefined when the error doesn't carry structured config data —
 * callers should omit the details section in that case.
 */
export function getConfigErrorDetails(error: unknown): string | undefined {
  if (!error || typeof error !== "object") return undefined
  const data = (error as Record<string, unknown>).data
  if (!data || typeof data !== "object") return undefined
  const scoped = data as Record<string, unknown>
  const path = typeof scoped.path === "string" ? scoped.path : undefined
  const issues = Array.isArray(scoped.issues) ? scoped.issues : undefined
  if (!path && (!issues || issues.length === 0)) return undefined

  const out: string[] = []
  if (path) out.push(`File: ${path}`)
  if (issues && issues.length > 0) {
    if (out.length > 0) out.push("")
    // prettifyError accepts any object with an `issues` array; the cast is
    // safe because it only reads the issues field.
    out.push(prettifyError({ issues } as Parameters<typeof prettifyError>[0]))
  }
  return out.join("\n")
}
