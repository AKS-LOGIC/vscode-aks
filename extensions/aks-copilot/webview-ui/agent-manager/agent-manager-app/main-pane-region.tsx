/** @jsxImportSource solid-js */
import { Button } from "@aks-copilot/ui/button"
import { ChatView } from "../../src/components/chat"
import { Icon } from "@aks-copilot/ui/icon"
import { LOCAL } from "../navigate"
import { Show, type Component } from "solid-js"
import { Spinner } from "@aks-copilot/ui/spinner"
import { hasQuestionOption } from "../focus"
import { renderTerminalLayer } from "../tab-rendering"
import type { Ctx } from "./context"

export const MainPaneRegion: Component<{ ctx: Ctx }> = (props) => {
  const $ctx = props.ctx
  return (
    <div class={`am-main-pane ${$ctx.terms.activeId() ? "am-main-pane-terminal-active" : ""}`}>
      {renderTerminalLayer({
        state: $ctx.terms,
        onFocusPrompt: $ctx.focusCtl.focus,
        onFocusChange: $ctx.focusCtl.report,
      })}
      <Show when={$ctx.contextEmpty()}>
        <div class="am-empty-state">
          <Show
            when={!$ctx.settingUpSelection()}
            fallback={
              <>
                <Spinner class="am-setup-spinner" />
                <div class="am-empty-state-text">
                  {$ctx.settingUpSelection()?.message ?? $ctx.t("agentManager.setup.settingUp")}
                </div>
              </>
            }
          >
            <div class="am-empty-state-icon">
              <Icon name="branch" size="large" />
            </div>
            <div class="am-empty-state-text">{$ctx.t("agentManager.session.noSessions")}</div>
            <Button variant="primary" size="small" onClick={$ctx.handleAddSession}>
              {$ctx.t("agentManager.session.new")}
              <span class="am-shortcut-hint">{$ctx.kb().newTab ?? ""}</span>
            </Button>
          </Show>
        </div>
      </Show>
      <div class="am-chat-wrapper" classList={{ "am-chat-wrapper-hidden": $ctx.contextEmpty() }}>
        <ChatView
          projectId={$ctx.currentProjectId()}
          worktrees={$ctx.references}
          emptyState={$ctx.intro.render}
          introduction={$ctx.intro.visible()}
          onForkMessage={$ctx.readOnly() ? undefined : $ctx.handleForkSession}
          onForkSession={$ctx.readOnly() ? undefined : $ctx.handleForkSession}
          onSelectSession={$ctx.focusExistingSession}
          isSessionOpen={(id) =>
            $ctx.localSessionIDs().includes(id) || $ctx.managedSessions().some((entry) => entry.id === id)
          }
          readonly={$ctx.readOnly()}
          continueInWorktree={$ctx.selection() === LOCAL}
          worktree={$ctx.worktrees().some((wt) => wt.id === $ctx.selection())}
          onUpdateBase={$ctx.update}
          promptBoxId={`agent-manager:${$ctx.selection() ?? "unassigned"}`}
          terminalContext={() => $ctx.selection() ?? undefined}
          deferFocusToQuestion={hasQuestionOption}
          pendingSessionID={$ctx.selection() === LOCAL ? $ctx.activePendingId() : undefined}
          focusOnDraftChange={$ctx.focusOnDraftChange}
          onFocusChange={$ctx.focusCtl.prompt}
          resolveEmbeddedTerminal={$ctx.resolveTerminal}
        />
        <Show when={$ctx.readOnly()}>
          <div class="am-readonly-banner">
            <Icon name="branch" size="small" />
            <span class="am-readonly-text">{$ctx.t("agentManager.session.readonly")}</span>
            <Button
              variant="secondary"
              size="small"
              onClick={() => {
                if (!$ctx.loaded()) return
                const sid = $ctx.session.currentSessionID()
                if (!sid) return
                $ctx.metrics.track("open_session_locally", "readonly_banner")
                $ctx.openLocally(sid)
              }}
            >
              {$ctx.t("agentManager.session.openLocally")}
            </Button>
            <Button
              variant="primary"
              size="small"
              onClick={() => {
                if (!$ctx.loaded()) return
                const sid = $ctx.session.currentSessionID()
                if (!sid) return
                $ctx.metrics.track("promote_session", "readonly_banner")
                $ctx.vscode.postMessage({ type: "agentManager.promoteSession", sessionId: sid })
              }}
            >
              {$ctx.t("agentManager.session.openInWorktree")}
            </Button>
          </div>
        </Show>
      </div>
    </div>
  )
}
