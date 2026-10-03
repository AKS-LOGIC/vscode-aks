/** @jsxImportSource solid-js */
import { DiffPanelCache } from "../DiffPanelCache"
import { DocumentPanelHost } from "../documents/DocumentPanelHost"
import { EditPreviewPanel } from "../EditPreviewPanel"
import { PRPanelHost } from "../pr/PRPanelHost"
import { ResizeHandle } from "@aks-copilot/ui/resize-handle"
import { Show, type Component } from "solid-js"
import { SidePanel, maxPanelWidth, minPanelWidth } from "../side-panel-layout"
import { SideTerminalPanel } from "../terminal"
import { SubagentPanel } from "../SubagentPanel"
import { diffDataKey } from "../worktree-diffs"
import { reviewComments as readReviewComments, setReviewComments } from "../project/review-state"
import { scopeCapabilities } from "../diff-scope-state"
import type { Ctx } from "./context"

export const SidePanelsRegion: Component<{ ctx: Ctx }> = (props) => {
  const $ctx = props.ctx
  return (
    <Show when={$ctx.sideHostVisible()}>
      <div
        class={`am-diff-resize ${$ctx.sidePanel() === null ? "am-side-host-hidden" : ""}`}
        style={{ width: `${$ctx.panelWidth()}px` }}
        inert={$ctx.sidePanel() === null}
      >
        <Show when={$ctx.sidePanel() !== null}>
          <ResizeHandle
            direction="horizontal"
            edge="start"
            size={$ctx.panelWidth()}
            min={minPanelWidth(window.innerWidth)}
            max={maxPanelWidth(window.innerWidth)}
            onResize={$ctx.resizeSide}
          />
        </Show>
        <div class="am-diff-panel-wrapper">
          <DiffPanelCache
            current={$ctx.diffScopeId}
            context={$ctx.diffCtx}
            project={$ctx.activeProjectId}
            active={() => $ctx.diffOpen() && !$ctx.history() && !$ctx.reviewActive()}
            data={$ctx.diffDatas}
            loading={(key) => $ctx.diffs.diffLoadingFor(() => key)}
            loadingFiles={(key) => $ctx.diffs.diffFileLoadingFor(() => key)}
            notice={(key) => $ctx.diffNotices()[diffDataKey($ctx.activeProjectId(), key)]}
            comments={(key) =>
              readReviewComments($ctx.reviewCommentsByContext(), $ctx.currentProjectId() ?? "single", key)
            }
            setComments={(key, comments) =>
              $ctx.setReviewCommentsByContext((prev) =>
                setReviewComments(prev, $ctx.currentProjectId() ?? "single", key, comments),
              )
            }
            remoteComments={$ctx.remote.comments}
            remoteTarget={$ctx.remote.target}
            prTarget={$ctx.prDiffComments.target}
            prSnapshot={$ctx.prDiffComments.snapshot}
            prLoading={$ctx.prDiffComments.loading}
            prError={$ctx.prDiffComments.error}
            focusedComment={$ctx.remote.focus}
            composer={$ctx.composers.get}
            lead={() => $ctx.diffScopeControls(true)}
            canRevert={scopeCapabilities($ctx.review.scope()).revert}
            diffStyle={$ctx.diffStyle.style()}
            onDiffStyleChange={$ctx.setSharedDiffStyle}
            markdownRender={$ctx.markdown.render()}
            onMarkdownRenderChange={$ctx.markdown.update}
            onSendClick={() => $ctx.metrics.track("send_review_comments", "side_review")}
            onClose={$ctx.metrics.click("side_review_close", "side_review", $ctx.diffPanels.closePanel)}
            onExpand={
              $ctx.selection() !== null
                ? $ctx.metrics.click("fullscreen_review", "side_review", $ctx.openReviewTab, { action: "open" })
                : undefined
            }
            onRequestDiff={$ctx.diffs.requestDiffFile}
            onOpenFile={(ctx, file, line) =>
              $ctx.vscode.postMessage({ type: "agentManager.openFile", sessionId: ctx, filePath: file, line })
            }
            onOpenDocument={$ctx.documentInspector.open}
            onRevertFile={(key, ctx, file) => {
              $ctx.metrics.track("revert_file", "side_review")
              $ctx.revertCtl.revertFor(key, ctx, $ctx.review.scope(), file)
            }}
            revertingFiles={$ctx.revertCtl.revertingFor}
            activeTerminalId={$ctx.terms.activeId()}
            contexts={() => new Set($ctx.worktrees().map((wt) => wt.id))}
            onEvict={(key) => $ctx.composers.drop(key)}
          />
          <Show when={$ctx.sidePanel() === SidePanel.PR && $ctx.activePR()}>
            <PRPanelHost
              pr={$ctx.activePR()!.pr}
              projectId={$ctx.activeProjectId()}
              worktree={$ctx.activePR()!.wt}
              worktreeId={$ctx.activePR()!.selected}
              activeTerminalId={$ctx.terms.activeId()}
              sessionId={$ctx.activeDiffSession()}
              onOpenDiff={$ctx.remote.open}
              jump={$ctx.comments.jump()}
              onJump={$ctx.comments.complete}
              onClose={() => $ctx.panels.close(SidePanel.PR)}
            />
          </Show>
          {$ctx.browser.render($ctx.session.currentSessionID, $ctx.activeProjectId)}
          <Show when={$ctx.subagents.tabs().length > 0}>
            <SubagentPanel
              tabs={$ctx.subagents.tabs}
              active={$ctx.subagents.active}
              visible={() => $ctx.sidePanel() === SidePanel.Subagents}
              nextKeybind={$ctx.kb().nextTab ?? ""}
              closeKeybind={$ctx.kb().closeTab ?? ""}
              onSelect={$ctx.subagents.select}
              onClose={$ctx.subagents.close}
              onCloseOthers={$ctx.subagents.closeOthers}
              onReorder={$ctx.subagents.reorder}
              onClosePanel={() => $ctx.panels.close(SidePanel.Subagents)}
            />
          </Show>
          <Show when={$ctx.editPreview.preview()}>
            <EditPreviewPanel state={$ctx.editPreview} visible={() => $ctx.sidePanel() === SidePanel.EditPreview} />
          </Show>
          <DocumentPanelHost
            inspector={$ctx.documentInspector}
            onClosePanel={() => $ctx.panels.close(SidePanel.Documents)}
            onSendAll={$ctx.focusCtl.focus}
            activeTerminalId={$ctx.terms.activeId()}
            visible={$ctx.documentInspector.isOpen}
          />
          <SideTerminalPanel
            state={$ctx.terms}
            contextKey={$ctx.terms.sideKey}
            visible={() => $ctx.sidePanel() === SidePanel.Terminal}
            nextKeybind={$ctx.kb().nextTerminal ?? ""}
            closeKeybind={$ctx.kb().closeTab ?? ""}
            onFocusPrompt={$ctx.focusCtl.focus}
            onFocusChange={$ctx.focusCtl.report}
            onSelect={(id) => $ctx.termHandlers.selectSide(id)}
            onClose={(id) => {
              $ctx.cancelAmbientSetup()
              $ctx.termHandlers.closeSide(id)
            }}
            onCloseOthers={(id) => {
              $ctx.cancelAmbientSetup()
              $ctx.termHandlers.closeSideOthers(id)
            }}
            onStart={() => {
              $ctx.cancelAmbientSetup()
              $ctx.termHandlers.addSide()
            }}
            onStop={(id) => {
              $ctx.cancelAmbientSetup()
              $ctx.termHandlers.stopSide(id)
            }}
          />
        </div>
      </div>
    </Show>
  )
}
