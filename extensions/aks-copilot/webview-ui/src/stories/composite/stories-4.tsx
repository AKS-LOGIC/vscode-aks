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
import { SESSION_ID, now, baseAssistantMessage, ASST_MSG_ID, textPart } from "./helpers-1"
import { USER_MSG_ID, mockDiffs } from "./helpers-3"
type Story = StoryObj


export const DiffSummaryCollapsed: Story = {
  name: "Diff Summary — Modified N files",
  render: () => {
    const data = {
      ...defaultMockData,
      message: {
        [SESSION_ID]: [
          {
            id: USER_MSG_ID,
            sessionID: SESSION_ID,
            role: "user" as const,
            createdAt: new Date(now - 10000).toISOString(),
            time: { created: now - 10000 },
            summary: { diffs: mockDiffs },
          },
          { ...baseAssistantMessage, parentID: USER_MSG_ID, createdAt: new Date(now - 9000).toISOString() },
        ],
      },
      part: {
        [USER_MSG_ID]: [
          {
            id: "part-user-text",
            sessionID: SESSION_ID,
            messageID: USER_MSG_ID,
            type: "text" as const,
            text: "Fix the bug",
          },
        ],
        [ASST_MSG_ID]: [textPart],
      },
    }
    const parts = new Map(Object.entries(data.part))
    const session = {
      ...mockSessionValue({ id: SESSION_ID, status: "idle" }),
      messages: () => data.message[SESSION_ID],
    }
    const server = {
      connectionState: () => "connected" as const,
      serverInfo: () => undefined,
      extensionVersion: () => "1.0.0",
      errorMessage: () => undefined,
      errorDetails: () => undefined,
      isConnected: () => true,
      profileData: () => null,
      deviceAuth: () => ({ status: "idle" as const }),
      startLogin: () => {},
      goToLogin: () => {},
      vscodeLanguage: () => "en",
      languageOverride: () => undefined,
      workspaceDirectory: () => "/project",
      gitInstalled: () => true,
    }
    return (
      <StoryProviders data={data} sessionID={SESSION_ID} status="idle" noPadding>
        <ServerContext.Provider value={server as any}>
          <SessionContext.Provider value={session as any}>
            <div style={{ width: "380px", padding: "12px" }}>
              <For each={transcriptRows(messageTurns(data.message[SESSION_ID]), (id) => parts.get(id) ?? [])}>
                {(row) => <TranscriptRowView row={row} />}
              </For>
            </div>
          </SessionContext.Provider>
        </ServerContext.Provider>
      </StoryProviders>
    )
  },
}