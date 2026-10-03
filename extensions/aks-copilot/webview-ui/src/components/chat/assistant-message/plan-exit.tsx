/** @jsxImportSource solid-js */

/**
 * Plan-exit card and the parser that extracts a completed plan path from a
 * plan_exit tool part. Extracted from AssistantMessage.tsx.
 */

import { Show, createMemo } from "solid-js"
import { useData } from "@aks-copilot/ui/context/data"
import { useLanguage } from "../../../context/language"
import { useServer } from "../../../context/server"
import { planDisplayPath } from "../../../utils/plan-path"
import type { Part as SDKPart, ToolPart } from "@aks-copilot/sdk/v2"

/** Extract plan path from a completed plan_exit tool part. */
export function planExitInfo(part: SDKPart): { plan: string } | undefined {
  if (part.type !== "tool") return undefined
  const tp = part as unknown as ToolPart
  if (tp.tool !== "plan_exit") return undefined
  if (tp.state?.status !== "completed") return undefined
  const meta = (tp.state as { metadata?: Record<string, unknown> }).metadata ?? {}
  const plan = typeof meta.plan === "string" ? meta.plan : undefined
  if (!plan) return undefined
  return { plan }
}

export function PlanExitCard(props: { part: ToolPart; sessionID: string }) {
  const language = useLanguage()
  const server = useServer()
  const data = useData()
  const info = createMemo(() => planExitInfo(props.part as unknown as SDKPart))
  const display = createMemo(() => {
    const i = info()
    if (!i) return ""
    return planDisplayPath(i.plan, server.workspaceDirectory())
  })
  const label = createMemo(() => {
    if (!info()) return ""
    return language.t("plan.exit.ready")
  })
  const open = (e: MouseEvent) => {
    e.preventDefault()
    const i = info()
    if (!i || !data.openFile) return
    data.openFile(i.plan, undefined, undefined, props.sessionID)
  }
  return (
    <Show when={info()}>
      <div data-component="plan-exit-card">
        <span data-slot="plan-exit-label">{label()}</span>{" "}
        <span data-slot="plan-exit-badge">{language.t("ui.patch.action.plan")}</span>
        <a data-slot="plan-exit-link" href="#" onClick={open}>
          {display()}
        </a>
      </div>
    </Show>
  )
}
