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
export const blocksA: SDKPart[] = [

  reasoning(
    "matrix-reasoning-open",
    "**Reasoning output**\n\nThis uses the same production renderer as reasoning shown during an agent turn.",
  ),
  bash(
    "matrix-bash",
    "matrix-call-bash",
    "Run visual check",
    "bun run --cwd packages/aks-copilot-vscode build-storybook",
    ["storybook v10.2.10", "info => Output directory: storybook-static", "success Built Storybook in 4.2s"].join("\n"),
  ),
  done(
    "bash-truncated",
    "bash",
    { command: "bun test", description: "Run test suite" },
    "Run test suite",
    "Output truncated. Open the complete output in an editor.",
    { outputPath: "/tmp/aks-copilot-tool-output.log" },
  ),
  done(
    "read",
    "read",
    { filePath: "packages/aks-copilot-ui/src/components/message-part.tsx", offset: 1788, limit: 80 },
    "Read tool renderers",
  ),
  done(
    "glob",
    "glob",
    { pattern: "webview-ui/src/**/*.tsx", path: "packages/aks-copilot-vscode" },
    "Find webview files",
    [
      "packages/aks-copilot-vscode/webview-ui/src/components/chat/AssistantMessage.tsx",
      "packages/aks-copilot-vscode/webview-ui/src/components/chat/QuestionDock.tsx",
    ].join("\n"),
  ),
  done(
    "grep",
    "grep",
    { pattern: "tool-collapsible", include: "*.css", path: "packages/aks-copilot-ui/src/components" },
    "Find gaps",
    hits,
  ),
  done(
    "webfetch",
    "webfetch",
    { url: "https://storybook.js.org/docs", format: "markdown" },
    "Fetch Storybook docs",
    "# Storybook documentation\n\nBuild and test UI components in isolation.",
  ),
  done(
    "aks-copilot-search_websearch",
    "aks-copilot-search_websearch",
    { query: "Storybook visual regression testing", numResults: 3 },
    "Search the web",
    "https://storybook.js.org/docs/writing-tests/visual-testing\nhttps://playwright.dev/docs/test-snapshots",
  ),
  done(
    "skill",
    "skill",
    { name: "vscode-visual-regression" },
    "Load visual regression skill",
    '<skill_content name="vscode-visual-regression">Storybook workflow loaded.</skill_content>',
  ),
  tool("matrix-edit", "matrix-call-edit", "edit", {
    status: "completed",
    input: {
      filePath: "packages/aks-copilot-ui/src/components/message-part.css",
      oldString: "gap: 4px;",
      newString: "gap: 8px;",
    },
    output: "",
    title: "Edit reasoning gap",
    metadata: {
      filediff: {
        file: "packages/aks-copilot-ui/src/components/message-part.css",
        patch: gapPatch,
        additions: 1,
        deletions: 1,
      },
      diagnostics: {
        "/project/packages/aks-copilot-ui/src/components/message-part.css": [
          {
            severity: 2,
            message: "Verify spacing token consistency",
            range: { start: { line: 562, character: 4 }, end: { line: 562, character: 11 } },
          },
        ],
      },
    },
    time: { start: stamp - 3300, end: stamp - 3100 },
  }),
  done(
    "write-content",
    "write",
    {
      filePath: "packages/aks-copilot-vscode/webview-ui/src/stories/tool-call-lab.stories.tsx",
      content: "export const BlockMatrix = {}",
    },
    "Write raw story content",
    "Wrote story fixture",
  ),
  tool("matrix-write", "matrix-call-write", "write", {
    status: "completed",
    input: {
      filePath: "packages/aks-copilot-vscode/webview-ui/src/stories/tool-call-lab.stories.tsx",
      content: "export const SearchPreviews = {}",
    },
    output: "",
    title: "Write story fixture",
    metadata: {
      filediff: {
        file: "packages/aks-copilot-vscode/webview-ui/src/stories/tool-call-lab.stories.tsx",
        patch: writePatch,
        additions: 1,
        deletions: 0,
      },
    },
    time: { start: stamp - 3000, end: stamp - 2800 },
  }),]