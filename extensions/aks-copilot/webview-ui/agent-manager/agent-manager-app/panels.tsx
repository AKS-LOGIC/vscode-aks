/** @jsxImportSource solid-js */
import { LOCAL } from "../navigate"
import { SidePanel, clampPanelWidth, createPanelResize } from "../side-panel-layout"
import { createAgentManagerEditPreview, previewMatchesContext, sessionTreeContains, sessionWorktree } from "../edit-preview"
import { createBrowserPanel } from "../BrowserPanel"
import { createDocumentInspector } from "../../documents/state"
import { createEffect, createMemo, createSignal, on, type Setter } from "solid-js"
import { createMarkdownRender } from "../review-preferences"
import { createProjectLive } from "../project/live"
import { createReviewComposers } from "../review-composers"
import { createReviewState } from "../project/review-state"
import { createSidePanel } from "../side-panel-state"
import { createSubagentController } from "../subagent-tabs"
import { createWorktreeDiffs } from "../worktree-diffs"
import { readFontSize } from "../../src/font-size"
import { setupVisible } from "../project/progress"
import { type RunStatus, type TerminalFont } from "../../src/types/messages"
import { useDiffStyle } from "../../src/context/diff-style"
import type { Ctx } from "./context"

export function setupPanels ($ctx: Ctx) {
  const [reviewActive, setReviewActive] = createSignal(false)
  $ctx.reviewActive = reviewActive
  $ctx.setReviewActive = setReviewActive
  const panels = createSidePanel({
    project: $ctx.currentProjectId,
    selection: $ctx.selection,
    current: $ctx.session.currentSessionID,
    visible: (panel) => {
      if ($ctx.history() || reviewActive()) return false
      if (panel === SidePanel.Diff)
        return (
          !setupVisible($ctx.setup(), $ctx.currentProjectId(), $ctx.selection()) &&
          $ctx.busyWorktrees().get($ctx.selection() ?? "")?.reason !== "setting-up"
        )
      if (panel === SidePanel.PR) return !!activePR()
      if (panel === SidePanel.Browser) return browser.tabs.browserAutomation()
      if (panel === SidePanel.Subagents) return subagents.tabs().length > 0
      if (panel === SidePanel.EditPreview) return !!editPreview.preview()
      return true
    },
  })
  $ctx.panels = panels
  const sidePanel = panels.panel
  $ctx.sidePanel = sidePanel
  const [diffMounted, setDiffMounted] = createSignal(false)
  $ctx.diffMounted = diffMounted
  $ctx.setDiffMounted = setDiffMounted
  const diffOpen = () => sidePanel() === SidePanel.Diff
  $ctx.diffOpen = diffOpen
  const prOpen = () => sidePanel() === SidePanel.PR
  $ctx.prOpen = prOpen
  const activePR = createMemo(() => {
    const selected = $ctx.selection()
    if (!selected || selected === LOCAL) return undefined
    const pr = prStatuses()[selected]
    if (!pr) return undefined
    return { pr, selected, wt: $ctx.worktrees().find((w) => w.id === selected) }
  })
  $ctx.activePR = activePR
  const diffs = createWorktreeDiffs($ctx.vscode, $ctx.activeProjectId)
  $ctx.diffs = diffs
  const diffDatas = diffs.diffDatas
  $ctx.diffDatas = diffDatas
  const diffLoading = diffs.diffLoading
  $ctx.diffLoading = diffLoading
  const setDiffLoading = diffs.setDiffLoading
  $ctx.setDiffLoading = setDiffLoading
  const diffNotices = diffs.diffNotices
  $ctx.diffNotices = diffNotices
  const [panelWidth, setPanelWidth] = createSignal(clampPanelWidth($ctx.persisted?.sidePanelWidth, window.innerWidth))
  $ctx.panelWidth = panelWidth
  const resizeSide = createPanelResize(setPanelWidth, () => window.innerWidth)
  $ctx.resizeSide = resizeSide
  const showSideTerminal = () => {
    $ctx.closeHistory()
    setReviewActive(false)
    panels.open(SidePanel.Terminal)
  }
  $ctx.showSideTerminal = showSideTerminal
  const composers = createReviewComposers($ctx.currentProjectId)
  $ctx.composers = composers
  createEffect(
    on($ctx.projectList, (next, previous) => {
      const ids = new Set(next.map((project) => project.id))
      previous?.filter((project) => !ids.has(project.id)).forEach((project) => composers.clearProject(project.id))
    }),
  )
  const reviewState = createReviewState()
  const reviewOpenByContext = reviewState.open
  $ctx.reviewOpenByContext = reviewOpenByContext
  const setReviewOpenByContext = reviewState.setOpen
  $ctx.setReviewOpenByContext = setReviewOpenByContext
  const reviewCommentsByContext = reviewState.comments
  $ctx.reviewCommentsByContext = reviewCommentsByContext
  const setReviewCommentsByContext = reviewState.setComments
  $ctx.setReviewCommentsByContext = setReviewCommentsByContext
  const browser = createBrowserPanel(
    sidePanel,
    (value) => {
      const current = panels.selected()
      const next = typeof value === "function" ? value(current) : value
      if (next === current) return next
      if (next) panels.open(next)
      else panels.close(SidePanel.Browser)
      return next
    },
    $ctx.setHistory,
    setReviewActive,
    $ctx.session.sessions,
  )
  $ctx.browser = browser
  const diffStyle = useDiffStyle()!
  $ctx.diffStyle = diffStyle
  const setSharedDiffStyle = (style: "unified" | "split") => {
    if (diffStyle.style() === style) return
    diffStyle.setStyle(style)
    $ctx.vscode.postMessage({ type: "agentManager.setReviewDiffStyle", style })
  }
  $ctx.setSharedDiffStyle = setSharedDiffStyle
  const documentInspector = createDocumentInspector(
    $ctx.vscode,
    $ctx.selection,
    $ctx.currentProjectId,
    () => sidePanel() === SidePanel.Documents,
    () => {
      $ctx.closeHistory()
      setReviewActive(false)
      panels.open(SidePanel.Documents)
    },
    () => panels.close(SidePanel.Documents),
  )
  $ctx.documentInspector = documentInspector
  const subagentCtl = createSubagentController({
    project: $ctx.currentProjectId,
    current: $ctx.session.currentSessionID,
    selection: $ctx.selection,
    parts: $ctx.session.getSessionToolParts,
    visible: () => sidePanel() === SidePanel.Subagents,
    sync: (id, parentID) => $ctx.session.syncSession(id, parentID, "inspector"),
    unsync: (id) => $ctx.session.unsyncSession(id, "inspector"),
    show: () => {
      $ctx.closeHistory()
      setReviewActive(false)
      panels.open(SidePanel.Subagents)
    },
    hide: () => panels.close(SidePanel.Subagents),
  })
  $ctx.subagentCtl = subagentCtl
  const subagents = subagentCtl.tabs
  $ctx.subagents = subagents
  const editPreview = createAgentManagerEditPreview({
    context: panels.session,
    matches: (id) =>
      previewMatchesContext(
        id,
        $ctx.session.currentSessionID(),
        $ctx.selection(),
        id ? sessionWorktree(id, $ctx.session.sessions(), $ctx.managedSessions()) : undefined,
        (child, parent) => sessionTreeContains(child, parent, $ctx.session.sessions()),
      ),
    show: () => {
      $ctx.closeHistory()
      setReviewActive(false)
      panels.open(SidePanel.EditPreview)
    },
    hide: () => panels.close(SidePanel.EditPreview),
    style: diffStyle.style,
    onStyleChange: setSharedDiffStyle,
  })
  $ctx.editPreview = editPreview
  const markdown = createMarkdownRender($ctx.vscode)
  $ctx.markdown = markdown
  const worktreeStats = () => $ctx.registry.active().worktreeStats()
  $ctx.worktreeStats = worktreeStats
  const prStatuses = () => $ctx.registry.active().prStatuses()
  $ctx.prStatuses = prStatuses
  const runStatuses = () => $ctx.registry.active().runStatuses()
  $ctx.runStatuses = runStatuses
  const setRunStatuses: Setter<Record<string, RunStatus>> = (v) => $ctx.registry.active().setRunStatuses(v)
  const runScriptConfigured = () => $ctx.registry.active().runScriptConfigured()
  $ctx.runScriptConfigured = runScriptConfigured
  const setRunScriptConfigured = (v: Parameters<Setter<boolean>>[0]) => $ctx.registry.active().setRunScriptConfigured(v)
  // Local repo git stats (branch name, diff additions/deletions, commits)
  const localStats = () => $ctx.registry.active().localStats()
  $ctx.localStats = localStats
  const projectLive = createProjectLive({
    ensure: (pid) => (pid ? $ctx.registry.ensure(pid) : $ctx.registry.active()),
    active: $ctx.isActivePayload,
    branch: (branch) => $ctx.setRepoBranch(branch),
  })
  $ctx.projectLive = projectLive
  const closedDrafts = new Set<string>()
  $ctx.closedDrafts = closedDrafts
  const [activePendingId, setActivePendingId] = createSignal<string | undefined>()
  $ctx.activePendingId = activePendingId
  $ctx.setActivePendingId = setActivePendingId
  const [terminalFont, setTerminalFont] = createSignal<TerminalFont>({
    fontFamily: getComputedStyle(document.documentElement).getPropertyValue("--vscode-editor-font-family").trim(),
    fontSize: readFontSize(),
  })
  $ctx.terminalFont = terminalFont
  $ctx.setTerminalFont = setTerminalFont
}
