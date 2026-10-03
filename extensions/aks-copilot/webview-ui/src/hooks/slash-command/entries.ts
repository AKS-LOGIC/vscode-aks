import type { SlashCommandEntry } from "./types"

function getMatchScore(cmd: SlashCommandEntry, lower: string): number {
  const name = cmd.name.toLowerCase()
  if (name === lower) return 3
  if (name.startsWith(lower)) return 2
  if (name.includes(lower)) return 1
  if (cmd.description?.toLowerCase().includes(lower)) return 1
  if (cmd.hints.some((h) => h.toLowerCase().includes(lower))) return 1
  return 0
}

export function sortByScore(matches: SlashCommandEntry[], query: string): SlashCommandEntry[] {
  const lower = query.toLowerCase()
  return [...matches].sort((a, b) => getMatchScore(b, lower) - getMatchScore(a, lower))
}

export const skill = (cmd: SlashCommandEntry) => !cmd.action && cmd.source === "skill"

/**
 * The CLI lists a skill next to a command of the same name so the TUI can offer both as
 * `/name` and `/name:skill`. Apply the same suffix here so the two rows are distinguishable
 * and selecting the skill row inserts the text the CLI resolves to that skill.
 */
export function disambiguate(list: SlashCommandEntry[], taken: Set<string>): SlashCommandEntry[] {
  const seen = new Set<string>()
  return list.flatMap((cmd) => {
    const name = skill(cmd) && taken.has(cmd.name) ? `${cmd.name}:skill` : cmd.name
    const key = `${cmd.source ?? "command"}:${name}`
    if (seen.has(key)) return []
    seen.add(key)
    return [name === cmd.name ? cmd : { ...cmd, name }]
  })
}
