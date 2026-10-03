/** @jsxImportSource solid-js */

/**
 * Direct ToolRegistry renderings for tools that upstream PART_MAPPING handles
 * specially (todowrite/todoread) or that need a custom open/animate treatment
 * (bash). Extracted from AssistantMessage.tsx.
 */

import { Show, type Component } from "solid-js"
import { Dynamic } from "solid-js/web"
import { ToolRegistry, ToolApprovalProvider, resolveToolApproval } from "@aks-copilot/ui/message-part"
import { useLanguage } from "../../../context/language"
import type { ToolPart } from "@aks-copilot/sdk/v2"

type ToolStateProps = {
  input?: Record<string, unknown>
  metadata?: Record<string, unknown>
  output?: string
  status?: string
}

export function TodoToolCard(props: { part: ToolPart }) {
  const render = ToolRegistry.render(props.part.tool)
  const state = () => props.part.state as ToolStateProps
  const language = useLanguage()
  return (
    <Show when={render}>
      {(renderFn) => (
        <ToolApprovalProvider value={() => resolveToolApproval(state()?.metadata, language.t)}>
          <Dynamic
            component={renderFn()}
            input={state()?.input ?? {}}
            metadata={state()?.metadata ?? {}}
            tool={props.part.tool}
            partID={props.part.id}
            callID={props.part.callID}
            output={state()?.output}
            status={state()?.status}
            defaultOpen
          />
        </ToolApprovalProvider>
      )}
    </Show>
  )
}

export function BashToolCard(props: { part: ToolPart; defaultOpen: boolean }) {
  const render = ToolRegistry.render(props.part.tool)
  const state = () => props.part.state as ToolStateProps
  const language = useLanguage()
  return (
    <Show when={render}>
      {(card) => (
        <ToolApprovalProvider value={() => resolveToolApproval(state()?.metadata, language.t)}>
          <Dynamic
            component={card() as unknown as Component<Record<string, unknown>>}
            input={state()?.input ?? {}}
            metadata={state()?.metadata ?? {}}
            partMetadata={props.part.metadata ?? {}}
            tool={props.part.tool}
            partID={props.part.id}
            callID={props.part.callID}
            output={state()?.output}
            status={state()?.status}
            defaultOpen={props.defaultOpen}
            animate
          />
        </ToolApprovalProvider>
      )}
    </Show>
  )
}
