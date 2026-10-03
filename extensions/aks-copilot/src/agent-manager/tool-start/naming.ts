import type { ToolTask } from "./types"
import { LABEL_MAX, PREFIX } from "./types"
import { sanitizeBranchName } from "../branch-name"



export function text(task: ToolTask): string | undefined {
  return task.prompt?.trim() || undefined
}

export function clean(value: string | undefined): string | undefined {
  return value?.trim() || undefined
}

export function label(value: string | undefined): string | undefined {
  const raw = clean(value)
  if (!raw) return undefined
  const words = raw
    .toLowerCase()
    .replace(/[/_.-]+/g, " ")
    .replace(/[^a-z0-9 ]+/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .filter(Boolean)
  const meaningful = words.filter((word) => !PREFIX.has(word))
  const picked: string[] = []
  for (const word of meaningful.length > 0 ? meaningful : words) {
    const next = [...picked, word].join(" ")
    if (next.length > LABEL_MAX) break
    picked.push(word)
    if (picked.length >= 3) break
  }
  return picked.join(" ") || words[0]?.slice(0, LABEL_MAX) || undefined
}

export function branch(value: string | undefined): string | undefined {
  const raw = clean(value)
  if (!raw) return undefined
  return sanitizeBranchName(raw) || undefined
}

export function versionedLabel(base: string | undefined, index: number, total: number): string | undefined {
  if (!base) return undefined
  if (total > 1 && index > 0) return `${base} v${index + 1}`
  return base
}