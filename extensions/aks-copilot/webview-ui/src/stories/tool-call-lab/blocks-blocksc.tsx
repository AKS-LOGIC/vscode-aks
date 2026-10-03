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
export const blocksC: SDKPart[] = [

  tool("matrix-task-explore", "matrix-call-task-explore", "task", {
    status: "completed",
    input: {
      description: "Audit assistant block coverage",
      prompt: "Trace every user-visible assistant block and report the missing Block Matrix fixtures.",
      subagent_type: "explore",
    },
    output: [
      `task_id: ${CHILD} (for resuming to continue this task if needed)`,
      "",
      "<task_result>",
      "Mapped the production assistant block renderers and their uncovered variants.",
      "</task_result>",
    ].join("\n"),
    title: "Audit assistant block coverage",
    metadata: {
      parentSessionId: SID,
      sessionId: CHILD,
      model: { providerID: "kilo", modelID: "anthropic/claude-sonnet-4-6" },
      truncated: false,
    },
    time: { start: stamp - 4200, end: stamp - 3800 },
  }),
  tool(
    "matrix-task-running",
    "matrix-call-task-running",
    "task",
    running(
      {
        description: "Trace production renderers",
        prompt: "Continue tracing user-visible renderer states.",
        subagent_type: "explore",
      },
      "Trace production renderers",
      { sessionId: RUNNING },
    ),
  ),
  tool(
    "matrix-task-starting",
    "matrix-call-task-starting",
    "task",
    running(
      {
        description: "Inspect renderer states",
        prompt: "Inspect pending and running block states.",
        subagent_type: "explore",
      },
      "Inspect renderer states",
      { sessionId: STARTING },
    ),
  ),
  tool(
    "matrix-background-starting",
    "matrix-call-background-starting",
    "background_process",
    running(
      {
        action: "start",
        command: "bun run dev",
        description: "Start development server",
        workdir: "/project",
      },
      "Start development server",
    ),
  ),
  done(
    "background-start",
    "background_process",
    {
      action: "start",
      command: "bun run --cwd packages/aks-copilot-vscode storybook",
      description: "Start Storybook",
      ready: { port: 6007, pattern: "Local:", timeout: 30000 },
      workdir: "/project",
    },
    "Start Storybook",
    proc,
  ),
  done(
    "background-list",
    "background_process",
    { action: "list" },
    "List background processes",
    "id: bgp-storybook\nstatus: running\ncwd: /project\ncommand: bun run storybook",
    { count: 1 },
  ),
  done(
    "background-status",
    "background_process",
    { action: "status", id: "bgp-storybook" },
    "Check background process",
    "id: bgp-storybook\nstatus: running\npid: 48122\ncwd: /project\ncommand: bun run storybook",
    { processID: "bgp-storybook", status: "running" },
  ),
  done(
    "background-logs",
    "background_process",
    { action: "logs", id: "bgp-storybook" },
    "View background logs",
    "Storybook ready\nLocal: http://localhost:6007",
    { processID: "bgp-storybook", status: "ready" },
  ),
  done(
    "background-stop",
    "background_process",
    { action: "stop", id: "bgp-storybook" },
    "Stop background process",
    "id: bgp-storybook\nstatus: stopped\ncwd: /project\ncommand: bun run storybook",
    { processID: "bgp-storybook", status: "stopped" },
  ),
  done(
    "background-restart",
    "background_process",
    { action: "restart", id: "bgp-storybook" },
    "Restart background process",
    "id: bgp-storybook\nstatus: running\npid: 48123\ncwd: /project\ncommand: bun run storybook",
    { processID: "bgp-storybook", status: "running" },
  ),
  tool(
    "matrix-question-active",
    "matrix-call-question-active",
    "question",
    running({ questions: blockQuestions[0].questions }, "Ask design question"),
  ),]