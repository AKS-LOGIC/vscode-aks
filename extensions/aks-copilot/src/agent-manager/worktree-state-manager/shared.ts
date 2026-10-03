

export const STATE_FILE = "agent-manager.json"
export const CLOSED_LIMIT = 1_000

export let counter = 0

export function generateId(prefix: string): string {
  return `${prefix}-${Date.now()}-${++counter}`
}