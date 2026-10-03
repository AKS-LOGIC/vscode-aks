/** @jsxImportSource solid-js */
/**
 * Composite visual regression stories for the aks-copilot-vscode webview.
 *
 * These test the *composed* UI — how aks-copilot-ui components look together
 * in the extension webview context with extension-specific styling,
 * inline permission prompts, and tool card overrides.
 */

import type { Meta, StoryObj } from "storybook-solidjs-vite"
import type { AssistantMessage as SDKAssistantMessage, ReasoningPart, TextPart, ToolPart } from "@aks-copilot/sdk/v2"
import { StoryProviders, defaultMockData, mockSessionValue } from "../StoryProviders"
import { AssistantMessage } from "../../components/chat/AssistantMessage"
import { For } from "solid-js"
import { createStore } from "solid-js/store"
import { TranscriptRowView } from "../../components/chat/TranscriptRow"
import { messageTurns } from "../../context/session-queue"
import { transcriptRows } from "../../context/transcript-rows"
import { ChatView } from "../../components/chat/ChatView"
import { Part } from "@aks-copilot/ui/message-part"
import { AgentAvatarPalette } from "@aks-copilot/ui/agent-avatar"
import { registerVscodeToolOverrides } from "../../components/chat/VscodeToolOverrides"
import { SessionContext } from "../../context/session"
import { ServerContext } from "../../context/server"
import type { PermissionRequest, QuestionRequest } from "../../types/messages"
import { globPermission, SESSION_ID, bashPermission, readCompleted, globCompleted, grepCompleted, lsCompleted, baseAssistantMessage, ASST_MSG_ID, titleOnlyReasoning, textPart, now, backgroundStartPending, backgroundStartCompleted, backgroundLogsCompleted } from "./helpers-1"
import { skillShellPermission, dockPermission, todoWritePermission, questionRequest, dataWith } from "./helpers-2"
type Story = StoryObj


// ---------------------------------------------------------------------------
// 1. Permission dock — glob (above chatbox)
// ---------------------------------------------------------------------------

export const GlobWithPermission: Story = {
  name: "Permission Dock — glob above chatbox",
  render: () => {
    const perms = [globPermission]
    const session = {
      ...mockSessionValue({ id: SESSION_ID, status: "busy", permissions: perms }),
      messages: () => [{ id: "msg-001" }] as any[],
    }
    return (
      <StoryProviders permissions={perms} sessionID={SESSION_ID} status="busy" noPadding>
        <SessionContext.Provider value={session as any}>
          <div style={{ width: "100%", height: "300px", display: "flex", "flex-direction": "column" }}>
            <ChatView />
          </div>
        </SessionContext.Provider>
      </StoryProviders>
    )
  },
}

// ---------------------------------------------------------------------------
// 2. Permission dock — bash (above chatbox)
// ---------------------------------------------------------------------------

export const BashWithPermission: Story = {
  name: "Permission Dock — bash above chatbox",
  render: () => {
    const perms = [bashPermission]
    const session = {
      ...mockSessionValue({ id: SESSION_ID, status: "busy", permissions: perms }),
      messages: () => [{ id: "msg-001" }] as any[],
    }
    return (
      <StoryProviders permissions={perms} sessionID={SESSION_ID} status="busy" noPadding>
        <SessionContext.Provider value={session as any}>
          <div style={{ width: "100%", height: "300px", display: "flex", "flex-direction": "column" }}>
            <ChatView />
          </div>
        </SessionContext.Provider>
      </StoryProviders>
    )
  },
}

// ---------------------------------------------------------------------------
// 2b. Permission dock — skill shell batch (command list, Allow/Reject, no rules)
// ---------------------------------------------------------------------------

export const PermissionDockSkillShell: Story = {
  name: "Permission Dock — skill shell commands",
  render: () => {
    const perms = [skillShellPermission]
    const session = {
      ...mockSessionValue({ id: SESSION_ID, status: "busy", permissions: perms }),
      messages: () => [{ id: "msg-001" }] as any[],
    }
    return (
      <StoryProviders permissions={perms} sessionID={SESSION_ID} status="busy" noPadding>
        <SessionContext.Provider value={session as any}>
          <div style={{ width: "100%", height: "300px", display: "flex", "flex-direction": "column" }}>
            <ChatView />
          </div>
        </SessionContext.Provider>
      </StoryProviders>
    )
  },
}

// ---------------------------------------------------------------------------
// 3. Permission dock — write with file patterns (above chatbox)
// ---------------------------------------------------------------------------

export const PermissionDockWrite: Story = {
  name: "Permission Dock — write with patterns",
  render: () => {
    const perms = [dockPermission]
    const session = {
      ...mockSessionValue({ id: SESSION_ID, status: "busy", permissions: perms }),
      messages: () => [{ id: "msg-001" }] as any[],
    }
    return (
      <StoryProviders permissions={perms} sessionID={SESSION_ID} status="busy" noPadding>
        <SessionContext.Provider value={session as any}>
          <div style={{ width: "100%", height: "350px", display: "flex", "flex-direction": "column" }}>
            <ChatView />
          </div>
        </SessionContext.Provider>
      </StoryProviders>
    )
  },
}

