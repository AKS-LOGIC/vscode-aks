import { Component, For, Show, createMemo } from "solid-js"

import type { PermissionConfig, PermissionLevel, PermissionRule, PermissionRuleItem } from "../../types/messages"
import {
  addExceptionPatch,
  clearGroupedPatch,
  clearWildcardPatch,
  effectiveConfigLevel,
  inheritedWildcard,
  mostRestrictive,
  removeExceptionPatch,
  setExceptionPatch,
  setGroupedPatch,
  setWildcardPatch,
  type PermissionPatch,
} from "./permission-utils"
import { GRANULAR_TOOLS, GROUPED_TOOLS, SIMPLE_TOOLS, TRAILING_TOOLS } from "./permission-editor/tool-defs"
import { SimpleToolRow } from "./permission-editor/simple-tool-row"
import { GranularToolRow } from "./permission-editor/granular-tool-row"

const PermissionEditor: Component<{
  permissions?: PermissionConfig
  rules?: PermissionRuleItem[]
  description?: string
  component?: string
  inherited?: boolean
  showDefaultLevel?: boolean
  onChange: (patch: PermissionPatch) => void
}> = (props) => {
  const perms = createMemo(() => props.permissions ?? {})

  const levelFor = (tool: string): PermissionLevel => effectiveConfigLevel(perms(), tool, props.rules)

  const ruleFor = (tool: string): PermissionRule | undefined => perms()[tool]

  const setSimple = (tool: string, level: PermissionLevel) => {
    props.onChange({ [tool]: level })
  }

  const clearSimple = (tool: string) => {
    props.onChange({ [tool]: null })
  }

  const setGrouped = (ids: string[], level: PermissionLevel) => {
    props.onChange(setGroupedPatch(ids, level))
  }

  const clearGrouped = (ids: string[]) => {
    props.onChange(clearGroupedPatch(ids))
  }

  const setWildcard = (tool: string, level: PermissionLevel) => {
    props.onChange(setWildcardPatch(ruleFor(tool), tool, level))
  }

  const clearWildcard = (tool: string) => {
    props.onChange(clearWildcardPatch(ruleFor(tool), tool))
  }

  const setException = (tool: string, pattern: string, level: PermissionLevel) => {
    props.onChange(setExceptionPatch(ruleFor(tool), tool, pattern, level))
  }

  const addException = (tool: string, pattern: string) => {
    props.onChange(addExceptionPatch(ruleFor(tool), tool, pattern))
  }

  const removeException = (tool: string, pattern: string) => {
    const patch = removeExceptionPatch(ruleFor(tool), tool, pattern)
    if (patch) props.onChange(patch)
  }

  return (
    <div data-component={props.component ?? "auto-approve-settings"}>
      <Show when={props.description}>
        <div
          style={{
            "font-size": "var(--aks-copilot-font-size-12)",
            color: "var(--text-weak-base, var(--vscode-descriptionForeground))",
            "padding-bottom": "12px",
            "border-bottom": "1px solid var(--border-weak-base)",
          }}
        >
          {props.description}
        </div>
      </Show>

      <For each={GRANULAR_TOOLS}>
        {(tool) => (
          <GranularToolRow
            tool={tool}
            rule={ruleFor(tool.id)}
            fallback={levelFor(tool.id)}
            inherited={props.inherited && inheritedWildcard(ruleFor(tool.id))}
            allowInherit={props.inherited}
            showDefaultLevel={props.showDefaultLevel}
            onWildcardChange={(level) => setWildcard(tool.id, level)}
            onWildcardInherit={() => clearWildcard(tool.id)}
            onExceptionChange={(pattern, level) => setException(tool.id, pattern, level)}
            onExceptionAdd={(pattern) => addException(tool.id, pattern)}
            onExceptionRemove={(pattern) => removeException(tool.id, pattern)}
          />
        )}
      </For>

      <For each={SIMPLE_TOOLS}>
        {(tool) => (
          <SimpleToolRow
            id={tool.id}
            descriptionKey={tool.descriptionKey}
            level={levelFor(tool.id)}
            inherited={props.inherited && inheritedWildcard(ruleFor(tool.id))}
            showDefaultLevel={props.showDefaultLevel}
            onChange={(level) => setSimple(tool.id, level)}
            onInherit={() => clearSimple(tool.id)}
          />
        )}
      </For>

      <For each={GROUPED_TOOLS}>
        {(group) => (
          <SimpleToolRow
            id={group.label}
            descriptionKey={group.descriptionKey}
            level={mostRestrictive(group.ids.map(levelFor))}
            inherited={props.inherited && group.ids.every((id) => inheritedWildcard(ruleFor(id)))}
            showDefaultLevel={props.showDefaultLevel}
            onChange={(level) => setGrouped(group.ids, level)}
            onInherit={() => clearGrouped(group.ids)}
          />
        )}
      </For>

      <For each={TRAILING_TOOLS}>
        {(tool) => (
          <SimpleToolRow
            id={tool.id}
            descriptionKey={tool.descriptionKey}
            level={levelFor(tool.id)}
            inherited={props.inherited && inheritedWildcard(ruleFor(tool.id))}
            showDefaultLevel={props.showDefaultLevel}
            onChange={(level) => setSimple(tool.id, level)}
            onInherit={() => clearSimple(tool.id)}
          />
        )}
      </For>
    </div>
  )
}

export default PermissionEditor
