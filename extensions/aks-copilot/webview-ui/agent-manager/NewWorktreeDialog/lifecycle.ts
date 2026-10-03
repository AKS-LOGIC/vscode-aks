import { createEffect, on, onMount } from "solid-js"
import type { NewWorktreeContext } from "./context"

export function installLifecycle(ctx: NewWorktreeContext) {
  const { vscode, prompt } = ctx

  onMount(() => {
    // Server commands must be known before submit so a pasted `/command`
    // prompt can be routed through the command path, not only via the menu.
    vscode.postMessage({ type: "requestCommands" })
    // Resize textarea if restoring a cached prompt
    if (prompt()) ctx.adjustHeight()
    const focus = () => {
      ctx.textareaRef?.focus({ preventScroll: true })
      const end = ctx.textareaRef?.value.length ?? 0
      ctx.textareaRef?.setSelectionRange(end, end)
    }
    requestAnimationFrame(() => {
      focus()
      requestAnimationFrame(focus)
      setTimeout(focus, 0)
      setTimeout(focus, 50)
    })
  })

  // Branch data and base-branch defaults belong to the selected project. Other
  // dialog state deliberately survives project changes.
  createEffect(
    on(ctx.project, (id: string | undefined) => {
      ctx.setBranches([])
      ctx.setBranchSearch("")
      ctx.setHighlightedIndex(0)
      ctx.setBaseBranch(null)
      ctx.setDefaultBranch(id ? (ctx.props.defaultBase?.(id) ?? "main") : "main")
      ctx.setBranchesLoading(true)
      vscode.postMessage({ type: "agentManager.requestBranches", projectId: id })
    }),
  )
}