// ---------------------------------------------------------------------------
// 3b. Permission dock — todowrite (above chatbox)
// ---------------------------------------------------------------------------

export const PermissionDockTodo: Story = {
  name: "Permission Dock — todowrite above chatbox",
  render: () => {
    const perms = [todoWritePermission]
    const session = {
      ...mockSessionValue({ id: SESSION_ID, status: "busy", permissions: perms }),
      messages: () => [{ id: "msg-001" }] as any[],
    }
    return (
      <StoryProviders permissions={perms} sessionID={SESSION_ID} status="busy" noPadding>
        <SessionContext.Provider value={session as any}>
          <div style={{ width: "100%", height: "300px", display: "flex", "flex-direction": "column" }}>
            <ChatView />
          </div>
        </SessionContext.Provider>
      </StoryProviders>
    )
  },
}

// ---------------------------------------------------------------------------
// 3c. Question dock above chatbox
// ---------------------------------------------------------------------------

export const QuestionAboveChatbox: Story = {
  name: "Question Dock — above chatbox",
  render: () => {
    const qs = [questionRequest]
    const session = {
      ...mockSessionValue({ id: SESSION_ID, status: "busy", questions: qs }),
      messages: () => [{ id: "msg-001" }] as any[],
    }
    return (
      <StoryProviders questions={qs} sessionID={SESSION_ID} status="busy" noPadding>
        <SessionContext.Provider value={session as any}>
          <div style={{ width: "100%", height: "500px", display: "flex", "flex-direction": "column" }}>
            <ChatView />
          </div>
        </SessionContext.Provider>
      </StoryProviders>
    )
  },
}

// ---------------------------------------------------------------------------
// 4. Tool cards — read, glob, grep, ls
// ---------------------------------------------------------------------------

export const ToolCards: Story = {
  name: "Tool Cards",
  render: () => {
    const data = dataWith([readCompleted, globCompleted, grepCompleted, lsCompleted])
    return (
      <StoryProviders data={data} sessionID={SESSION_ID}>
        <AssistantMessage message={baseAssistantMessage} />
      </StoryProviders>
    )
  },
}

export const TimelineHighlightedTool: Story = {
  name: "Task Timeline — highlighted tool",
  render: () => {
    const data = dataWith([readCompleted])
    return (
      <StoryProviders data={data} sessionID={SESSION_ID}>
        <div class="vscode-session-turn" data-row="assistant">
          <div class="vscode-session-turn-assistant">
            <AssistantMessage
              message={baseAssistantMessage}
              highlight={() => ({ msgId: ASST_MSG_ID, partId: readCompleted.id })}
            />
          </div>
        </div>
      </StoryProviders>
    )
  },
}

export const TitleOnlyReasoning: Story = {
  name: "Reasoning - title only",
  render: () => {
    const data = dataWith([titleOnlyReasoning, textPart])
    return (
      <StoryProviders data={data} sessionID={SESSION_ID}>
        <AssistantMessage message={baseAssistantMessage} />
      </StoryProviders>
    )
  },
}

export const StreamingReasoning: Story = {
  name: "Reasoning - streaming then finished",
  render: () => {
    const [part, setPart] = createStore<ReasoningPart>({
      id: "part-reasoning-stream",
      sessionID: SESSION_ID,
      messageID: ASST_MSG_ID,
      type: "reasoning",
      text: "**Checking the streaming layout**\n\nInspect how the block behaves while the text grows.",
      time: { start: now - 1000 },
    })
    return (
      <StoryProviders data={dataWith([part])} sessionID={SESSION_ID} status="busy">
        <div data-testid="reasoning-stream-host">
          <button
            type="button"
            data-testid="reasoning-append"
            onClick={() => setPart("text", (value) => `${value} ${"More reasoning output. ".repeat(6)}`)}
          >
            Append reasoning
          </button>
          <button
            type="button"
            data-testid="reasoning-finish"
            onClick={() => setPart("time", { start: now - 1000, end: now })}
          >
            Finish reasoning
          </button>
          <AssistantMessage message={baseAssistantMessage} />
        </div>
      </StoryProviders>
    )
  },
}

export const BackgroundProcessToolCards: Story = {
  name: "Tool Cards — background process",
  render: () => {
    const data = dataWith([backgroundStartPending, backgroundStartCompleted, backgroundLogsCompleted])
    return (
      <StoryProviders data={data} sessionID={SESSION_ID} status="busy">
        <AssistantMessage message={baseAssistantMessage} />
      </StoryProviders>
    )
  },
}