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
export const blocksB: SDKPart[] = [

  tool("matrix-patch", "matrix-call-patch", "apply_patch", {
    status: "completed",
    input: {
      patchText:
        "*** Begin Patch\n*** Update File: packages/aks-copilot-ui/src/components/message-part.css\n@@\n-gap: 4px;\n+gap: 8px;\n*** End Patch",
    },
    output: "",
    title: "Patch three files",
    metadata: {
      files: [
        {
          filePath: "/project/packages/aks-copilot-ui/src/components/message-part.css",
          relativePath: "packages/aks-copilot-ui/src/components/message-part.css",
          type: "update",
          patch: gapPatch,
          diff: gapPatch,
          additions: 1,
          deletions: 1,
        },
        {
          filePath: "/project/packages/aks-copilot-vscode/webview-ui/src/stories/tool-call-lab.stories.tsx",
          relativePath: "packages/aks-copilot-vscode/webview-ui/src/stories/tool-call-lab.stories.tsx",
          type: "update",
          patch: writePatch,
          diff: writePatch,
          additions: 1,
          deletions: 0,
        },
        {
          filePath: "/project/packages/aks-copilot-vscode/webview-ui/src/components/chat/MessageList.tsx",
          relativePath: "packages/aks-copilot-vscode/webview-ui/src/components/chat/MessageList.tsx",
          type: "update",
          patch: tailPatch,
          diff: tailPatch,
          additions: 1,
          deletions: 1,
        },
      ],
    },
    time: { start: stamp - 2700, end: stamp - 2400 },
  }),
  done(
    "patch-operations",
    "apply_patch",
    {
      patchText: [
        "*** Begin Patch",
        "*** Add File: src/new.ts",
        "+export const ready = true",
        "*** Delete File: src/old.ts",
        "*** Update File: src/move.ts",
        "*** Move to: src/moved.ts",
        "@@",
        "-old",
        "+new",
        "*** End Patch",
      ].join("\n"),
    },
    "Add, delete, and move files",
    "Done!",
    {
      files: [
        {
          filePath: "/project/src/new.ts",
          relativePath: "src/new.ts",
          type: "add",
          diff: "+export const ready = true",
          additions: 1,
          deletions: 0,
        },
        {
          filePath: "/project/src/old.ts",
          relativePath: "src/old.ts",
          type: "delete",
          diff: "-export const old = true",
          additions: 0,
          deletions: 1,
        },
        {
          filePath: "/project/src/move.ts",
          relativePath: "src/move.ts",
          type: "move",
          movePath: "src/moved.ts",
          diff: "-old\n+new",
          additions: 1,
          deletions: 1,
        },
      ],
    },
  ),
  done(
    "todos",
    "todowrite",
    {
      todos: [
        { content: "Add block matrix story", status: "completed", priority: "high" },
        { content: "Check spacing against reasoning output", status: "in_progress", priority: "medium" },
        { content: "Run visual regression", status: "pending", priority: "low" },
      ],
    },
    "Update todos",
    "Updated 3 todos",
  ),
  done(
    "todos-compact",
    "todowrite",
    {
      todos: [
        { content: "Audit renderers", status: "completed", priority: "high" },
        { content: "Add missing fixtures", status: "in_progress", priority: "high" },
      ],
    },
    "Update todo progress",
    "Updated 2 todos",
    {
      todos: [
        { content: "Audit renderers", status: "completed", priority: "high" },
        { content: "Add missing fixtures", status: "in_progress", priority: "high" },
      ],
      view: {
        mode: "compact",
        todos: [{ content: "Add missing fixtures", status: "in_progress", priority: "high", changed: true }],
        hiddenBefore: 1,
        hiddenAfter: 0,
      },
    },
  ),]