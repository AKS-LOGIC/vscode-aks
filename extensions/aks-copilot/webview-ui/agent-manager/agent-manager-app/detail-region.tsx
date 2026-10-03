/** @jsxImportSource solid-js */
import { DetailHeadRegion } from "./detail-head-region"
import { DetailStackRegion } from "./detail-stack-region"
import { type Component } from "solid-js"
import type { Ctx } from "./context"

export const DetailRegion: Component<{ ctx: Ctx }> = (props) => {
  const $ctx = props.ctx
  return (
    <div class="am-detail">
      <DetailHeadRegion ctx={$ctx} />
      <DetailStackRegion ctx={$ctx} />
    </div>
  )
}
