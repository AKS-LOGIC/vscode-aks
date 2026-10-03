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
import { tool, SID, blockQuestions, standaloneQuestion, blockSuggestions, failedSuggestion, CHILD, RUNNING, base, genericError, paidError, limitError, done } from "./helpers-1"
import { permissions, server, diff } from "./helpers-2"
import { blocks } from "./helpers-3"
import { child, active, data, css } from "./helpers-4"
import { ChartRenderersSection } from "./chart-section"
type Story = StoryObj


export const SearchPreviews: Story = {
  name: "Block Matrix",
  render: (args: { toolState: "expanded" | "collapsed" }) => {
    const [version, setVersion] = createSignal(1)
    createEffect(() => {
      const open = args.toolState === "expanded"
      for (const part of blocks) {
        if (part.type !== "tool") continue
        writeToolOpen(`${part.tool}:${part.callID}`, open)
        writeToolOpen(`${part.tool}:${part.id}`, open)
      }
      setVersion((value) => value + 1)
    })
    const session = {
      ...mockSessionValue({
        id: SID,
        permissions,
        questions: [...blockQuestions, standaloneQuestion],
        status: "busy",
        suggestions: [...blockSuggestions, failedSuggestion],
      }),
      getSessionToolParts: (id: string) => (id === CHILD ? child : id === RUNNING ? active : []),
      getSessionToolCount: (id: string) => (id === CHILD ? child.length : id === RUNNING ? active.length : 0),
      scopedPermissions: () => permissions,
      suggestionErrors: () => new Set([failedSuggestion.id]),
    }
    const retry = {
      ...session,
      busyTiming: () => undefined,
      permissions: () => [],
      questions: () => [],
      statusInfo: () => ({ type: "retry", attempt: 2, message: "Rate limited", next: 0 }),
      suggestions: () => [],
    }
    const offline = {
      ...retry,
      statusInfo: () => ({ type: "offline", message: "Connection lost. Waiting to reconnect." }),
    }
    const limit = {
      ...session,
      closeReason: () => "completed",
      status: () => "idle",
      visibleMessages: () => [{ ...base, finish: "length" }],
    }
    const filtered = {
      ...limit,
      visibleMessages: () => [{ ...base, finish: "content-filter" }],
    }
    const interrupted = {
      ...limit,
      closeReason: () => "interrupted",
      visibleMessages: () => [base],
    }
    const reverted = {
      ...limit,
      revert: () => ({ messageID: "tool-call-lab-user-message" }),
      revertedCount: () => 2,
      summary: () => ({ diffs: [{ file: "src/app.ts", additions: 4, deletions: 1 }] }),
      userMessages: () => [{ id: "tool-call-lab-user-message" }, { id: "tool-call-lab-user-message-next" }],
    }
    const conversationOnly = {
      ...reverted,
      revert: () => ({ messageID: "tool-call-lab-user-message", workspace: "snapshots-disabled" as const }),
      summary: () => undefined,
    }

    return (
      <StoryProviders
        data={data}
        noPadding
        onOpenDiff={() => undefined}
        onOpenFile={() => undefined}
        permissions={permissions}
        questions={[...blockQuestions, standaloneQuestion]}
        sessionID={SID}
        status="busy"
        suggestions={[...blockSuggestions, failedSuggestion]}
      >
        <SessionContext.Provider value={session as any}>
          <style>{css}</style>
          <div class="tool-call-lab-search-previews">
            <section class="tool-call-lab-panel tool-call-lab-panel-wide">
              <div class="tool-call-lab-stack">
                <div class="vscode-session-turn-assistant">
                  <For each={[version()]}>{() => <AssistantMessage message={base} parts={blocks} />}</For>
                </div>
              </div>
            </section>
            <section class="tool-call-lab-panel tool-call-lab-panel-wide">
              <div class="tool-call-lab-panel-header">
                <span class="tool-call-lab-panel-title">Interactive action surfaces</span>
                <span class="tool-call-lab-panel-note">
                  Permission, question, and suggestion docks rendered with their production components.
                </span>
              </div>
              <div class="tool-call-lab-stack">
                <div class="tool-call-lab-example">
                  <span class="tool-call-lab-example-label">Turn diff summary</span>
                  <ServerContext.Provider value={server as any}>
                    <TranscriptRowView row={diff} />
                  </ServerContext.Provider>
                </div>
                <div class="tool-call-lab-example">
                  <span class="tool-call-lab-example-label">Command permission</span>
                  <PermissionDock request={permissions[0]} responding={false} onDecide={() => undefined} />
                </div>
                <div class="tool-call-lab-example">
                  <span class="tool-call-lab-example-label">Edit permission with diff</span>
                  <PermissionDock request={permissions[1]} responding={false} onDecide={() => undefined} />
                </div>
                <div class="tool-call-lab-example">
                  <span class="tool-call-lab-example-label">Subagent permission</span>
                  <PermissionDock request={permissions[2]} responding={false} onDecide={() => undefined} />
                </div>
                <div class="tool-call-lab-example">
                  <span class="tool-call-lab-example-label">Standalone multi-select question</span>
                  <QuestionDock request={standaloneQuestion} />
                </div>
                <div class="tool-call-lab-example">
                  <span class="tool-call-lab-example-label">Failed suggestion response</span>
                  <SuggestBar request={failedSuggestion} />
                </div>
              </div>
            </section>
            <section class="tool-call-lab-panel tool-call-lab-panel-wide">
              <div class="tool-call-lab-panel-header">
                <span class="tool-call-lab-panel-title">Session status and recovery</span>
                <span class="tool-call-lab-panel-note">
                  Retry, offline, revert, startup failure, and abnormal terminal outcomes.
                </span>
              </div>
              <div class="tool-call-lab-stack">
                <div class="tool-call-lab-example">
                  <span class="tool-call-lab-example-label">Retry countdown</span>
                  <SessionContext.Provider value={retry as any}>
                    <WorkingIndicator />
                  </SessionContext.Provider>
                </div>
                <div class="tool-call-lab-example">
                  <span class="tool-call-lab-example-label">Offline recovery</span>
                  <SessionContext.Provider value={offline as any}>
                    <WorkingIndicator />
                  </SessionContext.Provider>
                </div>
                <div class="tool-call-lab-example">
                  <span class="tool-call-lab-example-label">Reverted messages</span>
                  <SessionContext.Provider value={reverted as any}>
                    <RevertBanner />
                  </SessionContext.Provider>
                </div>
                <div class="tool-call-lab-example">
                  <span class="tool-call-lab-example-label">Conversation-only revert</span>
                  <SessionContext.Provider value={conversationOnly as any}>
                    <RevertBanner />
                  </SessionContext.Provider>
                </div>
                <div class="tool-call-lab-example">
                  <span class="tool-call-lab-example-label">Token limit outcome</span>
                  <SessionContext.Provider value={limit as any}>
                    <TurnOutcome />
                  </SessionContext.Provider>
                </div>
                <div class="tool-call-lab-example">
                  <span class="tool-call-lab-example-label">Content-filtered outcome</span>
                  <SessionContext.Provider value={filtered as any}>
                    <TurnOutcome />
                  </SessionContext.Provider>
                </div>
                <div class="tool-call-lab-example">
                  <span class="tool-call-lab-example-label">Interrupted outcome</span>
                  <SessionContext.Provider value={interrupted as any}>
                    <TurnOutcome />
                  </SessionContext.Provider>
                </div>
                <div class="tool-call-lab-example">
                  <span class="tool-call-lab-example-label">CLI startup failure</span>
                  <StartupErrorBanner
                    errorMessage="Failed to start the aks_copilot CLI"
                    errorDetails="spawn /path/to/kilo ENOENT"
                  />
                </div>
              </div>
            </section>
            <section class="tool-call-lab-panel tool-call-lab-panel-wide">
              <div class="tool-call-lab-panel-header">
                <span class="tool-call-lab-panel-title">Assistant error families</span>
                <span class="tool-call-lab-panel-note">
                  Generic provider errors and aks_copilot authentication or promotion actions.
                </span>
              </div>
              <div class="tool-call-lab-stack">
                <div class="tool-call-lab-example">
                  <span class="tool-call-lab-example-label">Generic error</span>
                  <ErrorDisplay error={genericError} />
                </div>
                <div class="tool-call-lab-example">
                  <span class="tool-call-lab-example-label">Paid model authentication</span>
                  <ErrorDisplay error={paidError} onLogin={() => undefined} />
                </div>
                <div class="tool-call-lab-example">
                  <span class="tool-call-lab-example-label">Promotion limit</span>
                  <ErrorDisplay error={limitError} onLogin={() => undefined} />
                </div>
              </div>
            </section>
            <ChartRenderersSection />
          </div>
        </SessionContext.Provider>
      </StoryProviders>
    )
  },
}