import { createSignal, onCleanup } from "solid-js"
import type { Accessor } from "solid-js"
import type { SlashCommandInfo } from "../types/messages"
import { createCommandCatalog } from "./slash-command/catalog"
import { disambiguate, skill, sortByScore } from "./slash-command/entries"
import type { SlashCommandEntry, VSCodeContext } from "./slash-command/types"

export { sortByScore, skill, disambiguate }
export type { SlashCommandEntry, VSCodeContext }

export const SLASH_PATTERN = /^\/(\S*)$/

export interface SlashCommand {
  results: Accessor<SlashCommandEntry[]>
  index: Accessor<number>
  show: Accessor<boolean>
  commands: Accessor<SlashCommandEntry[]>
  onInput: (val: string, cursor: number) => void
  onKeyDown: (
    e: KeyboardEvent,
    textarea: HTMLTextAreaElement | undefined,
    setText: (text: string) => void,
    onSelect?: () => void,
  ) => boolean
  select: (
    cmd: SlashCommandEntry,
    textarea: HTMLTextAreaElement,
    setText: (text: string) => void,
    onSelect?: () => void,
  ) => void
  setIndex: (index: number) => void
  close: () => void
}

export function useSlashCommand(
  vscode: VSCodeContext,
  sandbox: { action: () => void; enabled: Accessor<boolean> },
  exclude?: Set<string> | Accessor<Set<string>>,
  include?: Set<string> | Accessor<Set<string>>,
  scope?: string,
  extra?: SlashCommandEntry[],
): SlashCommand {
  const [server, setServer] = createSignal<SlashCommandInfo[]>([])
  const [query, setQuery] = createSignal<string | null>(null)
  const [index, setIndex] = createSignal(0)
  const [requested, setRequested] = createSignal(false)
  const [slashEnd, setSlashEnd] = createSignal<number | null>(null)

  const all = createCommandCatalog(vscode, sandbox, extra, scope)

  const excluded = () => {
    if (typeof exclude === "function") return exclude()
    return exclude
  }

  const included = () => {
    if (typeof include === "function") return include()
    return include
  }

  const client = () => {
    const set = excluded()
    const only = included()
    return all.filter((c) => !set?.has(c.name) && (!only || only.has(c.name)))
  }

  const commands = (): SlashCommandEntry[] => {
    const list = client()
    const names = new Set(list.map((c) => c.name))
    const set = excluded()
    // `include` restricts the local client actions only. Server commands are
    // worktree-independent configuration (custom commands, skills, MCP prompts,
    // /goal), so callers that pass `include` still get every server command
    // unless they explicitly exclude it.
    const filtered = server().filter((c) => !names.has(c.name) && !set?.has(c.name))
    const taken = new Set(filtered.filter((c) => !skill(c)).map((c) => c.name))
    return [...list, ...disambiguate(filtered, taken)]
  }

  const show = () => query() !== null

  const request = () => {
    if (requested()) return
    setRequested(true)
    vscode.postMessage({ type: "requestCommands" })
  }

  const matched = () => {
    const q = query()
    if (q === null) return []
    const list = commands()
    if (q.startsWith("memory ")) {
      const matches = list.filter((cmd) => cmd.name.startsWith("memory "))
      if (q === "memory ") return matches
      const lower = q.toLowerCase()
      return sortByScore(
        matches.filter((cmd) => cmd.name.toLowerCase().startsWith(lower)),
        lower,
      )
    }
    if (q.startsWith("review ")) {
      const matches = list.filter((cmd) => cmd.name.startsWith("review "))
      if (q === "review ") return matches
      const lower = q.toLowerCase()
      return sortByScore(
        matches.filter((cmd) => cmd.name.toLowerCase().startsWith(lower)),
        lower,
      )
    }
    const root = list.filter((cmd) => !cmd.name.includes(" "))
    if (!q) return root
    const lower = q.toLowerCase()
    const matches = root.filter(
      (cmd) =>
        cmd.name.toLowerCase().includes(lower) ||
        cmd.description?.toLowerCase().includes(lower) ||
        cmd.hints.some((h) => h.toLowerCase().includes(lower)),
    )
    return sortByScore(matches, lower)
  }

  const results = () => {
    const list = matched()
    // PromptInput renders contiguous Actions, Commands, and Skills groups, so keyboard indexes must use the same order.
    return [
      ...list.filter((cmd) => cmd.action),
      ...list.filter((cmd) => !cmd.action && !skill(cmd)),
      ...list.filter(skill),
    ]
  }

  const unsubscribe = vscode.onMessage((message) => {
    if (message.type !== "commandsLoaded") return
    setServer(message.commands)
  })

  onCleanup(() => {
    unsubscribe()
  })

  const close = () => {
    setQuery(null)
    setSlashEnd(null)
  }

  const onInput = (val: string, cursor: number) => {
    const before = val.substring(0, cursor)
    const match = before.match(SLASH_PATTERN)
    if (match) {
      request()
      setQuery(match[1])
      setIndex(0)
      setSlashEnd(cursor)
      return
    }
    const memory = before.match(/^\/(?:memory|mem)\s+([^\n]*)$/i)
    if (memory) {
      const value = `memory ${memory[1]}`.toLowerCase()
      if (!commands().some((cmd) => cmd.name.toLowerCase().startsWith(value))) return close()
      request()
      setQuery(value)
      setIndex(0)
      setSlashEnd(cursor)
      return
    }
    const review = before.match(/^\/review\s+([^\n]*)$/i)
    if (review) {
      const value = `review ${review[1]}`.toLowerCase()
      if (!commands().some((cmd) => cmd.name.toLowerCase().startsWith(value))) return close()
      request()
      setQuery(value)
      setIndex(0)
      setSlashEnd(cursor)
      return
    }
    return close()
  }

  const select = (
    cmd: SlashCommandEntry,
    textarea: HTMLTextAreaElement,
    setText: (text: string) => void,
    onSelect?: () => void,
  ) => {
    const cursor = slashEnd() ?? textarea.selectionStart ?? 0
    // trailingText holds text after the slash command.
    // slashEnd is the cursor position from onInput when the slash pattern was matched.
    const trailingText = textarea.value.substring(cursor)

    if (cmd.action || cmd.select) {
      if (cmd.enabled && !cmd.enabled()) return
      textarea.value = trailingText
      setText(trailingText)
      textarea.setSelectionRange(0, 0)
      close()
      onSelect?.()
      ;(cmd.select ?? cmd.action)?.()
      return
    }
    const commandText = `/${cmd.name} `
    const updatedText = commandText + trailingText
    textarea.value = updatedText
    setText(updatedText)
    textarea.setSelectionRange(commandText.length, commandText.length)
    textarea.focus()
    if (cmd.nested) {
      setQuery(`${cmd.name} `)
      setIndex(0)
      setSlashEnd(commandText.length)
    }
    if (!cmd.nested) close()
    onSelect?.()
  }

  const onKeyDown = (
    e: KeyboardEvent,
    textarea: HTMLTextAreaElement | undefined,
    setText: (text: string) => void,
    onSelect?: () => void,
  ): boolean => {
    if (!show()) return false
    if (e.isComposing) return false

    const filtered = results()

    if (e.key === "ArrowDown") {
      e.preventDefault()
      setIndex((i) => Math.min(i + 1, filtered.length - 1))
      return true
    }
    if (e.key === "ArrowUp") {
      e.preventDefault()
      setIndex((i) => Math.max(i - 1, 0))
      return true
    }
    if (e.key === "Enter" || (e.key === "Tab" && !e.shiftKey)) {
      const cmd = filtered[index()]
      if (!cmd) return false
      e.preventDefault()
      if (textarea) select(cmd, textarea, setText, onSelect)
      return true
    }
    if (e.key === "Escape") {
      e.preventDefault()
      e.stopPropagation()
      close()
      return true
    }

    return false
  }

  return {
    results,
    index,
    show,
    commands,
    onInput,
    onKeyDown,
    select,
    setIndex,
    close,
  }
}
