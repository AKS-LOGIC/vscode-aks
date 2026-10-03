/** @jsxImportSource solid-js */
import HistoryView from "../../src/components/history/HistoryView"
import { Icon } from "@aks-copilot/ui/icon"
import { LOCAL } from "../navigate"
import { Show, type Component } from "solid-js"
import { SidePanel } from "../side-panel-layout"
import { Spinner } from "@aks-copilot/ui/spinner"
import { TabBar } from "../TabBar"
import type { Ctx } from "./context"

export const DetailHeadRegion: Component<{ ctx: Ctx }> = (props) => {
  const $ctx = props.ctx
  return (
    <>
      <TabBar
        t={$ctx.t}
        bindings={$ctx.kb}
        selection={$ctx.selection}
        empty={() => $ctx.restricted() || $ctx.contextEmpty()}
        collapsed={$ctx.sidebarCollapsed()}
        onToggleSidebar={$ctx.toggleSidebar}
        scroll={$ctx.tabScroll}
        ids={$ctx.tabIds}
        renderTab={$ctx.renderTabById}
        newTab={$ctx.renderAddTab}
        onDragStart={$ctx.drag.start}
        onDragEnd={$ctx.drag.end}
        onDragOver={$ctx.drag.over}
        onRelease={$ctx.releaseTabs}
        overlay={$ctx.drag.overlay}
        localStats={$ctx.localStats}
        worktreeStats={$ctx.worktreeStats}
        applyState={$ctx.apply.applyStateForSelection}
        reviewScope={$ctx.review.scope}
        onApply={$ctx.metrics.click("apply_to_local", "tab_toolbar", $ctx.openApplyDialog)}
        onOpen={$ctx.openWindow}
        runStatuses={$ctx.runStatuses}
        runConfigured={$ctx.runScriptConfigured}
        onRun={(id) => $ctx.runWorktree(id, $ctx.sideCtl.destination())}
        onConfigureRun={$ctx.configureRunScript}
        diffOpen={$ctx.diffOpen}
        reviewActive={$ctx.reviewActive}
        onToggleDiff={$ctx.diffPanels.toggleToolbar}
        {...$ctx.browser.tabs}
        onToggleBrowser={$ctx.metrics.click("browser", "tab_toolbar", $ctx.browser.tabs.onToggleBrowser, () => ({
          action: $ctx.browser.tabs.browserOpen() ? "close" : "open",
        }))}
        prStatus={() => $ctx.activePR()?.pr}
        prOpen={$ctx.prOpen}
        onTogglePR={$ctx.metrics.click("pull_request", "tab_toolbar", $ctx.togglePRPanel, () => ({
          action: $ctx.prOpen() ? "close" : "open",
        }))}
        documentsOpen={$ctx.documentInspector.isOpen}
        documentsAvailable={$ctx.documentInspector.available}
        onToggleDocuments={$ctx.metrics.click("documents", "tab_toolbar", $ctx.documentInspector.toggle, () => ({
          action: $ctx.documentInspector.isOpen() ? "close" : "open",
        }))}
        subagentsAvailable={() => $ctx.subagentCtl.tabs.tabs().length > 0 || $ctx.subagentCtl.toolbar.available().length > 0}
        subagentsOpen={() => $ctx.sidePanel() === SidePanel.Subagents}
        onToggleSubagents={$ctx.metrics.click("subagents", "tab_toolbar", $ctx.subagentCtl.toolbar.toggle, () => ({
          action: $ctx.sidePanel() === SidePanel.Subagents ? "close" : "open",
        }))}
        terminalDestination={$ctx.sideCtl.destination}
        terminalDestinationActive={() => $ctx.sidePanel() === SidePanel.Terminal}
        terminalKeybind={() => $ctx.kb().showTerminal ?? ""}
        onTerminalDestinationOpen={() => {
          $ctx.cancelAmbientSetup()
          $ctx.sideCtl.openPreferred("tab_toolbar")
        }}
        onTerminalDestinationChoose={$ctx.sideCtl.choose}
        track={$ctx.metrics.click}
      />

      <Show when={$ctx.restricted()}>
        <div class="am-empty-state am-restricted-state" role="status">
          <div class="am-empty-state-text">{$ctx.t("agentManager.project.restricted")}</div>
        </div>
      </Show>

      <Show when={$ctx.overlay()}>
        {(state) => (
          <div class="am-setup-overlay">
            <div class="am-setup-card">
              <Icon name="branch" size="large" />
              <div class="am-setup-title">
                {state().error ? $ctx.t("agentManager.setup.failed") : $ctx.t("agentManager.setup.settingUp")}
              </div>
              <Show when={state().branch}>
                <div class="am-setup-branch">{state().branch}</div>
              </Show>
              <div class="am-setup-status">
                <Show when={!state().error} fallback={<Icon name="circle-x" size="small" />}>
                  <Spinner class="am-setup-spinner" />
                </Show>
                <span>
                  {state().errorCode ? $ctx.t(`agentManager.setup.error.${state().errorCode}`) : state().message}
                </span>
              </div>
            </div>
          </div>
        )}
      </Show>
      <Show when={!$ctx.restricted() && $ctx.history()}>
        <HistoryView
          onSelectSession={(id) => {
            if ($ctx.addSessionToCurrentWorktree(id)) return
            $ctx.closeHistory()
            if ($ctx.localSessionIDs().includes(id)) {
              $ctx.saveTabMemory()
              $ctx.session.selectSession(id)
              $ctx.setSelection(LOCAL)
              $ctx.requestChatFocus(true)
              return true
            }
            const ms = $ctx.worktreeSessionIds().has(id) ? $ctx.managedSessions().find((s) => s.id === id) : undefined
            if (ms?.worktreeId) {
              $ctx.selectWorktree(ms.worktreeId)
              $ctx.session.selectSession(id)
              $ctx.setReviewActive(false)
              $ctx.requestChatFocus()
              return true
            }
            $ctx.openLocally(id)
            return true
          }}
          onBack={$ctx.closeHistory}
          worktreeSessionIds={$ctx.historyProject() ? undefined : $ctx.activeWorktreeSessionIds}
          sessionIds={$ctx.historySessionIds}
          rowActions={$ctx.historyRowActions}
        />
      </Show>
    </>
  )
}
