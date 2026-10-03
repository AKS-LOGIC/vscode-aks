/**
 * Agents/modes, skills, and MCP runtime status: signals are owned by
 * `session-state.ts`; this module owns the handlers and subscriptions.
 */
import { batch, createMemo, onCleanup } from "solid-js"
import { produce } from "solid-js/store"
import { createDraftAgentSeed } from "../session-agent"
import type { AgentInfo, ExtensionMessage, SkillInfo } from "../../types/messages"
import type { SessionRuntime, SessionRuntimeDeps } from "./runtime"

export function createSessionAgents(rt: SessionRuntime, deps: SessionRuntimeDeps) {
  const { post, onMessage, isConnected } = deps
  const {
    agents,
    setAgents,
    allAgents,
    setAllAgents,
    defaultAgent,
    setDefaultAgent,
    pendingAgentSelection,
    setPendingAgentSelection,
    skills,
    setSkills,
    mcpStatus,
    setMcpStatus,
    mcpLoading,
    setMcpLoading,
    store,
    setStore,
    currentSessionID,
    submissionMap,
  } = rt

  const removeAgent = (name: string) => {
    setAgents((prev: AgentInfo[]) => prev.filter((a) => a.name !== name))

    // Clear stale selections so selectedAgentName() falls back to the default
    if (pendingAgentSelection() === name) {
      setPendingAgentSelection(null)
    }
    setStore(
      "agentSelections",
      produce((selections: Record<string, string>) => {
        for (const sid of Object.keys(selections)) {
          if (selections[sid] === name) delete selections[sid]
        }
      }),
    )

    post({ type: "removeAgent", name })
  }

  const removeMcp = (name: string) => {
    post({ type: "removeMcp", name })
  }

  const connectMcp = (name: string) => {
    if (mcpLoading()) return
    if (!isConnected()) return
    setMcpLoading(name)
    post({ type: "connectMcp", name })
  }

  const disconnectMcp = (name: string) => {
    if (mcpLoading()) return
    if (!isConnected()) return
    setMcpLoading(name)
    post({ type: "disconnectMcp", name })
  }

  const authenticateMcp = (name: string) => {
    if (mcpLoading()) return
    if (!isConnected()) return
    setMcpLoading(name)
    post({ type: "authenticateMcp", name })
  }

  // Per-session agent selection
  const selectedAgentName = createMemo<string>(() => {
    const sessionID = currentSessionID()
    if (sessionID) {
      return store.agentSelections[sessionID] ?? defaultAgent()
    }
    return pendingAgentSelection() ?? defaultAgent()
  })

  function agentForScope(sessionID?: string) {
    if (sessionID) return store.agentSelections[sessionID] ?? defaultAgent()
    return selectedAgentName()
  }
  const agentDrafts = createDraftAgentSeed({
    selections: () => store.agentSelections,
    pending: pendingAgentSelection,
    active: (draft: string) => !!submissionMap[draft],
    set: (draft: string, agent: string) => setStore("agentSelections", draft, agent),
    drop: (draft: string) =>
      setStore(
        "agentSelections",
        produce((agents: Record<string, string>) => void delete agents[draft]),
      ),
  })
  const agentNames = createMemo(() => new Set(agents().map((agent: AgentInfo) => agent.name)))

  // Handle agentsLoaded immediately (not in onMount) so we never miss
  // the initial push that arrives before the DOM mounts. This mirrors the
  // pattern used by ProviderProvider for providersLoaded.
  const unsubAgents = onMessage((message: ExtensionMessage) => {
    if (message.type !== "agentsLoaded") {
      return
    }
    setAgents(message.agents)
    setAllAgents(message.allAgents ?? message.agents)
    setDefaultAgent(message.defaultAgent)

    const names = new Set(message.agents.map((a: AgentInfo) => a.name))

    // Reset pending selection if the agent no longer exists (e.g. after org switch)
    const pending = pendingAgentSelection()
    if (!pending || !names.has(pending)) {
      setPendingAgentSelection(message.defaultAgent)
    }

    // Clear per-session selections that reference a mode no longer available
    setStore(
      "agentSelections",
      produce((selections: Record<string, string>) => {
        for (const sid of Object.keys(selections)) {
          if (selections[sid] && !names.has(selections[sid]!)) delete selections[sid]
        }
      }),
    )

    // Rescan already-loaded message history so sessions whose messagesLoaded
    // arrived before agentsLoaded (and therefore got no agent selection) are
    // backfilled now that we know the valid agent names.
    batch(() => {
      for (const [sid, msgs] of Object.entries(store.messages)) {
        rt.recoverPrefs(sid, msgs, names)
      }
    })
  })

  // Request agents immediately; if the extension's httpClient is not yet ready,
  // extensionDataReady will fire once initialization completes and we retry once.
  post({ type: "requestAgents" })

  // Skills loaded from the CLI backend
  const unsubSkills = onMessage((message: ExtensionMessage) => {
    if (message.type === "skillsLoaded") {
      setSkills(message.skills)
    }
  })

  const refreshSkills = () => {
    post({ type: "requestSkills" })
  }

  const removeSkill = (location: string) => {
    setSkills((prev: SkillInfo[]) => prev.filter((s) => s.location !== location))
    post({ type: "removeSkill", location })
  }

  // MCP status loaded from CLI backend
  const unsubMcpStatus = onMessage((message: ExtensionMessage) => {
    if (message.type === "mcpStatusLoaded") {
      setMcpStatus(message.status)
      setMcpLoading(null)
    }
  })

  // Request MCP status immediately; retry once on extensionDataReady if still missing.
  post({ type: "requestMcpStatus" })

  const fallback = setTimeout(() => {
    if (agents().length === 0) post({ type: "requestAgents" })
    if (Object.keys(mcpStatus()).length === 0) post({ type: "requestMcpStatus" })
  }, 3000)

  const unsubReady = onMessage((message: ExtensionMessage) => {
    if (message.type !== "extensionDataReady") return
    unsubReady()
    clearTimeout(fallback)
    rt.retryPreferences()
    if (agents().length === 0) post({ type: "requestAgents" })
    if (Object.keys(mcpStatus()).length === 0) post({ type: "requestMcpStatus" })
  })

  onCleanup(() => {
    unsubAgents()
    unsubSkills()
    unsubMcpStatus()
    unsubReady()
    clearTimeout(fallback)
  })

  return {
    removeAgent,
    removeMcp,
    connectMcp,
    disconnectMcp,
    authenticateMcp,
    selectedAgentName,
    agentForScope,
    agentDrafts,
    agentNames,
    refreshSkills,
    removeSkill,
  }
}
