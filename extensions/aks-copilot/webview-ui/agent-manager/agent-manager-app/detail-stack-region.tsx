/** @jsxImportSource solid-js */
import { MainPaneRegion } from "./main-pane-region"
import { ReviewRegion } from "./review-region"
import { Show, type Component } from "solid-js"
import { SidePanelsRegion } from "./side-panels-region"
import type { Ctx } from "./context"

export const DetailStackRegion: Component<{ ctx: Ctx }> = (props) => {
  const $ctx = props.ctx
  return (
    <Show when={!$ctx.restricted() && $ctx.showDetailStack()}>
      <div class={`am-detail-stack ${$ctx.history() ? "am-detail-stack-hidden" : ""}`} inert={$ctx.history()}>
        <div
          class={`am-detail-content ${$ctx.sidePanel() !== null ? "am-detail-split" : ""} ${$ctx.reviewActive() ? "am-detail-content-hidden" : ""}`}
        >
          <MainPaneRegion ctx={$ctx} />
          <SidePanelsRegion ctx={$ctx} />
        </div>
        {/* Full-screen review tab (lazy-mounted, stays alive once opened for fast toggle) */}
        <ReviewRegion ctx={$ctx} />
      </div>
    </Show>
  )
}
