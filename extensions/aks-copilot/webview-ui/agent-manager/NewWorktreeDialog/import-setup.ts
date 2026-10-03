import { createSignal, onCleanup } from "solid-js"
import { showToast } from "@aks-copilot/ui/toast"
import type {
  AgentManagerBranchesMessage,
  AgentManagerImportResultMessage,
  EnhancePromptErrorMessage,
  EnhancePromptResultMessage,
} from "../../src/types/messages"
import type { NewWorktreeContext } from "./context"

export function installImportTab(ctx: NewWorktreeContext) {
  const { t, vscode, prompt, setPrompt } = ctx

  const [prUrl, setPrUrl] = createSignal("")
  const [prPending, setPrPending] = createSignal(false)
  const [branchOpen, setBranchOpen] = createSignal(false)
  const [importPending, setImportPending] = createSignal(false)

  const isPending = () => prPending() || importPending()

  // Listen for branch data + import results
  const importUnsub = vscode.onMessage((msg: any) => {
    if (msg.type === "agentManager.branches") {
      const ev = msg as AgentManagerBranchesMessage
      if (ev.projectId !== ctx.project()) return
      ctx.setBranches(ev.branches)
      if (!ctx.base()) ctx.setDefaultBranch(ev.defaultBranch)
      ctx.setBranchesLoading(false)
    }
    if (msg.type === "agentManager.importResult") {
      const ev = msg as AgentManagerImportResultMessage
      if (ev.projectId !== ctx.project()) return
      setPrPending(false)
      setImportPending(false)
      if (ev.success) {
        ctx.props.onClose()
      } else {
        const description = ev.errorCode ? t(`agentManager.setup.error.${ev.errorCode}`) : ev.message
        showToast({ variant: "error", title: t("agentManager.import.failed"), description })
      }
    }
    if (msg.type === "enhancePromptResult") {
      const ev = msg as EnhancePromptResultMessage
      if (ev.requestId === ctx.request) {
        ctx.request = undefined
        setPrompt(ev.text)
        ctx.persistPrompt(ev.text)
        ctx.setEnhancing(false)
        if (ctx.textareaRef) {
          ctx.textareaRef.value = ev.text
          ctx.adjustHeight()
          ctx.textareaRef.focus()
        }
      }
    }
    if (msg.type === "enhancePromptError") {
      const ev = msg as EnhancePromptErrorMessage
      if (ev.requestId === ctx.request) ctx.cancel()
    }
  })

  onCleanup(() => {
    ctx.request = undefined
    importUnsub()
  })

  ctx.prUrl = prUrl
  ctx.setPrUrl = setPrUrl
  ctx.prPending = prPending
  ctx.branchOpen = branchOpen
  ctx.setBranchOpen = setBranchOpen
  ctx.importPending = importPending
  ctx.isPending = isPending

  ctx.handlePRSubmit = () => {
    const url = prUrl().trim()
    if (!url || isPending()) return
    setPrPending(true)
    const target = ctx.project()
    if (target) ctx.props.onCreate?.(target)
    vscode.postMessage({ type: "agentManager.importFromPR", projectId: target, url })
  }

  ctx.handleBranchSelect = (name: string) => {
    if (isPending()) return
    ctx.track("import_branch")
    setImportPending(true)
    setBranchOpen(false)
    ctx.setBranchSearch("")
    const target = ctx.project()
    if (target) ctx.props.onCreate?.(target)
    vscode.postMessage({ type: "agentManager.importFromBranch", projectId: target, branch: name })
  }
}
