import { Component, createMemo } from "solid-js"
import { Select } from "@aks-copilot/ui/select"

import { useLanguage } from "../../../context/language"
import type { PermissionLevel } from "../../../types/messages"

type LevelValue = PermissionLevel | "inherit"

interface LevelOption {
  value: LevelValue
  labelKey: string
}

const LEVEL_OPTIONS: LevelOption[] = [
  { value: "allow", labelKey: "settings.autoApprove.level.allow" },
  { value: "ask", labelKey: "settings.autoApprove.level.ask" },
  { value: "deny", labelKey: "settings.autoApprove.level.deny" },
]

const INHERIT_OPTION: LevelOption = { value: "inherit", labelKey: "common.default" }

export const ActionSelect: Component<{
  level: PermissionLevel
  inherited?: boolean
  showDefaultLevel?: boolean
  onChange: (level: PermissionLevel) => void
  onInherit?: () => void
}> = (props) => {
  const language = useLanguage()
  const opts = createMemo(() => (props.onInherit ? [INHERIT_OPTION, ...LEVEL_OPTIONS] : LEVEL_OPTIONS))
  const label = (option: LevelOption) => {
    if (option.value !== "inherit" || !props.showDefaultLevel) return language.t(option.labelKey)
    const level = LEVEL_OPTIONS.find((item) => item.value === props.level)!
    return `${language.t(option.labelKey)} (${language.t(level.labelKey)})`
  }
  return (
    <Select
      options={opts()}
      current={props.inherited ? INHERIT_OPTION : LEVEL_OPTIONS.find((option) => option.value === props.level)}
      value={(option) => option.value}
      label={label}
      onSelect={(option) => {
        if (!option) return
        if (option.value === "inherit") {
          props.onInherit?.()
          return
        }
        props.onChange(option.value)
      }}
      variant="secondary"
      size="small"
      triggerVariant="settings"
    />
  )
}
