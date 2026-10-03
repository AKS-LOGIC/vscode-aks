/**
 * Background agent strip for the task header.
 *
 * Sits in the same slot as the to-do strip: one line while collapsed, hidden
 * entirely when no background agent runs. It is the stable place to find async
 * sub-agents once the task card has scrolled out of view.
 *
 * Rows open the sub-agent through `openSubagent`, the same path the task card
 * uses, so Agent Manager keeps showing them in its right-hand inspector and the
 * sidebar keeps opening an editor tab.
 *
 * The implementation is split across background-agents/ to keep this module
 * small; behavior lives in use-background-agents.ts and the view.
 */

import { type Component } from "solid-js"
import { useBackgroundAgents } from "./background-agents/use-background-agents"
import { BackgroundAgentsView } from "./background-agents/background-agents-view"

export const BackgroundAgents: Component<{ readonly?: boolean }> = (props) => {
  const model = useBackgroundAgents()
  return <BackgroundAgentsView model={model} readonly={props.readonly} />
}
