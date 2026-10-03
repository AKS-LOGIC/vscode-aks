/** @jsxImportSource solid-js */
import { createEffect, createSignal, For } from "solid-js"
import { createStore } from "solid-js/store"
import type { Meta, StoryObj } from "storybook-solidjs-vite"
import type {
  AssistantMessage as SDKAssistantMessage,
  Part as SDKPart,
  ReasoningPart,
  TextPart,
  ToolPart,
} from "@aks-copilot/sdk/v2"
import { StoryProviders, defaultMockData, mockSessionValue } from "./StoryProviders"
import { AssistantMessage } from "../components/chat/AssistantMessage"
import { ErrorDisplay } from "../components/chat/ErrorDisplay"
import { PermissionDock } from "../components/chat/PermissionDock"
import { QuestionDock } from "../components/chat/QuestionDock"
import { RevertBanner } from "../components/chat/RevertBanner"
import { StartupErrorBanner } from "../components/chat/StartupErrorBanner"
import { SuggestBar } from "../components/chat/SuggestBar"
import { registerExpandedTaskTool } from "../components/chat/TaskToolExpanded"
import { TranscriptRowView } from "../components/chat/TranscriptRow"
import { registerVscodeToolOverrides } from "../components/chat/VscodeToolOverrides"
import { TurnOutcome } from "../components/shared/TurnOutcome"
import { WorkingIndicator } from "../components/shared/WorkingIndicator"
import { ServerContext } from "../context/server"
import { SessionContext } from "../context/session"
import type { TranscriptDiffRow } from "../context/transcript-rows"
import type { PermissionRequest, QuestionRequest, SuggestionRequest } from "../types/messages"
import { writeToolOpen } from "../../../../aks-copilot-ui/src/components/tool-open-state"


const meta = {
  title: "Labs/Tool Call Lab",
  parameters: { layout: "padded" },
  args: { toolState: "expanded" },
  argTypes: {
    toolState: {
      name: "Tool call state",
      description: "Expand or collapse every tool call in the Block Matrix.",
      control: { type: "inline-radio" },
      options: ["expanded", "collapsed"],
    },
  },
} satisfies Meta<{ toolState: "expanded" | "collapsed" }>
export default meta
export { SearchPreviews } from "./tool-call-lab/stories-1"
export { QuestionResolveStability } from "./tool-call-lab/stories-2"
