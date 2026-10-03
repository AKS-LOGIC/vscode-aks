import { For, Show } from "solid-js"
import { Button } from "@aks-copilot/ui/button"
import { IconButton } from "@aks-copilot/ui/icon-button"
import { Switch } from "@aks-copilot/ui/switch"

import type { McpConfig } from "../../../types/messages"
import { mcpConfigScope, mcpEnabledPatch } from "../agent-behaviour-patches"
import type { AgentBehaviourContext } from "./use-agent-behaviour"

export function McpEntryRow(props: {
  ctx: AgentBehaviourContext
  name: string
  mcp: McpConfig
  index: number
  total: number
  open: boolean
  onToggle: () => void
  onEdit: () => void
  onRemove: () => void
}) {
  const { language, session, collections, updateGlobalConfig, updateProjectConfig } = props.ctx
  const name = props.name
  const mcp = props.mcp

  const env = () => Object.entries(mcp.environment ?? mcp.env ?? {})
  const error = () => {
    const s = session.mcpStatus()[name]
    if (s?.status === "failed") return s.error
    if (s?.status === "needs_client_registration") return s.error
    return undefined
  }

  const statusColor = () => {
    const s = session.mcpStatus()[name]?.status
    if (s === "connected") return "var(--vscode-testing-iconPassed, #4caf50)"
    if (s === "failed") return "var(--vscode-testing-iconFailed, #f44336)"
    if (s === "needs_auth" || s === "needs_client_registration")
      return "var(--vscode-editorWarning-foreground, #ff9800)"
    if (s === "disabled") return "var(--vscode-disabledForeground, #888)"
    return "var(--vscode-disabledForeground, #888)"
  }

  const statusLabel = () => {
    const s = session.mcpStatus()[name]?.status
    if (!s) return ""
    const key = {
      connected: "mcp.status.connected",
      failed: "mcp.status.failed",
      needs_auth: "mcp.status.needs_auth",
      disabled: "mcp.status.disabled",
      needs_client_registration: "mcp.status.needs_registration",
    }[s]
    return key ? language.t(key) : s
  }

  const isConnected = () => session.mcpStatus()[name]?.status === "connected"

  return (
    <div
      style={{
        "border-bottom": props.index < props.total - 1 ? "1px solid var(--border-weak-base)" : "none",
      }}
    >
      {/* Header row */}
      <div
        style={{
          display: "flex",
          "align-items": "center",
          "justify-content": "space-between",
          padding: "8px 0",
          cursor: "pointer",
        }}
        onClick={props.onToggle}
      >
        <div style={{ display: "flex", "align-items": "center", gap: "6px", flex: 1, "min-width": 0 }}>
          <IconButton
            size="small"
            variant="ghost"
            icon={props.open ? "chevron-down" : "chevron-right"}
            onClick={(e: MouseEvent) => {
              e.stopPropagation()
              props.onToggle()
            }}
          />
          {/* Status dot */}
          <div
            style={{
              width: "6px",
              height: "6px",
              "border-radius": "50%",
              "background-color": statusColor(),
              "flex-shrink": "0",
            }}
          />
          <div style={{ "font-weight": "500" }}>{name}</div>
          <span
            style={{
              "font-size": "var(--aks-copilot-font-size-10)",
              color: "var(--text-weak-base, var(--vscode-descriptionForeground))",
            }}
          >
            {statusLabel() || (mcp.url ? "remote" : "stdio")}
          </span>
        </div>
        <div style={{ display: "flex", gap: "4px", "align-items": "center" }}>
          <Show when={session.mcpStatus()[name]?.status === "needs_auth"}>
            <div onClick={(e: MouseEvent) => e.stopPropagation()}>
              <Button
                variant="secondary"
                size="small"
                disabled={session.mcpLoading() === name}
                onClick={() => session.authenticateMcp(name)}
              >
                {language.t("common.signIn")}
              </Button>
            </div>
          </Show>
          <div onClick={(e: MouseEvent) => e.stopPropagation()}>
            <Switch
              checked={isConnected()}
              disabled={session.mcpLoading() === name}
              onChange={(enabled: boolean) => {
                const scope = mcpConfigScope(name, collections())
                if (scope) {
                  const update = scope === "project" ? updateProjectConfig : updateGlobalConfig
                  update(mcpEnabledPatch(name, enabled))
                }
                if (!enabled) {
                  session.disconnectMcp(name)
                  return
                }
                session.connectMcp(name)
              }}
              hideLabel
            >
              {name}
            </Switch>
          </div>
          <IconButton
            size="small"
            variant="ghost"
            icon="close"
            onClick={(e: MouseEvent) => {
              e.stopPropagation()
              props.onRemove()
            }}
          />
          <IconButton
            size="small"
            variant="ghost"
            icon="chevron-right"
            onClick={(e: MouseEvent) => {
              e.stopPropagation()
              props.onEdit()
            }}
          />
        </div>
      </div>

      {/* Error message */}
      <Show when={error()}>
        <div
          style={{
            "padding-left": "28px",
            "padding-bottom": "4px",
            "font-size": "var(--aks-copilot-font-size-11)",
            color: "var(--vscode-errorForeground)",
          }}
        >
          {error()}
        </div>
      </Show>

      {/* Expandable detail */}
      <Show when={props.open}>
        <div
          style={{
            "padding-left": "28px",
            "padding-bottom": "8px",
            "font-size": "var(--aks-copilot-font-size-12)",
            color: "var(--text-weak-base, var(--vscode-descriptionForeground))",
          }}
        >
          <Show when={mcp.command}>
            <div style={{ "margin-bottom": "4px" }}>
              <span style={{ "font-weight": "500" }}>
                {language.t("settings.agentBehaviour.mcpDetail.command")}:{" "}
              </span>
              <span style={{ "font-family": "var(--vscode-editor-font-family, monospace)" }}>
                {Array.isArray(mcp.command) ? mcp.command[0] : mcp.command}
              </span>
            </div>
            <Show
              when={
                (Array.isArray(mcp.command) && mcp.command.length > 1) ||
                (!Array.isArray(mcp.command) && mcp.args && mcp.args.length > 0)
              }
            >
              <div style={{ "margin-bottom": "4px" }}>
                <span style={{ "font-weight": "500" }}>
                  {language.t("settings.agentBehaviour.mcpDetail.args")}:{" "}
                </span>
                <span style={{ "font-family": "var(--vscode-editor-font-family, monospace)" }}>
                  {Array.isArray(mcp.command) ? (mcp.command as string[]).slice(1).join(" ") : (mcp.args ?? []).join(" ")}
                </span>
              </div>
            </Show>
          </Show>
          <Show when={mcp.url}>
            <div style={{ "margin-bottom": "4px" }}>
              <span style={{ "font-weight": "500" }}>URL: </span>
              <span style={{ "font-family": "var(--vscode-editor-font-family, monospace)" }}>{mcp.url}</span>
            </div>
          </Show>
          <Show when={env().length > 0}>
            <div style={{ "margin-bottom": "4px" }}>
              <span style={{ "font-weight": "500" }}>{language.t("settings.agentBehaviour.mcpDetail.env")}:</span>
            </div>
            <For each={env()}>
              {([key, val]) => (
                <div
                  style={{
                    "padding-left": "8px",
                    "font-family": "var(--vscode-editor-font-family, monospace)",
                  }}
                >
                  {key}={val}
                </div>
              )}
            </For>
          </Show>
        </div>
      </Show>
    </div>
  )
}
