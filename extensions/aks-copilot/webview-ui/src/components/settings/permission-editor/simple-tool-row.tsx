import { Component } from "solid-js"

import { useLanguage } from "../../../context/language"
import type { PermissionLevel } from "../../../types/messages"
import { ActionSelect } from "./action-select"
import { toolTitle } from "./tool-defs"

export const SimpleToolRow: Component<{
  id: string
  descriptionKey: string
  level: PermissionLevel
  inherited?: boolean
  showDefaultLevel?: boolean
  onChange: (level: PermissionLevel) => void
  onInherit?: () => void
}> = (props) => {
  const language = useLanguage()
  return (
    <div
      style={{
        display: "flex",
        gap: "24px",
        "align-items": "flex-start",
        "justify-content": "space-between",
        padding: "12px 0",
        "border-bottom": "1px solid var(--border-weak-base)",
      }}
    >
      <div style={{ flex: 1, "min-width": 0 }}>
        <div style={{ "font-size": "var(--aks-copilot-font-size-13)", color: "var(--text-base, var(--vscode-foreground))" }}>
          {toolTitle(props.id)}
        </div>
        <div
          style={{
            "font-size": "var(--aks-copilot-font-size-12)",
            color: "var(--text-weak-base, var(--vscode-descriptionForeground))",
            "margin-top": "6px",
          }}
        >
          {language.t(props.descriptionKey)}
        </div>
      </div>
      <ActionSelect
        level={props.level}
        inherited={props.inherited}
        showDefaultLevel={props.showDefaultLevel}
        onChange={props.onChange}
        onInherit={props.onInherit}
      />
    </div>
  )
}
