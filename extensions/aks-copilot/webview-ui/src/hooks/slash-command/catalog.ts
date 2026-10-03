import type { Accessor } from "solid-js"
import type { SlashCommandEntry, VSCodeContext } from "./types"

/**
 * Build the built-in slash-command catalog, plus any caller-supplied extras.
 * Actions dispatch window events or post messages; `scope` is forwarded on the
 * picker-opening events so prompt-scoped selectors can filter by source.
 */
export function createCommandCatalog(
  vscode: VSCodeContext,
  sandbox: { action: () => void; enabled: Accessor<boolean> },
  extra?: SlashCommandEntry[],
  scope?: string,
): SlashCommandEntry[] {
  const open = (name: string) => {
    window.dispatchEvent(new CustomEvent(name, { detail: { source: scope } }))
  }

  const all: SlashCommandEntry[] = [
    {
      name: "new",
      description: "Start a new session",
      hints: ["clear"],
      action: () => {
        window.dispatchEvent(new CustomEvent("newTaskRequest"))
        window.postMessage({ type: "navigate", view: "newTask" }, window.origin)
      },
    },
    {
      name: "sessions",
      description: "Switch to another session",
      hints: ["resume", "continue", "history"],
      action: () => {
        window.postMessage({ type: "navigate", view: "history" }, window.origin)
      },
    },
    {
      name: "models",
      description: "Switch the AI model",
      hints: ["model"],
      action: () => {
        open("openModelPicker")
      },
    },
    {
      name: "agents",
      description: "Switch the agent mode",
      hints: ["modes"],
      action: () => {
        open("openModePicker")
      },
    },
    {
      name: "variant",
      description: "Switch the reasoning effort",
      hints: ["variants", "reasoning", "thinking"],
      action: () => {
        open("openVariantPicker")
      },
    },
    {
      name: "help",
      description: "Open help documentation",
      hints: [],
      action: () => {
        vscode.postMessage({ type: "openExternal", url: "https://kilo.ai/docs" })
      },
    },
    {
      name: "compact",
      description: "Summarize and compact the session",
      hints: ["smol", "condense"],
      action: () => {
        window.dispatchEvent(new CustomEvent("compactSession"))
      },
    },
    {
      name: "memory",
      description: "Manage project memory",
      hints: ["mem"],
      nested: true,
    },
    { name: "memory status", description: "Show project memory status", hints: [] },
    { name: "memory show", description: "Show stored project memory", hints: [] },
    { name: "memory on", description: "Enable project memory", hints: [] },
    { name: "memory off", description: "Disable project memory", hints: [] },
    { name: "memory inspect", description: "Reveal the project memory folder", hints: [] },
    { name: "memory rebuild", description: "Rebuild the memory index", hints: [] },
    { name: "memory remember", description: "Save a project memory note", hints: [] },
    { name: "memory correct", description: "Save a correction to project memory", hints: [] },
    { name: "memory forget", description: "Remove matching project memory", hints: [] },
    { name: "memory auto on", description: "Enable automatic memory saves", hints: [] },
    { name: "memory auto off", description: "Disable automatic memory saves", hints: [] },
    { name: "memory purge confirm", description: "Delete all project memory files", hints: [] },
    {
      name: "review",
      description: "Review code changes [uncommitted, staged, unpushed, branch, commit, pr]",
      hints: ["code-review", "diff"],
      nested: true,
    },
    {
      name: "review worktree",
      description: "Review committed and uncommitted worktree changes against its base",
      hints: [],
    },
    { name: "review uncommitted", description: "Review uncommitted changes (staged, unstaged, untracked)", hints: [] },
    { name: "review staged", description: "Review staged changes only", hints: [] },
    { name: "review unpushed", description: "Review local commits ahead of upstream", hints: [] },
    { name: "review branch", description: "Review current branch against base branch", hints: [] },
    {
      name: "review quick",
      description: "Fast single-pass review with minimal token usage",
      hints: ["--quick", "fast"],
    },
    {
      name: "export",
      description: "Export the current session transcript as Markdown",
      hints: ["markdown", "transcript"],
      action: () => {
        window.dispatchEvent(new CustomEvent("exportSessionTranscript"))
      },
    },
    {
      name: "settings",
      description: "Open settings",
      hints: [],
      action: () => {
        vscode.postMessage({ type: "openSettingsPanel" })
      },
    },
    {
      name: "remote",
      description: "Toggle remote control",
      hints: [],
      action: () => {
        vscode.postMessage({ type: "toggleRemote" })
      },
    },
    {
      name: "sandbox",
      description: "Toggle sandbox",
      hints: [],
      action: sandbox.action,
      enabled: sandbox.enabled,
    },
    {
      name: "reload",
      description: "Reload config, skills, agents, and commands from disk",
      hints: ["refresh"],
      action: () => {
        vscode.postMessage({ type: "reload" })
      },
    },
  ]
  all.push(...(extra ?? []))
  return all
}
