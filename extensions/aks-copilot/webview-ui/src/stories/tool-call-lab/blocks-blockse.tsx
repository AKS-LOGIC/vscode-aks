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
import { StoryProviders, defaultMockData, mockSessionValue } from "../StoryProviders"
import { AssistantMessage } from "../../components/chat/AssistantMessage"
import { ErrorDisplay } from "../../components/chat/ErrorDisplay"
import { PermissionDock } from "../../components/chat/PermissionDock"
import { QuestionDock } from "../../components/chat/QuestionDock"
import { RevertBanner } from "../../components/chat/RevertBanner"
import { StartupErrorBanner } from "../../components/chat/StartupErrorBanner"
import { SuggestBar } from "../../components/chat/SuggestBar"
import { registerExpandedTaskTool } from "../../components/chat/TaskToolExpanded"
import { TranscriptRowView } from "../../components/chat/TranscriptRow"
import { registerVscodeToolOverrides } from "../../components/chat/VscodeToolOverrides"
import { TurnOutcome } from "../../components/shared/TurnOutcome"
import { WorkingIndicator } from "../../components/shared/WorkingIndicator"
import { ServerContext } from "../../context/server"
import { SessionContext } from "../../context/session"
import type { TranscriptDiffRow } from "../../context/transcript-rows"
import type { PermissionRequest, QuestionRequest, SuggestionRequest } from "../../types/messages"
import { writeToolOpen } from "../../../../../aks-copilot-ui/src/components/tool-open-state"
import { reasoning, bash, done, hits, tool, gapPatch, stamp, writePatch, tailPatch, CHILD, SID, running, RUNNING, STARTING, proc, blockQuestions, blockSuggestions, text, failed } from "./helpers-1"
import { diff } from "./helpers-2"
export const blocksE: SDKPart[] = [

  tool(
    "matrix-tool-hint",
    "matrix-call-tool-hint",
    "edit",
    failed({ filePath: "packages/aks-copilot-ui/src/components/message-part.css" }, "oldString and newString are identical"),
  ),
  tool(
    "matrix-tool-error",
    "matrix-call-tool-error",
    "github-pr-search",
    failed({ query: "tool call preview" }, "GitHub API error: 401 Unauthorized"),
  ),
  tool(
    "matrix-tool-error-long",
    "matrix-call-tool-error-long",
    "webfetch",
    failed(
      { url: "https://example.com" },
      "The remote documentation service could not complete this request after multiple attempts. Check the network connection and retry.",
    ),
  ),
]