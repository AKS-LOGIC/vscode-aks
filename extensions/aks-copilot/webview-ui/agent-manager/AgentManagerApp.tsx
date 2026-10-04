/** @jsxImportSource solid-js */

import { type Component } from "solid-js"
import {} from "@thisbeyond/solid-dnd"
import { ProviderShell } from "../src/context/provider-shell"
import { WorktreeModeProvider } from "../src/context/worktree-mode"
import { DiffStyleProvider } from "../src/context/diff-style"
import { DataBridge } from "../src/components/shared/DataBridge"
import type { Ctx } from "./agent-manager-app/context"
import { setupCoreState } from "./agent-manager-app/core-state"
import { setupPanels } from "./agent-manager-app/panels"
import { setupFocus } from "./agent-manager-app/focus"
import { setupReviewApply } from "./agent-manager-app/review-apply"
import { setupTabs } from "./agent-manager-app/tabs"
import { setupSessions } from "./agent-manager-app/sessions"
import { setupSidebarNav } from "./agent-manager-app/sidebar-nav"
import { setupWorktreeNav } from "./agent-manager-app/worktree-nav"
import { setupStateRouter } from "./agent-manager-app/state-router"
import { setupMessagesWindow } from "./agent-manager-app/messages-window"
import { setupMessagesSubs } from "./agent-manager-app/messages-subs"
import { setupDiffReview } from "./agent-manager-app/diff-review"
import { setupWorktreeActions } from "./agent-manager-app/worktree-actions"
import { setupTabRuntime } from "./agent-manager-app/tab-runtime"
import { setupTabUi } from "./agent-manager-app/tab-ui"
import { AppLayout } from "./agent-manager-app/app-layout"
import "./agent-manager.css"
import "./agent-manager-review.css"

const AgentManagerContent: Component = () => {
  const ctx: Ctx = {}
  setupCoreState(ctx)
  setupPanels(ctx)
  setupFocus(ctx)
  setupReviewApply(ctx)
  setupTabs(ctx)
  setupSessions(ctx)
  setupSidebarNav(ctx)
  setupWorktreeNav(ctx)
  setupStateRouter(ctx)
  setupMessagesWindow(ctx)
  setupMessagesSubs(ctx)
  setupDiffReview(ctx)
  setupWorktreeActions(ctx)
  setupTabRuntime(ctx)
  setupTabUi(ctx)
  return <AppLayout ctx={ctx} />
}

export const AgentManagerApp: Component = () => (
  <ProviderShell.Root>
    <ProviderShell.Session>
      <ProviderShell.Chat>
        <WorktreeModeProvider>
          <DiffStyleProvider>
            <DataBridge>
              <AgentManagerContent />
            </DataBridge>
          </DiffStyleProvider>
        </WorktreeModeProvider>
      </ProviderShell.Chat>
    </ProviderShell.Session>
  </ProviderShell.Root>
)
