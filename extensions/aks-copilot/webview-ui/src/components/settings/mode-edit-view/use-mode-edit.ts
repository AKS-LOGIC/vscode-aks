import { createMemo, createSignal } from "solid-js"

import { useConfig } from "../../../context/config"
import { useProvider } from "../../../context/provider"
import { useSession } from "../../../context/session"
import { useLanguage } from "../../../context/language"
import type { AgentConfig, AgentInfo, PermissionConfig } from "../../../types/messages"
import { parseModelString } from "../../../../../src/shared/provider-model"
import { buildExport } from "../mode-io"
import { modelPatch } from "../mode-model"

interface Props {
  name: string
  onBack: () => void
  onRemove: (agent: AgentInfo) => void
}

/** State and handlers for the agent/mode editor view. */
export function useModeEdit(props: Props) {
  const language = useLanguage()
  const { config, updateConfig } = useConfig()
  const provider = useProvider()
  const session = useSession()

  // agent() may be undefined for modes that only exist in the config draft (just
  // created, not yet saved). This is fine — native defaults to false (correct for
  // custom modes) and all fields read from cfg() which comes from config context.
  const agent = () => session.allAgents().find((a) => a.name === props.name)
  const native = () => agent()?.native ?? false
  const [expanded, setExpanded] = createSignal(false)

  const cfg = createMemo<AgentConfig>(() => config().agent?.[props.name] ?? {})
  const model = createMemo(() => parseModelString(cfg().model ?? undefined))
  const variants = createMemo(() => {
    const sel = model()
    if (!sel) return []
    return Object.keys(provider.findModel(sel)?.variants ?? {})
  })
  const showVariant = () => variants().length > 0 || !!cfg().variant

  const update = (partial: Partial<AgentConfig>) => {
    const existing = config().agent ?? {}
    const current = existing[props.name] ?? {}
    updateConfig({
      agent: {
        ...existing,
        [props.name]: { ...current, ...partial },
      },
    })
  }

  const selectModel = (providerID: string, modelID: string) => {
    const sel = { providerID, modelID }
    const list = Object.keys(provider.findModel(sel)?.variants ?? {})
    update(modelPatch(providerID, modelID, list, cfg().variant))
  }

  const selectVariant = (value: string) => {
    update({ variant: value })
  }

  const clearVariant = () => {
    update({ variant: null })
  }

  const updatePermission = (patch: PermissionConfig) => {
    updateConfig({ agent: { [props.name]: { permission: patch } } })
  }

  const exportMode = () => {
    const data = buildExport(props.name, cfg())
    const json = JSON.stringify(data, null, 2)
    const blob = new Blob([json], { type: "application/json" })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement("a")
    anchor.href = url
    anchor.download = `${props.name}.agent.json`
    anchor.click()
    URL.revokeObjectURL(url)
  }

  return {
    language,
    config,
    updateConfig,
    agent,
    native,
    expanded,
    setExpanded,
    cfg,
    model,
    variants,
    showVariant,
    update,
    selectModel,
    selectVariant,
    clearVariant,
    updatePermission,
    exportMode,
  }
}
