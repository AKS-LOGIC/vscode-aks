/** @jsxImportSource solid-js */
import { LOCAL, adjacentHint } from "../navigate"
import { REVIEW_TAB_ID } from "../tab-ids"
import { SidePanel } from "../side-panel-layout"
import { label } from "../../../src/shared/session-activity"
import { renderNewTabButton, renderTab } from "../tab-rendering"
import type { Ctx } from "./context"

export function setupTabUi ($ctx: Ctx) {
  const closeActiveTab = () => {
    if ($ctx.sidePanel() === SidePanel.Subagents && $ctx.subagents.active()) {
      $ctx.subagents.close($ctx.subagents.active()!)
      return
    }
    // A focused side terminal owns Cmd+W while its panel is visible.
    // Closing a chat tab out from under the user's cursor would be surprising.
    if ($ctx.sidePanel() === SidePanel.Terminal && $ctx.terms.sideFocusedId()) {
      if ($ctx.sideCtl.close()) return
    }
    if ($ctx.termHandlers.closeFocused()) {
      $ctx.tabFocus.restore()
      return
    }
    if ($ctx.termHandlers.closeActive()) {
      $ctx.tabFocus.restore()
      return
    }
    if ($ctx.reviewActive()) {
      $ctx.closeReviewTab()
      return
    }
    const tabs = $ctx.activeTabs()
    if (tabs.length === 0) {
      closeSelectedWorktree()
      return
    }
    const current = $ctx.session.currentSessionID()
    const pending = $ctx.activePendingId()
    const target = current
      ? tabs.find((s) => s.id === current)
      : pending
        ? tabs.find((s) => s.id === pending)
        : undefined
    if (!target) return
    $ctx.handleCloseTab(target.id)
  }
  $ctx.closeActiveTab = closeActiveTab

  // Close the currently selected worktree with a confirmation dialog
  const closeSelectedWorktree = () => {
    const sel = $ctx.selection()
    if (!sel || sel === LOCAL) return
    $ctx.confirmDeleteWorktree(sel)
  }
  $ctx.closeSelectedWorktree = closeSelectedWorktree

  const renderTabById = (id: string) =>
    renderTab(id, {
      terms: $ctx.terms,
      REVIEW_TAB_ID,
      tabIds: $ctx.tabIds,
      kb: $ctx.kb,
      reviewActive: $ctx.reviewActive,
      currentSessionID: () => $ctx.session.currentSessionID(),
      activePendingId: $ctx.activePendingId,
      visibleTabId: $ctx.visibleTabId,
      isPending: $ctx.isPending,
      activityFor: (id) => $ctx.session.activityFor(id),
      stateLabel: (state) => $ctx.t(label(state)),
      tabLookup: $ctx.tabLookup,
      adjacentHint,
      activateTerminal: $ctx.termHandlers.activate,
      deactivateTerminal: $ctx.termHandlers.deactivate,
      closeTerminal: (id) => $ctx.tabFocus.run(() => $ctx.termHandlers.closeTerminal(id)),
      terminalMiddleClick: (id, event) => $ctx.tabFocus.middle(event, () => $ctx.termHandlers.middleClick(id, event)),
      closeReview: $ctx.closeReviewTab,
      reviewMiddleClick: $ctx.handleReviewTabMouseDown,
      selectReviewTab: () => $ctx.setReviewActive(true),
      selectSessionTab: $ctx.selectSessionTab,
      sessionMiddleClick: $ctx.handleTabMouseDown,
      sessionClose: $ctx.handleCloseTab,
      sessionFork: $ctx.handleForkSession,
      ...$ctx.tabState.tab,
      onTabKey: $ctx.tabFocus.key,
      reviewLabel: $ctx.t("session.tab.review"),
      reviewTooltip: $ctx.t("command.review.toggle"),
    })
  $ctx.renderTabById = renderTabById

  const renderAddTab = () =>
    renderNewTabButton({
      contextSelected: () => $ctx.selection() !== null,
      kb: $ctx.kb,
      newSessionLabel: $ctx.t("agentManager.session.new"),
      newTerminalLabel: $ctx.t("agentManager.terminal.new"),
      newSessionMenuLabel: $ctx.t("agentManager.session.newSession"),
      moreOptionsLabel: $ctx.t("agentManager.tab.newOptions"),
      onNewSession: $ctx.metrics.click("new_session", "tab_bar", $ctx.handleAddSession),
      onNewTerminal: $ctx.metrics.click("embedded_terminal", "new_tab_menu", () => $ctx.termHandlers.requestNew()),
    })
  $ctx.renderAddTab = renderAddTab
}
