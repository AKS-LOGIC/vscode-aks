/** @jsxImportSource solid-js */
import { DetailRegion } from "./detail-region"
import { SidebarRegion } from "./sidebar-region"
import { type Component } from "solid-js"
import type { Ctx } from "./context"

export const AppLayout: Component<{ ctx: Ctx }> = (props) => {
  const $ctx = props.ctx
  return (
    <div
      class="am-layout"
      classList={{ "am-layout-hydrated": $ctx.sidebar.hydrated() }}
      onContextMenu={(e) => e.preventDefault()}
    >
      <SidebarRegion ctx={$ctx} />

      <DetailRegion ctx={$ctx} />
    </div>
  )
}
