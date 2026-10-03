import { createSignal, createMemo, createEffect, onCleanup } from "solid-js"
import { useDialog } from "@aks-copilot/ui/context/dialog"

import { useConfig } from "../../../context/config"
import { useSession } from "../../../context/session"
import { useLanguage } from "../../../context/language"
import { useVSCode } from "../../../context/vscode"

export type SubtabId = "agents" | "mcpServers" | "rules" | "workflows" | "skills"

interface SelectOption {
  value: string
  label: string
}

export const subtabs: Array<{ id: SubtabId; labelKey: string }> = [
  { id: "agents", labelKey: "settings.agentBehaviour.subtab.agents" },
  { id: "mcpServers", labelKey: "settings.agentBehaviour.subtab.mcpServers" },
  { id: "rules", labelKey: "settings.agentBehaviour.subtab.rules" },
  { id: "workflows", labelKey: "settings.agentBehaviour.subtab.workflows" },
  { id: "skills", labelKey: "settings.agentBehaviour.subtab.skills" },
]

// View states for the agents subtab
export type AgentView = "list" | "create" | "edit"

/** Shared state and handlers for the agent behaviour settings tab. */
export function useAgentBehaviour() {
  const language = useLanguage()
  const { config, collections, settings, updateConfig, updateGlobalConfig, updateProjectConfig, updateSetting } =
    useConfig()
  const session = useSession()
  const dialog = useDialog()
  const vscode = useVSCode()
  const [activeSubtab, setActiveSubtab] = createSignal<SubtabId>("agents")
  const [newSkillPath, setNewSkillPath] = createSignal("")
  const [newSkillUrl, setNewSkillUrl] = createSignal("")
  const [newInstruction, setNewInstruction] = createSignal("")
  const [claudeCompat, setClaudeCompat] = createSignal(false)
  const browse = () => vscode.postMessage({ type: "openMarketplacePanel" })

  // Load the VS Code setting for Claude Code compatibility
  vscode.postMessage({ type: "requestClaudeCompatSetting" })
  const unsubClaudeCompat = vscode.onMessage((msg) => {
    if (msg.type === "claudeCompatSettingLoaded") {
      setClaudeCompat(msg.enabled)
    }
  })
  onCleanup(unsubClaudeCompat)

  // Agent view state
  const [agentView, setAgentView] = createSignal<AgentView>("list")
  const [editingAgent, setEditingAgent] = createSignal<string>("")

  // MCP view state
  const [editingMcp, setEditingMcp] = createSignal<string>("")

  // Fetch skills whenever the skills subtab becomes active
  createEffect(() => {
    if (activeSubtab() === "skills") {
      session.refreshSkills()
    }
  })

  const agentNames = createMemo(() => {
    // Exclude server-side hidden internal modes (compaction, title, summary)
    // from the list. Config-only agents are still added below.
    const names = session
      .allAgents()
      .filter((a) => !a.hidden)
      .map((a) => a.name)
    // Also include any agents from config that might not be in the agent list
    const agents = Object.keys(config().agent ?? {})
    for (const name of agents) {
      if (!names.includes(name)) {
        names.push(name)
      }
    }
    return names.sort()
  })

  // Default-agent picker must only show visible primary agents (not subagents
  // or hidden modes) since the CLI rejects those as default_agent values.
  const defaultAgentOptions = createMemo<SelectOption[]>(() => {
    const visible = session.agents().map((a) => a.name)
    return [
      { value: "", label: language.t("common.default") },
      ...visible.map((name) => ({ value: name, label: name })),
    ]
  })

  const instructions = () => config().instructions ?? []

  const addInstruction = () => {
    const value = newInstruction().trim()
    if (!value) {
      return
    }
    const current = [...instructions()]
    if (!current.includes(value)) {
      current.push(value)
      updateConfig({ instructions: current })
    }
    setNewInstruction("")
  }

  const removeInstruction = (index: number) => {
    const current = [...instructions()]
    current.splice(index, 1)
    updateConfig({ instructions: current })
  }

  const skillPaths = () => config().skills?.paths ?? []
  const skillUrls = () => config().skills?.urls ?? []

  const addSkillPath = () => {
    const value = newSkillPath().trim()
    if (!value) {
      return
    }
    const current = [...skillPaths()]
    if (!current.includes(value)) {
      current.push(value)
      updateConfig({ skills: { ...config().skills, paths: current } })
    }
    setNewSkillPath("")
  }

  const removeSkillPath = (index: number) => {
    const current = [...skillPaths()]
    current.splice(index, 1)
    updateConfig({ skills: { ...config().skills, paths: current } })
  }

  const addSkillUrl = () => {
    const value = newSkillUrl().trim()
    if (!value) {
      return
    }
    const current = [...skillUrls()]
    if (!current.includes(value)) {
      current.push(value)
      updateConfig({ skills: { ...config().skills, urls: current } })
    }
    setNewSkillUrl("")
  }

  const removeSkillUrl = (index: number) => {
    const current = [...skillUrls()]
    current.splice(index, 1)
    updateConfig({ skills: { ...config().skills, urls: current } })
  }

  const startEdit = (name: string) => {
    setEditingAgent(name)
    setAgentView("edit")
  }

  const back = () => {
    setAgentView("list")
    setEditingAgent("")
  }

  return {
    language,
    config,
    collections,
    settings,
    updateConfig,
    updateGlobalConfig,
    updateProjectConfig,
    updateSetting,
    session,
    dialog,
    vscode,
    browse,
    activeSubtab,
    setActiveSubtab,
    agentView,
    setAgentView,
    editingAgent,
    setEditingAgent,
    editingMcp,
    setEditingMcp,
    agentNames,
    defaultAgentOptions,
    instructions,
    addInstruction,
    removeInstruction,
    newInstruction,
    setNewInstruction,
    skillPaths,
    skillUrls,
    addSkillPath,
    removeSkillPath,
    addSkillUrl,
    removeSkillUrl,
    newSkillPath,
    setNewSkillPath,
    newSkillUrl,
    setNewSkillUrl,
    claudeCompat,
    setClaudeCompat,
    startEdit,
    back,
  }
}

export type AgentBehaviourContext = ReturnType<typeof useAgentBehaviour>
