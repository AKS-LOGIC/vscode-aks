/**
 * AssistantMessage component
 * Renders all parts of an assistant message as a flat list — no context grouping.
 * Unlike the upstream AssistantParts, this renders each read/glob/grep/list tool
 * individually for maximum verbosity in the VS Code sidebar context.
 *
 * Active questions render inline via QuestionDock; permissions are in the bottom dock.
 */

import { Component, For, Show, createEffect, createMemo, createSignal, type JSX } from "solid-js"
import { Part, PART_MAPPING, useGrowIn } from "@aks-copilot/ui/message-part"
import type { MessageFeedbackControls } from "@aks-copilot/ui/message-part"
import type {
  AssistantMessage as SDKAssistantMessage,
  Part as SDKPart,
  Message as SDKMessage,
  ToolPart,
} from "@aks-copilot/sdk/v2"
import { useData } from "@aks-copilot/ui/context/data"
import { useSession } from "../../context/session"
import { useDisplay } from "../../context/display"
import { useConfig } from "../../context/config"
import { useLanguage } from "../../context/language"
import { isRenderable, UPSTREAM_SUPPRESSED_TOOLS } from "../../utils/transcript-parts"
import { messageThroughput } from "../../context/session-utils"
import { formatClock, formatDuration } from "../../utils/message-time"
import type { TurnTiming } from "../../context/transcript-rows"
import { color as timelineColor } from "../../utils/timeline/colors"
import type { Part as TimelinePart, QuestionRequest } from "../../types/messages"
import type { TimelineHighlight } from "../../utils/timeline/highlight"
import { QuestionDock } from "./QuestionDock"
import { SuggestBar } from "./SuggestBar"
import { toolDefaultOpen } from "./tool-default-open"
import { planExitInfo, PlanExitCard } from "./assistant-message/plan-exit"
import { BashToolCard, TodoToolCard } from "./assistant-message/tool-cards"
import { ThroughputBadge } from "./assistant-message/throughput-badge"
import { useRowMotion } from "./assistant-message/row-motion"
import { matchToolRequest, questionBusy } from "./assistant-message/tool-request"

interface AssistantMessageProps {
  message: SDKAssistantMessage
  parts?: SDKPart[]
  showAssistantCopyPartID?: string | null
  /** Finish time and duration for the turn, shown inline in the assistant
   * action row once the turn settles. */
  timing?: TurnTiming
  feedback?: MessageFeedbackControls
  /** Part behind the currently hovered/focused task-timeline bar, if any. */
  highlight?: () => TimelineHighlight | undefined
  readonly?: boolean
  interactivePrompts?: boolean
}

