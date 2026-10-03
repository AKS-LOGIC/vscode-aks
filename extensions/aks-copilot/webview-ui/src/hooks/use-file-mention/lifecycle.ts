import { createEffect, onCleanup } from "solid-js"
import type { Ctx } from "./context"

export function setupLifecycle($ctx: Ctx) {
  createEffect(() => {
    if (!$ctx.showMention()) {
      $ctx.touched = false
      $ctx.setMentionIndex(0)
    }
  })

  createEffect(() => {
    const id = $ctx.syncScope()
    if ($ctx.fileSearchTimer) clearTimeout($ctx.fileSearchTimer)
    $ctx.fileSearchRequest = undefined
    $ctx.setMentionQuery(null)
    $ctx.setMentionResults([])
    $ctx.setMentionIndex(0)
    const revision = ++$ctx.fileSearchRevision
    const requestId = `file-search-prewarm-${revision}`
    $ctx.prewarmRequest = { id: requestId, query: "", scope: id, revision }
    $ctx.vscode.postMessage({
      type: "requestFileSearch",
      query: "",
      requestId,
      ...(id ? { sessionID: id } : {}),
    })
  })

  const unsubscribe = $ctx.vscode.onMessage($ctx.handleMessage)

  onCleanup(() => {
    unsubscribe()
    if ($ctx.fileSearchTimer) clearTimeout($ctx.fileSearchTimer)
    if ($ctx.sessionTimer) clearTimeout($ctx.sessionTimer)
    if ($ctx.pendingArrowSnap) clearTimeout($ctx.pendingArrowSnap.timer)
  })
}
