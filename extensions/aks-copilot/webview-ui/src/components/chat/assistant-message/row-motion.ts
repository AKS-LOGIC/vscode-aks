/**
 * Tool-row motion helpers for AssistantMessage. Extracted from
 * AssistantMessage.tsx to keep that module within the LOC budget.
 */

import { useToolMotion, useToolSize } from "@aks-copilot/ui/tool-motion"
import type { Part as SDKPart, ToolPart } from "@aks-copilot/sdk/v2"

const still = {
  enter: () => undefined,
  live: () => undefined,
  status: () => undefined,
  stagger: () => undefined,
  beat: () => undefined,
  end: () => {},
}

/**
 * Tool rows the user watches happen enter, reveal their details, and resize
 * smoothly. Rows from history or a session switch stay still. Returns the
 * wrapper attributes that tool-motion.css reads.
 */
export function useRowMotion(props: {
  part: SDKPart
  done: () => boolean
  el: () => HTMLElement | undefined
  body: () => HTMLElement | undefined
}) {
  if (props.part.type !== "tool") return still
  const tool = props.part as unknown as ToolPart
  const motion = useToolMotion({ id: tool.id, status: () => tool.state?.status })
  useToolSize({ el: props.el, body: props.body, active: () => motion.live() && !props.done(), motion })
  return {
    enter: () => (motion.entering() ? "" : undefined),
    live: () => (motion.live() ? "" : undefined),
    status: () => tool.state?.status,
    stagger: () => (motion.stagger() ? String(motion.stagger()) : undefined),
    beat: () => (motion.beat() ? String(motion.beat()) : undefined),
    end: (event: AnimationEvent) => {
      if (event.animationName === "tool-motion-pop") return motion.beaten()
      if (event.target !== event.currentTarget || event.animationName !== "tool-motion-enter") return
      motion.entered()
    },
  }
}