export const AssistantMessage: Component<AssistantMessageProps> = (props) => {
  const data = useData()
  const session = useSession()
  const display = useDisplay()
  const language = useLanguage()
  const { config } = useConfig()
  const open = createMemo(() => config().terminal_command_display !== "collapsed")
  const edit = createMemo(() => config().code_edit_display === "expanded")
  const mcp = createMemo(() => config().mcp_tool_display === "expanded")

  // Throughput toggle lives on the shared DisplayProvider so every
  // AssistantMessage renders against the same signal without posting its
  // own requestThroughputSetting round-trip on mount.
  const throughputVisible = createMemo(() => display.throughputVisible())

  const parts = createMemo(() => {
    const stored = props.parts ?? data.store.part?.[props.message.id]
    if (!stored) return []
    return (stored as SDKPart[]).filter((part) => isRenderable(part, props.message))
  })
  // Pull the weighted generation rate across the turn's step-finish parts
  // (output + reasoning tokens over active generation duration) so the badge
  // represents the turn as a whole rather than whichever step happened to
  // finish most recently. We intentionally read from the full message parts
  // in the data store rather than `props.parts` — the parent chunks
  // messages into rows of ~8 parts, and step-finish may land in a row
  // different from the one currently rendered.
  const throughput = createMemo(() =>
    messageThroughput(
      (data.store.part?.[props.message.id] as TimelinePart[] | undefined) ??
        (props.parts as TimelinePart[] | undefined) ??
        ([] as TimelinePart[]),
    ),
  )
  return (
    <>
      <For each={parts()}>
        {(part) => {
          // Upstream PART_MAPPING["tool"] returns null for todowrite/todoread,
          // so we detect them here and render via ToolRegistry directly.
          const isUpstreamSuppressed =
            part.type === "tool" && UPSTREAM_SUPPRESSED_TOOLS.has((part as SDKPart & { tool: string }).tool)

          // Active question tool parts render the interactive QuestionDock inline.
          // The backend publishes question.replied before the tool part completes,
          // so the request is gone a beat before the answered card can render.
          // Hold the last matched request while the part is still busy so the dock
          // stays mounted instead of vanishing to an empty row and snapping back.
          const liveQuestion = createMemo(() => matchToolRequest(part, "question", session.questions()))
          const [heldQuestion, setHeldQuestion] = createSignal<QuestionRequest>()
          createEffect(() => {
            const request = liveQuestion()
            if (request) {
              setHeldQuestion(request)
              return
            }
            if (!questionBusy(part)) setHeldQuestion(undefined)
          })
          const activeQuestion = createMemo(() => {
            if (props.interactivePrompts === false) return undefined
            return liveQuestion() ?? (questionBusy(part) ? heldQuestion() : undefined)
          })

          // Active suggestion tool parts render the interactive SuggestBar inline
          const activeSuggestion = createMemo(() =>
            props.interactivePrompts === false ? undefined : matchToolRequest(part, "suggest", session.suggestions()),
          )
          const bash = createMemo(() => {
            if (part.type !== "tool") return
            const tool = part as unknown as ToolPart
            if (tool.tool !== "bash") return
            if (tool.state?.status === "error") return
            return part
          })
          const planExit = createMemo(() => {
            if (!planExitInfo(part)) return
            return part as unknown as ToolPart
          })
          // Reasoning blocks are excluded: they animate their own height and
          // their header and body bleed 6px past this wrapper, so the grow-in
          // clip would trim their sides for the whole stream and then release
          // them when the text stops growing, resizing the block at the end.
          // Tool parts are excluded too: worktree and session switches remount
          // them, so the wrapper would replay the reveal on an already-seen tool.
          // Encrypted reasoning items only set time.end on their summaries once
          // the whole item finishes, so a summary the stream already moved past
          // would keep pulsing. Read the full store list: props.parts is a chunk.
          const settled = createMemo(() => {
            if (part.type !== "reasoning") return false
            if (props.message.time.completed) return true
            const all = (data.store.part?.[props.message.id] ?? props.parts ?? []) as SDKPart[]
            const index = all.findIndex((item) => item.id === part.id)
            return index >= 0 && index < all.length - 1
          })
          const live = part.type === "text" && !!part.time && !part.time.end
          let el: HTMLDivElement | undefined
          let body: HTMLDivElement | undefined
          useGrowIn(() => el, live)
          const motion = useRowMotion({
            part,
            done: () => !!props.message.time.completed,
            el: () => el,
            body: () => body,
          })

          // Lights up when this part is behind the hovered/focused task-timeline
          // bar, using that bar's own color so the two stay easy to correlate.
          const highlighted = createMemo(() => {
            const h = props.highlight?.()
            return h?.msgId === props.message.id && h?.partId === part.id
          })

          // Throughput badge renders inside the copy/feedback action row of the
          // text part that carries the copy button (the last text part of the
          // message), pushed to the right of the buttons rather than below the
          // message. Only built for that part so non-text parts skip the work.
          const throughputEl = createMemo<JSX.Element | undefined>(() => {
            if (!throughputVisible()) return undefined
            const metrics = throughput()
            if (!metrics) return undefined
            if (part.id !== props.showAssistantCopyPartID) return undefined
            return <ThroughputBadge metrics={metrics} />
          })

          // Turn finish time and duration render inline in the same action row
          // as the copy/feedback buttons, on the trailing side, so the turn's
          // timing never introduces a second line. Only the copy-carrying part
          // builds it, which keeps it to one row per settled turn.
          const turnMetaEl = createMemo<JSX.Element | undefined>(() => {
            const timing = props.timing
            if (!timing) return undefined
            if (part.id !== props.showAssistantCopyPartID) return undefined
            return (
              <span data-component="message-time">
                {formatClock(timing.completedAt, language.locale())}
                <Show when={timing.durationMs}>
                  {(ms) => <span data-slot="message-time-duration"> · {formatDuration(ms())}</span>}
                </Show>
              </span>
            )
          })

          return (
            <Show
              when={
                isUpstreamSuppressed ||
                activeQuestion() ||
                activeSuggestion() ||
                bash() ||
                planExit() ||
                PART_MAPPING[part.type]
              }
            >
              <div
                ref={el}
                data-component="tool-part-wrapper"
                data-part-type={part.type}
                data-part-id={part.id}
                data-timeline-highlight={highlighted() ? "" : undefined}
                data-tool-enter={motion.enter()}
                data-tool-live={motion.live()}
                data-tool-status={motion.status()}
                style={{
                  "--timeline-color": highlighted() ? timelineColor(part as unknown as TimelinePart) : undefined,
                  "--tool-stagger": motion.stagger(),
                  "--tool-beat": motion.beat(),
                }}
                onAnimationEnd={motion.end}
              >
                <div ref={body} data-slot="tool-part-body">
                  <Show
                    when={activeQuestion()}
                    fallback={
                      <Show
                        when={activeSuggestion()}
                        fallback={
                          <Show
                            when={planExit()}
                            fallback={
                              <Show
                                when={bash()}
                                fallback={
                                  <Show
                                    when={isUpstreamSuppressed}
                                    fallback={
                                      <Part
                                        part={part}
                                        message={props.message as SDKMessage}
                                        showAssistantCopyPartID={props.showAssistantCopyPartID}
                                        defaultOpen={toolDefaultOpen(part, open(), edit(), mcp())}
                                        reasoningDisplay={display.reasoningDisplay()}
                                        settled={settled()}
                                        feedback={props.feedback}
                                        throughput={throughputEl()}
                                        turnMeta={turnMetaEl()}
                                        readonly={props.readonly}
                                      />
                                    }
                                  >
                                    <TodoToolCard part={part as unknown as ToolPart} />
                                  </Show>
                                }
                              >
                                {(tool) => <BashToolCard part={tool() as unknown as ToolPart} defaultOpen={open()} />}
                              </Show>
                            }
                          >
                            {(tp) => <PlanExitCard part={tp()} sessionID={props.message.sessionID} />}
                          </Show>
                        }
                      >
                        {(req) => <SuggestBar request={req()} />}
                      </Show>
                    }
                  >
                    {(req) => <QuestionDock request={req()} />}
                  </Show>
                </div>
              </div>
            </Show>
          )
        }}
      </For>
    </>
  )
}
