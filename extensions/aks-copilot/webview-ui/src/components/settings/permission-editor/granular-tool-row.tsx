import { Component, For, Show, createEffect, createMemo, createSignal } from "solid-js"
import { Icon } from "@aks-copilot/ui/icon"
import { IconButton } from "@aks-copilot/ui/icon-button"

import { useLanguage } from "../../../context/language"
import type { PermissionLevel, PermissionRule } from "../../../types/messages"
import { permissionExceptions } from "../permission-utils"
import { ActionSelect } from "./action-select"
import { toolTitle, type GranularToolDef } from "./tool-defs"

export const GranularToolRow: Component<{
  tool: GranularToolDef
  rule: PermissionRule | undefined
  fallback: PermissionLevel
  inherited?: boolean
  allowInherit?: boolean
  showDefaultLevel?: boolean
  onWildcardChange: (level: PermissionLevel) => void
  onWildcardInherit: () => void
  onExceptionChange: (pattern: string, level: PermissionLevel) => void
  onExceptionAdd: (pattern: string) => void
  onExceptionRemove: (pattern: string) => void
}> = (props) => {
  const language = useLanguage()
  const [adding, setAdding] = createSignal(false)
  const [input, setInput] = createSignal("")
  const [override, setOverride] = createSignal<boolean | null>(null)
  let ref: HTMLInputElement | undefined

  createEffect(() => {
    if (adding()) ref?.focus()
  })

  const excs = createMemo(() => permissionExceptions(props.rule))
  const expanded = createMemo(() => override() ?? excs().length <= 5)
  const toggle = () => setOverride(!expanded())
  const submit = () => {
    const val = input().trim()
    if (val) {
      props.onExceptionAdd(val)
      setInput("")
    }
    setAdding(false)
  }

  const cancel = () => {
    setInput("")
    setAdding(false)
  }

  return (
    <div style={{ padding: "12px 0", "border-bottom": "1px solid var(--border-weak-base)" }}>
      <div style={{ display: "flex", gap: "24px", "align-items": "flex-start", "justify-content": "space-between" }}>
        <div style={{ flex: 1, "min-width": 0 }}>
          <div style={{ "font-size": "var(--aks-copilot-font-size-13)", color: "var(--text-base, var(--vscode-foreground))" }}>
            {toolTitle(props.tool.id)}
          </div>
          <div
            style={{
              "font-size": "var(--aks-copilot-font-size-12)",
              color: "var(--text-weak-base, var(--vscode-descriptionForeground))",
              "margin-top": "6px",
            }}
          >
            {language.t(props.tool.descriptionKey)}
          </div>
        </div>
      </div>

      <div
        style={{
          display: "flex",
          gap: "24px",
          "align-items": "center",
          "justify-content": "space-between",
          padding: "8px 0",
        }}
      >
        <div style={{ flex: 1, "min-width": 0 }}>
          <div style={{ "font-size": "var(--aks-copilot-font-size-12)", color: "var(--text-base, #ccc)" }}>
            {language.t(props.tool.granular.wildcardKey)}
          </div>
        </div>
        <ActionSelect
          level={props.fallback}
          inherited={props.inherited}
          showDefaultLevel={props.showDefaultLevel}
          onChange={props.onWildcardChange}
          onInherit={props.allowInherit ? props.onWildcardInherit : undefined}
        />
      </div>

      <Show when={excs().length > 0}>
        <div style={{ "margin-top": "4px" }}>
          <button
            type="button"
            onClick={toggle}
            style={{
              display: "flex",
              "align-items": "center",
              gap: "4px",
              padding: "0",
              background: "none",
              border: "none",
              cursor: "pointer",
              "font-size": "var(--aks-copilot-font-size-12)",
              color: "var(--text-weak-base, var(--vscode-descriptionForeground))",
              "margin-bottom": "4px",
              "font-family": "inherit",
            }}
            aria-expanded={expanded()}
          >
            <span
              style={{
                display: "inline-flex",
                "align-items": "center",
                transition: "transform 0.15s ease",
                transform: expanded() ? "rotate(90deg)" : "rotate(0deg)",
              }}
            >
              <Icon name="chevron-right" size="small" />
            </span>
            <span>
              {language.t("settings.autoApprove.exceptions")} ({excs().length})
            </span>
          </button>
          <Show when={expanded()}>
            <For each={excs()}>
              {(exc) => (
                <div
                  style={{
                    display: "flex",
                    gap: "8px",
                    "align-items": "center",
                    padding: "4px 0",
                    "padding-left": "12px",
                    "border-top": "1px solid var(--border-weak-base)",
                  }}
                >
                  <div
                    style={{
                      flex: "1 1 0%",
                      "min-width": 0,
                      "font-size": "var(--aks-copilot-font-size-13)",
                      "font-family": "var(--vscode-editor-font-family, monospace)",
                      color: "var(--text-base, #ccc)",
                      overflow: "hidden",
                      "text-overflow": "ellipsis",
                      "white-space": "nowrap",
                    }}
                    title={exc.pattern}
                  >
                    {exc.pattern}
                  </div>
                  <div style={{ display: "flex", gap: "4px", "align-items": "center", "flex-shrink": 0 }}>
                    <ActionSelect
                      level={exc.action}
                      onChange={(level: PermissionLevel) => props.onExceptionChange(exc.pattern, level)}
                    />
                    <IconButton
                      variant="ghost"
                      size="small"
                      icon="close"
                      onClick={() => props.onExceptionRemove(exc.pattern)}
                    />
                  </div>
                </div>
              )}
            </For>
          </Show>
        </div>
      </Show>

      <Show
        when={adding()}
        fallback={
          <button
            style={{
              display: "flex",
              gap: "4px",
              "align-items": "center",
              padding: "4px 0",
              background: "none",
              border: "none",
              cursor: "pointer",
              "font-size": "var(--aks-copilot-font-size-12)",
              color: "var(--text-link-base, #3794ff)",
              "font-family": "inherit",
              "margin-top": "4px",
            }}
            onClick={() => setAdding(true)}
          >
            <span style={{ "font-size": "var(--aks-copilot-font-size-14)" }}>+</span>
            {language.t(props.tool.granular.addKey)}
          </button>
        }
      >
        <div style={{ display: "flex", gap: "8px", "align-items": "center", "margin-top": "4px" }}>
          <input
            ref={(el) => (ref = el)}
            type="text"
            value={input()}
            onInput={(e) => setInput(e.currentTarget.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") submit()
              if (e.key === "Escape") cancel()
            }}
            onBlur={() => {
              if (!input().trim()) cancel()
            }}
            placeholder={language.t(props.tool.granular.placeholderKey)}
            style={{
              flex: 1,
              "min-width": 0,
              background: "var(--surface-strong-base, #252526)",
              border: "1px solid var(--border-base, #434443)",
              "border-radius": "2px",
              color: "var(--text-base, #ccc)",
              "font-size": "var(--aks-copilot-font-size-13)",
              "font-family": "var(--vscode-editor-font-family, monospace)",
              padding: "4px 8px",
              outline: "none",
            }}
          />
          <IconButton variant="ghost" size="small" icon="close" onClick={cancel} />
        </div>
      </Show>
    </div>
  )
}
