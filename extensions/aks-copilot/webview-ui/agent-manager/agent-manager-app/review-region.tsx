/** @jsxImportSource solid-js */
import { FullScreenDiffView } from "../../diff-viewer/FullScreenDiffView"
import { Show, type Component } from "solid-js"
import { scopeCapabilities } from "../diff-scope-state"
import type { Ctx } from "./context"

export const ReviewRegion: Component<{ ctx: Ctx }> = (props) => {
  const $ctx = props.ctx
  return (
    <Show when={$ctx.reviewOpen()}>
      <div class="am-review-host" style={{ display: $ctx.reviewActive() && !$ctx.terms.activeId() ? undefined : "none" }}>
        <FullScreenDiffView
          diffs={$ctx.reviewDiffs()}
          loading={$ctx.diffLoadingForCurrent()}
          loadingFiles={$ctx.diffFileLoadingForCurrent()}
          sessionId={$ctx.activeDiffSession()}
          sessionKey={`${$ctx.activeProjectId() ?? "single"}\0${$ctx.diffScopeId() ?? ""}`}
          projectId={$ctx.activeProjectId()}
          worktreeId={$ctx.diffCtx()}
          prTarget={$ctx.prDiffComments.target($ctx.diffCtx())}
          prSnapshot={$ctx.prDiffComments.snapshot($ctx.diffCtx())}
          prLoading={$ctx.prDiffComments.loading($ctx.diffCtx())}
          prError={$ctx.prDiffComments.error($ctx.diffCtx())}
          notice={$ctx.diffNotice()}
          lead={$ctx.diffScopeControls(false)}
          canRevert={scopeCapabilities($ctx.review.scope()).revert}
          canComment={scopeCapabilities($ctx.review.scope()).comments}
          comments={$ctx.reviewComments()}
          remoteComments={$ctx.remote.comments()}
          remoteTarget={(comment) => $ctx.remote.target($ctx.diffCtx(), comment)}
          focusedComment={$ctx.reviewActive() ? $ctx.remote.focus($ctx.diffScopeId()) : undefined}
          onCommentsChange={$ctx.setReviewCommentsForSelection}
          composer={$ctx.composers.get(`${$ctx.activeProjectId() ?? "single"}\0${$ctx.diffScopeId() ?? ""}`)}
          onSendAll={$ctx.closeReviewTab}
          onSendClick={() => $ctx.metrics.track("send_review_comments", "fullscreen_review")}
          diffStyle={$ctx.diffStyle.style()}
          onDiffStyleChange={$ctx.setSharedDiffStyle}
          markdownRender={$ctx.markdown.render()}
          onMarkdownRenderChange={$ctx.markdown.update}
          onRequestDiff={$ctx.requestDiffFile}
          onOpenFile={(file, line) => {
            const id = $ctx.diffCtx()
            if (id) $ctx.vscode.postMessage({ type: "agentManager.openFile", sessionId: id, filePath: file, line })
          }}
          onRevertFile={$ctx.metrics.use("revert_file", "fullscreen_review", $ctx.revertCtl.revert)}
          revertingFiles={$ctx.revertCtl.reverting()}
          activeTerminalId={$ctx.terms.activeId()}
          onClose={$ctx.metrics.click("fullscreen_review", "fullscreen_review", $ctx.closeReviewTab, { action: "close" })}
        />
      </div>
    </Show>
  )
}
