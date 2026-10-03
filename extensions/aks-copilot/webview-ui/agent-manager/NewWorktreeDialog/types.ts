import type { AgentProjectSnapshot } from "../../src/types/messages"
import type { WorktreeReference } from "../../src/hooks/file-mention-utils"
import type { ModeRouter } from "../mode-router"

export type VersionCount = 1 | 2 | 3 | 4
export const VERSION_OPTIONS: VersionCount[] = [1, 2, 3, 4]

// Local dialog actions offered by the prompt slash menu. Server commands
// (custom commands, skills, MCP prompts, /goal) are always offered; the
// exclude set hides the session/global/navigation commands that do not apply
// to creating a worktree.
export const WORKTREE_PROMPT_COMMANDS = new Set(["models", "agents", "variant", "sandbox", "project"])
export const WORKTREE_PROMPT_HIDDEN = ["init", "review", "resume-claude", "resume-codex"]
export const WORKTREE_PROMPT_SCOPE = "agent-manager-worktree-prompt"
// The `@model` entry opens the shared model selector through its programmatic
// open event, keyed to this prompt scope so the footer model selector and slash
// commands are unaffected.
export const WORKTREE_MENTION_MODEL_TRIGGER = "agent-manager-worktree-mention-model"

export type DialogTab = "new" | "import"
export type Model = { providerID: string; modelID: string }

export type DialogSelections = {
  agent?: string
  model?: Model
  variant?: string
  sandbox?: boolean
}

export type NewWorktreeProps = {
  onClose: () => void
  defaultBase?: (projectId: string) => string | undefined
  projectId?: string
  projects?: () => AgentProjectSnapshot[]
  activeProjectId?: string
  onCreate?: (projectId: string) => void
  worktrees?: () => WorktreeReference[]
  mode: ModeRouter
}

export function readDialogSelections(value: unknown): DialogSelections {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {}
  const data = value as Record<string, unknown>
  const raw = data.model
  const model = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : undefined

  return {
    agent: typeof data.agent === "string" ? data.agent : undefined,
    model:
      typeof model?.providerID === "string" && typeof model.modelID === "string"
        ? { providerID: model.providerID, modelID: model.modelID }
        : undefined,
    variant: typeof data.variant === "string" ? data.variant : undefined,
    sandbox: typeof data.sandbox === "boolean" ? data.sandbox : undefined,
  }
}

export function restoreAgent(value: string | undefined, list: Array<{ name: string }>, base: string): string {
  if (!value) return base
  if (list.length === 0) return value
  return list.some((item) => item.name === value) ? value : base
}

export const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.userAgent)
