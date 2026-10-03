import { showToast } from "@aks-copilot/ui/toast"
import { DEFAULT_VARIANT } from "../../src/context/session-variant-store"
import { allocationsToArray, totalAllocations } from "../MultiModelSelector"
import { validBranch } from "../new-worktree-branch"
import { shouldComposeGoal, submitPayload } from "../new-worktree-command"
import type { NewWorktreeContext } from "./context"

export function installSubmit(ctx: NewWorktreeContext) {
  const { t, vscode, session, prompt, setPrompt, agent, model, selection, variants, effectiveVariant, goalMode } = ctx

  ctx.canSubmit = () => {
    if (ctx.starting()) return false
    if (ctx.speech.active()) return false
    // In goal mode the objective replaces the prompt, so a session can only
    // start once the objective has been typed.
    if (goalMode() && !prompt().trim()) return false
    return selection.canSubmit(ctx.compareMode() ? ctx.modelAllocations() : undefined)
  }
  ctx.total = () => (ctx.compareMode() ? totalAllocations(ctx.modelAllocations()) : ctx.versions())
  ctx.mode = () => (ctx.compareMode() ? "compare_models" : ctx.versions() > 1 ? "multiple_versions" : "single")

  /**
   * Attachments for the new sessions. Mentions are resolved here, at creation
   * time: the new worktree does not exist yet, so nothing is read from it. Past
   * chats and worktrees travel as attachments; model references stay inline.
   */
  const resolveFiles = (text: string | undefined) => {
    const mentionFiles = text ? ctx.mention.parseAttachments(text) : []
    const imgFiles = ctx.imageAttach.images().map((img: any) => ({ mime: img.mime, url: img.dataUrl }))
    const files = [...mentionFiles, ...imgFiles]
    return files.length > 0 ? files : undefined
  }

  ctx.resolveFiles = resolveFiles

  ctx.handleSubmit = () => {
    if (!ctx.canSubmit()) return
    const advanced = ctx.showAdvanced()
    const customBranch = advanced ? ctx.branchName() || undefined : undefined
    if (!validBranch(customBranch)) {
      showToast({
        variant: "error",
        title: t("agentManager.dialog.branchName"),
        description: t("agentManager.dialog.invalidBranch"),
      })
      return
    }
    const draft = prompt().trim()
    if (shouldComposeGoal(goalMode(), draft)) {
      // First step of the two-step goal flow: switch to goal composition and
      // start the session only after the objective is entered.
      ctx.setGoalMode(true)
      ctx.setPromptValue("")
      ctx.slash.close()
      requestAnimationFrame(() => ctx.textareaRef?.focus({ preventScroll: true }))
      return
    }
    ctx.setStarting(true)

    const payload = submitPayload(goalMode(), draft, ctx.slash.commands())
    const defaultAgent = session.agents()[0]?.name
    const selectedAgent = agent() !== defaultAgent ? agent() : undefined

    const isCompare = ctx.compareMode()
    const allocations = isCompare ? allocationsToArray(ctx.modelAllocations()) : undefined
    const count = ctx.total()
    const sel = isCompare ? null : model()
    const target = ctx.project()
    if (target) ctx.props.onCreate?.(target)

    vscode.postMessage({
      type: "agentManager.createMultiVersion",
      projectId: target,
      text: payload.text,
      command: payload.command,
      arguments: payload.arguments,
      name: ctx.name().trim() || undefined,
      versions: count,
      providerID: sel?.providerID,
      modelID: sel?.modelID,
      agent: selectedAgent,
      variant: isCompare
        ? undefined
        : (effectiveVariant() ?? (variants().length > 0 ? DEFAULT_VARIANT : undefined)),
      baseBranch: ctx.effectiveBaseBranch(),
      branchName: customBranch,
      modelAllocations: allocations,
      sandbox: ctx.sandboxVisible() ? ctx.sandboxOverride() : undefined,
      files: resolveFiles(payload.text),
    })

    ctx.persistPrompt("")
    ctx.persistImages([])
    ctx.props.onClose()
  }
}
