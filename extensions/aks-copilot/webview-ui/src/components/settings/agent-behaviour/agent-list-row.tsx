import { Show } from "solid-js"
import { IconButton } from "@aks-copilot/ui/icon-button"

import type { AgentInfo } from "../../../types/messages"
import { removable } from "../agent-behaviour-patches"
import type { AgentBehaviourContext } from "./use-agent-behaviour"

export function AgentListRow(props: {
  ctx: AgentBehaviourContext
  name: string
  index: number
  total: number
  onStartEdit: (name: string) => void
  onRemove: (agent: AgentInfo) => void
}) {
  const { language, session, config } = props.ctx
  const name = props.name

  const agent = () => session.allAgents().find((a) => a.name === name)
  const isCustom = () => !agent()?.native
  const allowed = () => removable(agent())
  const agentCfg = () => config().agent?.[name] ?? {}
  const disabled = () => agentCfg().disable ?? false
  const hidden = () => agentCfg().hidden ?? false
  const deprecated = () => agent()?.deprecated ?? false

  return (
    <div
      style={{
        display: "flex",
        "align-items": "center",
        "justify-content": "space-between",
        padding: "8px 4px",
        "border-bottom": props.index < props.total - 1 ? "1px solid var(--border-weak-base)" : "none",
        "border-radius": "4px",
        cursor: "pointer",
        opacity: disabled() ? "0.5" : "1",
      }}
      onClick={() => props.onStartEdit(name)}
      onMouseEnter={(e) => {
        e.currentTarget.style.background = "var(--bg-hover-base, var(--vscode-list-hoverBackground))"
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.background = "transparent"
      }}
    >
      <div style={{ flex: 1, "min-width": 0 }}>
        <div style={{ display: "flex", "align-items": "center", gap: "6px" }}>
          <div style={{ "font-weight": "500", "font-size": "var(--aks-copilot-font-size-13)" }}>{name}</div>
          <Show when={isCustom()}>
            <span
              style={{
                "font-size": "var(--aks-copilot-font-size-10)",
                padding: "1px 5px",
                "border-radius": "3px",
                background: "var(--bg-subtle-base, var(--vscode-badge-background))",
                color: "var(--text-weak-base, var(--vscode-badge-foreground))",
              }}
            >
              custom
            </span>
          </Show>
          <Show when={agent()?.mode === "subagent"}>
            <span
              style={{
                "font-size": "var(--aks-copilot-font-size-10)",
                padding: "1px 5px",
                "border-radius": "3px",
                background: "var(--bg-subtle-base, var(--vscode-badge-background))",
                color: "var(--text-weak-base, var(--vscode-badge-foreground))",
              }}
            >
              {language.t("settings.agentBehaviour.badge.subagent")}
            </span>
          </Show>
          <Show when={hidden()}>
            <span
              style={{
                "font-size": "var(--aks-copilot-font-size-10)",
                padding: "1px 5px",
                "border-radius": "3px",
                background: "var(--bg-subtle-base, var(--vscode-badge-background))",
                color: "var(--text-weak-base, var(--vscode-badge-foreground))",
              }}
            >
              {language.t("settings.agentBehaviour.badge.hidden")}
            </span>
          </Show>
          <Show when={disabled()}>
            <span
              style={{
                "font-size": "var(--aks-copilot-font-size-10)",
                padding: "1px 5px",
                "border-radius": "3px",
                background: "var(--vscode-errorForeground, #f44)",
                color: "var(--vscode-errorForeground-foreground, #fff)",
              }}
            >
              {language.t("settings.agentBehaviour.badge.disabled")}
            </span>
          </Show>
          <Show when={deprecated()}>
            <span
              style={{
                "font-size": "var(--aks-copilot-font-size-10)",
                padding: "1px 5px",
                "border-radius": "3px",
                background: "var(--vscode-editorWarning-foreground, #cca700)",
                color: "var(--vscode-editorWarning-foreground-text, #1e1e1e)",
              }}
            >
              {language.t("settings.agentBehaviour.badge.deprecated")}
            </span>
          </Show>
        </div>
        <Show when={agent()?.description}>
          <div
            style={{
              "font-size": "var(--aks-copilot-font-size-11)",
              color: "var(--text-weak-base, var(--vscode-descriptionForeground))",
              "margin-top": "2px",
              overflow: "hidden",
              "text-overflow": "ellipsis",
              "white-space": "nowrap",
            }}
          >
            {agent()!.description}
          </div>
        </Show>
      </div>
      <div style={{ display: "flex", "align-items": "center", gap: "4px" }}>
        <Show when={allowed()}>
          <IconButton
            size="small"
            variant="ghost"
            icon="close"
            onClick={(e: MouseEvent) => {
              e.stopPropagation()
              const a = agent()
              if (a) props.onRemove(a)
            }}
          />
        </Show>
        <IconButton size="small" variant="ghost" icon="chevron-right" />
      </div>
    </div>
  )
}
