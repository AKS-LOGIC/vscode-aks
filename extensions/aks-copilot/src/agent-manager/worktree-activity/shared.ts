import { samePath } from "../project/paths"



export const TYPES = new Set([
  "session.status",
  "session.deleted",
  "session.error",
  "permission.asked",
  "permission.replied",
  "question.asked",
  "question.replied",
  "question.rejected",
  "server.instance.disposed",
])

export function normalize(dir: string): string {
  const value = dir.replace(/\\/g, "/")
  if (/^[A-Za-z]:\/+$/u.test(value)) return `${value.slice(0, 2)}/`
  const result = value.replace(/\/+$/u, "")
  return result || "/"
}

export function matches(a: string, b: string): boolean {
  return samePath(normalize(a), normalize(b))
}

export function record(value: unknown): Record<string, unknown> | undefined {
  return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : undefined
}

export function string(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined
}