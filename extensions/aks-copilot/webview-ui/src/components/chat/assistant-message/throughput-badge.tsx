/** @jsxImportSource solid-js */

/**
 * Weighted generation-speed badge shown beside an assistant message's copy
 * controls. Extracted from AssistantMessage.tsx.
 */

import { createMemo } from "solid-js"
import { Tooltip } from "@aks-copilot/ui/tooltip"
import { useLanguage } from "../../../context/language"
import { formatTG } from "../../../context/session-utils"

/** Plain-text generation-speed value shown beside the copy/feedback buttons
 * on an assistant message.
 *
 * Renders as muted metadata — no icon, no background, no border — so it
 * reads as tertiary info rather than an interactive control. The
 * description on hover explains that the value is a weighted generation
 * rate across the turn's model-generation steps (output + reasoning
 * tokens over active generation time).
 *
 * Visibility is gated by the same `aks-copilot.new.showTokenThroughput`
 * toggle that previously controlled the multi-row badge. The metric only
 * renders when the message has at least one step-finish part carrying both
 * a token count and elapsed timing.
 */
export function ThroughputBadge(props: { metrics: { generation?: number } }) {
  const language = useLanguage()
  const speedText = createMemo(() => formatTG(props.metrics.generation, language.locale()))
  const tooltip = createMemo(() => {
    if (props.metrics.generation === undefined) {
      return language.t("chat.throughput.tooltip.missing")
    }
    return language.t("chat.throughput.tooltip", { speed: speedText() })
  })
  return (
    <Tooltip value={tooltip()} placement="top">
      <span data-component="assistant-throughput">{speedText()}</span>
    </Tooltip>
  )
}
