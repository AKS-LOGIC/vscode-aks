import { createEffect, createMemo, onCleanup } from "solid-js"
import { useImageAttachments, type ImageAttachment } from "../../src/hooks/useImageAttachments"
import { convertToMentionPath, insertPathMentions } from "../../src/utils/path-mentions"
import { useSlashCommand } from "../../src/hooks/useSlashCommand"
import { segmentMentionText } from "../../src/hooks/file-mention-utils"
import { useWorktreeMention } from "../worktree-mention"
import {
  WORKTREE_MENTION_MODEL_TRIGGER,
  WORKTREE_PROMPT_COMMANDS,
  WORKTREE_PROMPT_HIDDEN,
  WORKTREE_PROMPT_SCOPE,
} from "./types"
import type { NewWorktreeContext } from "./context"

export function installComposer(ctx: NewWorktreeContext) {
  const { t, vscode, server, session, prompt, setPrompt, variants, sandboxVisible, showProject } = ctx

  const imageAttach = useImageAttachments()
  imageAttach.setFilePathDropHandler((paths) => {
    const cwd = server.workspaceDirectory()
    const resolved = paths.map((p: string) => convertToMentionPath(p, cwd))
    const ref = ctx.textareaRef
    if (!ref) return
    const result = insertPathMentions(ref.value, ref.selectionStart ?? ref.value.length, resolved)
    ref.value = result.text
    ctx.cancel()
    setPrompt(result.text)
    ctx.persistPrompt(result.text)
    ref.setSelectionRange(result.pos, result.pos)
    ref.focus()
    ctx.adjustHeight()
  })

  // Restore cached images from webview state
  const cachedImages = ctx.cached?.advancedDialogImages as ImageAttachment[] | undefined
  if (cachedImages?.length) imageAttach.replace(cachedImages)

  const persistPrompt = (value: string) => {
    const state = vscode.getState() ?? {}
    vscode.setState({ ...state, advancedDialogPrompt: value || undefined })
  }

  const persistImages = (imgs: ImageAttachment[]) => {
    const state = vscode.getState() ?? {}
    vscode.setState({ ...state, advancedDialogImages: imgs.length > 0 ? imgs : undefined })
  }

  // Auto-persist images to webview state on any change
  createEffect(() => persistImages(imageAttach.images()))

  const setPromptValue = (value: string) => {
    setPrompt(value)
    persistPrompt(value)
    ctx.adjustHeight()
  }
  const restorePrompt = () => {
    requestAnimationFrame(() => ctx.textareaRef?.focus({ preventScroll: true }))
  }

  const slash = useSlashCommand(
    vscode,
    { action: ctx.toggleSandbox, enabled: () => sandboxVisible() && ctx.sandbox() !== undefined && ctx.sandboxAvailable() },
    () => {
      const hidden = new Set<string>(WORKTREE_PROMPT_HIDDEN)
      if (session.agents().length < 2) hidden.add("agents")
      if (variants().length === 0) hidden.add("variant")
      if (!sandboxVisible()) hidden.add("sandbox")
      if (!showProject()) hidden.add("project")
      return hidden
    },
    WORKTREE_PROMPT_COMMANDS,
    WORKTREE_PROMPT_SCOPE,
    [
      {
        name: "project",
        description: t("agentManager.dialog.project.select"),
        hints: [],
        action: () => ctx.setProjectOpen(true),
      },
    ],
  )

  const onFocusPrompt = () => restorePrompt()
  window.addEventListener("focusPrompt", onFocusPrompt)
  onCleanup(() => window.removeEventListener("focusPrompt", onFocusPrompt))

  const mention = useWorktreeMention(vscode, () => ctx.props.worktrees?.() ?? [])
  ctx.highlightRef = undefined
  const mentionSegments = createMemo(() => segmentMentionText(prompt(), mention.highlightTokens()))
  const syncHighlight = () => {
    if (!ctx.highlightRef || !ctx.textareaRef) return
    ctx.highlightRef.scrollTop = ctx.textareaRef.scrollTop
    ctx.highlightRef.scrollLeft = ctx.textareaRef.scrollLeft
  }
  // Picking the `@` model entry opens the shared model selector, mounted hidden
  // and keyed to its own trigger. The mention latch resets first because the
  // selector owns its open state afterwards.
  createEffect(() => {
    if (!mention.modelPicker()) return
    mention.closeMention()
    window.dispatchEvent(new CustomEvent("openModelPicker", { detail: { source: WORKTREE_MENTION_MODEL_TRIGGER } }))
  })

  const adjustHeight = () => {
    const box = ctx.containerRef
    const area = ctx.textareaRef
    if (!box || !area) return
    // Grow the container with the prompt (same 200px auto-grow cap as the
    // sidebar prompt), never the textarea: it fills the container and is the
    // only element that scrolls. A manual container resize persists until the
    // next input re-fits the height.
    box.style.height = "auto"
    const chrome = box.offsetHeight - area.offsetHeight
    box.style.height = `${Math.min(area.scrollHeight, 200) + chrome}px`
    syncHighlight()
  }

  Object.assign(ctx, {
    imageAttach,
    persistPrompt,
    persistImages,
    setPromptValue,
    restorePrompt,
    slash,
    mention,
    mentionSegments,
    syncHighlight,
    adjustHeight,
  })
}
