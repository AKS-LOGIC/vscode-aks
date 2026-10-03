import { createSignal, For, Show } from "solid-js"
import { Button } from "@aks-copilot/ui/button"
import { Card } from "@aks-copilot/ui/card"
import { Dialog } from "@aks-copilot/ui/dialog"

import McpEditView from "../McpEditView"
import type { AgentBehaviourContext } from "./use-agent-behaviour"
import { McpEntryRow } from "./mcp-entry-row"

/** MCP servers subtab. */
export function McpSubtab(props: { ctx: AgentBehaviourContext }) {
  const { language, config, session, dialog, browse, editingMcp, setEditingMcp } = props.ctx
  const mcpEntries = () => Object.entries(config().mcp ?? {})
  const [expanded, setExpanded] = createSignal<Record<string, boolean>>({})

  const toggle = (name: string) => {
    setExpanded((prev) => ({ ...prev, [name]: !prev[name] }))
  }

  const confirmRemoveMcp = (name: string) => {
    dialog.show(() => (
      <Dialog title={language.t("settings.agentBehaviour.removeMcp.title")} fit>
        <div class="dialog-confirm-body">
          <span>{language.t("settings.agentBehaviour.removeMcp.confirm", { name })}</span>
          <div class="dialog-confirm-actions">
            <Button variant="ghost" size="large" onClick={() => dialog.close()}>
              {language.t("common.cancel")}
            </Button>
            <Button
              variant="primary"
              size="large"
              onClick={() => {
                dialog.close()
                setTimeout(() => session.removeMcp(name), 150)
              }}
            >
              {language.t("settings.agentBehaviour.removeMcp.button")}
            </Button>
          </div>
        </div>
      </Dialog>
    ))
  }

  if (editingMcp()) {
    return (
      <McpEditView
        name={editingMcp()}
        onBack={() => setEditingMcp("")}
        onRemove={(name) => {
          confirmRemoveMcp(name)
          setEditingMcp("")
        }}
      />
    )
  }

  return (
    <div>
      <div
        style={{
          display: "flex",
          "align-items": "center",
          "justify-content": "flex-end",
          "margin-bottom": "8px",
        }}
      >
        <Button variant="secondary" size="small" onClick={browse}>
          {language.t("settings.agentBehaviour.mcpBrowseMarketplace")}
        </Button>
      </div>
      <Show
        when={mcpEntries().length > 0}
        fallback={
          <Card>
            <div
              style={{
                "font-size": "var(--aks-copilot-font-size-12)",
                color: "var(--text-weak-base, var(--vscode-descriptionForeground))",
              }}
            >
              {language.t("settings.agentBehaviour.mcpEmpty")}
            </div>
          </Card>
        }
      >
        <Card>
          <For each={mcpEntries()}>
            {([name, mcp], index) => (
              <McpEntryRow
                ctx={props.ctx}
                name={name}
                mcp={mcp}
                index={index()}
                total={mcpEntries().length}
                open={expanded()[name] ?? false}
                onToggle={() => toggle(name)}
                onEdit={() => setEditingMcp(name)}
                onRemove={() => confirmRemoveMcp(name)}
              />
            )}
          </For>
        </Card>
      </Show>
    </div>
  )
}
