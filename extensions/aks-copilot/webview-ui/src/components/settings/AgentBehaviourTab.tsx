import { Component, For } from "solid-js"

import WorkflowsTab from "./agent-behaviour/WorkflowsTab"
import { AgentsSubtab } from "./agent-behaviour/agents-subtab"
import { McpSubtab } from "./agent-behaviour/mcp-subtab"
import { SkillsSubtab } from "./agent-behaviour/skills-subtab"
import { RulesSubtab } from "./agent-behaviour/rules-subtab"
import { subtabs, useAgentBehaviour } from "./agent-behaviour/use-agent-behaviour"

const AgentBehaviourTab: Component = () => {
  const ctx = useAgentBehaviour()
  const { language, activeSubtab, setActiveSubtab, setAgentView, setEditingAgent, setEditingMcp } = ctx

  const renderSubtabContent = () => {
    switch (activeSubtab()) {
      case "agents":
        return <AgentsSubtab ctx={ctx} />
      case "mcpServers":
        return <McpSubtab ctx={ctx} />
      case "rules":
        return <RulesSubtab ctx={ctx} />
      case "workflows":
        return <WorkflowsTab />
      case "skills":
        return <SkillsSubtab ctx={ctx} />
      default:
        return null
    }
  }

  return (
    <div>
      {/* Horizontal subtab bar */}
      <div
        style={{
          display: "flex",
          gap: "0",
          "border-bottom": "1px solid var(--vscode-panel-border)",
          "margin-bottom": "16px",
        }}
      >
        <For each={subtabs}>
          {(subtab) => (
            <button
              onClick={() => {
                setActiveSubtab(subtab.id)
                // Reset views when switching subtabs
                if (subtab.id === "agents") {
                  setAgentView("list")
                  setEditingAgent("")
                }
                setEditingMcp("")
              }}
              style={{
                padding: "8px 16px",
                border: "none",
                background: "transparent",
                color:
                  activeSubtab() === subtab.id ? "var(--vscode-foreground)" : "var(--vscode-descriptionForeground)",
                "font-size": "var(--aks-copilot-font-size-13)",
                "font-family": "var(--vscode-font-family)",
                cursor: "pointer",
                "border-bottom":
                  activeSubtab() === subtab.id ? "2px solid var(--vscode-foreground)" : "2px solid transparent",
                "margin-bottom": "-1px",
              }}
              onMouseEnter={(e) => {
                if (activeSubtab() !== subtab.id) {
                  e.currentTarget.style.color = "var(--vscode-foreground)"
                }
              }}
              onMouseLeave={(e) => {
                if (activeSubtab() !== subtab.id) {
                  e.currentTarget.style.color = "var(--vscode-descriptionForeground)"
                }
              }}
            >
              {language.t(subtab.labelKey)}
            </button>
          )}
        </For>
      </div>

      {/* Subtab content */}
      {renderSubtabContent()}
    </div>
  )
}

export default AgentBehaviourTab
