import { BrowserReference } from "../../../../../src/shared/browser-feedback"
import { CodeContext } from "../../../../../src/shared/code-context"
import { ImageAttachment } from "../../../hooks/useImageAttachments"
import { usePasteCollapse } from "../../../hooks/usePasteCollapse"
import { useSlashCommand } from "../../../hooks/useSlashCommand"
import { ReviewCommentEntry } from "../../../types/messages"
import { savePromptDraft, scrollDrafts } from "../../../utils/draft-store"
import { SandboxDefaultState, SandboxState } from "../prompt-input-utils"
import { PromptInputContext } from "./context"
import { PromptInputProps } from "./types"
import { createEffect, createSignal } from "solid-js"

export function installComposerBindings(input: PromptInputContext, props: PromptInputProps) {
  createEffect(() => {
    const key = input.draftKey()
    if (input.goal.pending(key)) return
    queueMicrotask(() => {
      if (input.draftKey() !== key || input.goal.pending(key)) return
      const work = input.deferred.get(key)
      input.deferred.delete(key)
      work?.forEach((apply) => apply(key))
    })
  })
  const saveDraft = (
    key: string,
    next: string,
    comments: ReviewCommentEntry[],
    imgs: ImageAttachment[],
    scroll = input.textareaRef?.scrollTop ?? scrollDrafts.get(key) ?? 0,
    browser: BrowserReference[] = input.browsers(),
    codeContexts: CodeContext[] = input.contexts(),
    pastes = key === input.draftKey() ? input.paste.pastes().map((item) => item.text) : undefined,
  ) => savePromptDraft(key, next, comments, imgs, scroll, browser, codeContexts, pastes)
  input.saveDraft = saveDraft
  const readDraft = () => ({
    text: input.text().trim(),
    comments: input.reviewComments(),
    images: input.imageAttach.images(),
    browsers: input.browsers(),
    pastes: input.paste.pastes().map((item) => item.text),
    contexts: input.contexts(),
    scroll: input.textareaRef?.scrollTop ?? scrollDrafts.get(input.draftKey()) ?? 0,
  })
  input.readDraft = readDraft
  const [text, setText] = createSignal("")
  input.text = text
  input.setText = setText
  const [reviewComments, setReviewComments] = createSignal<ReviewCommentEntry[]>([])
  input.reviewComments = reviewComments
  input.setReviewComments = setReviewComments
  const [browsers, setBrowsers] = createSignal<BrowserReference[]>([])
  input.browsers = browsers
  input.setBrowsers = setBrowsers
  const paste = usePasteCollapse({
    enabled: () => input.globalConfig()?.experimental?.disable_paste_summary !== true,
    text: input.text,
  })
  input.paste = paste
  const [contexts, setContexts] = createSignal<CodeContext[]>([])
  input.contexts = contexts
  input.setContexts = setContexts
  const [enhancing, setEnhancing] = createSignal(false)
  input.enhancing = enhancing
  input.setEnhancing = setEnhancing
  const [autoApprove, setAutoApprove] = createSignal(false)
  input.autoApprove = autoApprove
  input.setAutoApprove = setAutoApprove
  const [sandboxes, setSandboxes] = createSignal<Record<string, SandboxState>>({})
  input.sandboxes = sandboxes
  input.setSandboxes = setSandboxes
  const [sandboxDefault, setSandboxDefault] = createSignal<SandboxDefaultState>()
  input.sandboxDefault = sandboxDefault
  input.setSandboxDefault = setSandboxDefault
  const [sandboxRequests, setSandboxRequests] = createSignal<Record<string, string>>({})
  input.sandboxRequests = sandboxRequests
  input.setSandboxRequests = setSandboxRequests
  let sandboxRetry: ReturnType<typeof setTimeout> | undefined
  input.sandboxRetry = sandboxRetry
  let sandboxAttempts = 0
  input.sandboxAttempts = sandboxAttempts
  const sandboxID = () => {
    const id = input.session.currentSessionID()
    return id?.startsWith("cloud:") ? undefined : id
  }
  input.sandboxID = sandboxID
  const sandboxVisible = () =>
    input.features().sandboxControls &&
    input.globalConfig().sandbox?.enabled === true &&
    !input.session.currentSessionID()?.startsWith("cloud:")
  input.sandboxVisible = sandboxVisible
  const sandbox = () => {
    const id = input.sandboxID()
    return id ? input.sandboxes()[id] : undefined
  }
  input.sandbox = sandbox
  const sandboxEnabled = () => (input.sandboxID() ? input.sandbox()?.enabled : input.sandboxDefault()?.enabled) ?? false
  input.sandboxEnabled = sandboxEnabled
  const sandboxAvailable = () => (input.sandboxID() ? input.sandbox()?.available : input.sandboxDefault()?.available) ?? false
  input.sandboxAvailable = sandboxAvailable
  const sandboxReason = () => (input.sandboxID() ? input.sandbox()?.reason : input.sandboxDefault()?.reason)
  input.sandboxReason = sandboxReason
  const sandboxReady = () => (input.sandboxID() ? input.sandbox() !== undefined : input.sandboxDefault() !== undefined)
  input.sandboxReady = sandboxReady
  const sandboxNetworkEnabled = () => input.config().sandbox?.network !== "allow"
  input.sandboxNetworkEnabled = sandboxNetworkEnabled
  const sandboxRequest = (sessionID?: string) => input.sandboxRequests()[sessionID ?? ""]
  input.sandboxRequest = sandboxRequest
  const sandboxDisabled = () =>
    !input.server.isConnected() || !input.sandboxReady() || !input.sandboxAvailable() || input.sandboxRequest(input.sandboxID()) !== undefined
  input.sandboxDisabled = sandboxDisabled
  const requestSandbox = () => {
    if (input.server.connectionState() !== "connected") return
    const sessionID = input.sandboxID()
    if (sessionID) {
      input.vscode.postMessage({ type: "requestSandboxStatus", sessionID })
      return
    }
    input.vscode.postMessage({ type: "requestSandboxDefault", agentManagerContext: input.ctx() })
  }
  input.requestSandbox = requestSandbox
  const toggleSandbox = () => {
    const sessionID = input.sandboxID()
    if (!input.sandboxVisible() || input.sandboxDisabled()) return
    const requestID = crypto.randomUUID()
    if (!sessionID) input.saveDraft(input.draftKey(), input.text(), input.reviewComments(), input.imageAttach.images())
    input.setSandboxRequests((current) => ({ ...current, [sessionID ?? ""]: requestID }))
    if (!sessionID) {
      input.vscode.postMessage({
        type: "setSandboxDefault",
        enabled: !input.sandboxDefault()!.desired,
        requestID,
        agentManagerContext: input.ctx(),
      })
      return
    }
    input.vscode.postMessage({
      type: "toggleSandbox",
      sessionID,
      requestID,
      agentManagerContext: input.ctx(),
    })
  }
  input.toggleSandbox = toggleSandbox
  const slash = useSlashCommand(
    input.vscode,
    { action: input.toggleSandbox, enabled: () => input.sandboxVisible() && !input.sandboxDisabled() },
    () => {
      const hidden = new Set<string>()
      if (input.session.variantList(input.sid()).length === 0) hidden.add("variant")
      if (!input.sandboxVisible()) hidden.add("sandbox")
      if (props.worktree !== true) hidden.add("review worktree")
      if (!props.onUpdateBase || props.worktree !== true) hidden.add("update-from-base")
      return hidden
    },
    undefined,
    undefined,
    [
      {
        name: "goal",
        description: input.language.t("prompt.goal.set"),
        hints: [],
        select: () => {
          input.goal.activate()
          input.ghost.dismiss()
          input.textareaRef?.focus()
        },
      },
      {
        name: "update-from-base",
        description: "Ask the worktree agent to fetch and merge its saved base branch",
        hints: [],
        action: () => props.onUpdateBase?.(),
        enabled: () => props.worktree === true && input.server.isConnected() && !input.locked() && !props.blocked?.(),
      },
      {
        name: "caffeinate",
        description: "Keep the computer awake while aks_copilot agents work",
        hints: ["caffenate", "keep-awake"],
        action: () => input.vscode.postMessage({ type: "toggleCaffeination" }),
      },
    ],
  )
  input.slash = slash
  const clearSandboxRequest = (sessionID: string | undefined, requestID: string) => {
    input.setSandboxRequests((current) => {
      const key = sessionID ?? ""
      if (current[key] !== requestID) return current
      const next = { ...current }
      delete next[key]
      return next
    })
  }
  input.clearSandboxRequest = clearSandboxRequest
  const retrySandbox = (sessionID: string) => {
    if (input.sandboxAttempts >= 2) return
    input.sandboxAttempts++
    if (input.sandboxRetry) clearTimeout(input.sandboxRetry)
    input.sandboxRetry = setTimeout(() => {
      input.sandboxRetry = undefined
      if (input.sandboxID() === sessionID) input.requestSandbox()
    }, 1000)
  }
  input.retrySandbox = retrySandbox
  let enhanceCounter = 0
  input.enhanceCounter = enhanceCounter
  let preEnhanceText: string | null = null
  input.preEnhanceText = preEnhanceText
  let preEnhancePastes: string[] | null = null
  input.preEnhancePastes = preEnhancePastes
  createEffect(() => {
    const sessionID = input.sandboxID()
    const connected = input.server.connectionState() === "connected"
    if (input.sandboxRetry) clearTimeout(input.sandboxRetry)
    input.sandboxRetry = undefined
    input.sandboxAttempts = 0
    if (!connected) {
      input.setSandboxRequests({})
      input.setSandboxes({})
      input.setSandboxDefault(undefined)
      return
    }
    if (!sessionID) {
      if (input.sandboxRequest(undefined)) return
      input.requestSandbox()
      return
    }
    input.requestSandbox()
  })
}
