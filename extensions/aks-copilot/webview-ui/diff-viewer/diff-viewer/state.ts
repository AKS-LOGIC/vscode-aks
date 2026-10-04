import { createMemo, createSignal } from "solid-js"
import type { useLanguage } from "../../src/context/language"
import type { useVSCode } from "../../src/context/vscode"
import { getVSCodeAPI } from "../../src/context/vscode"
import type { BranchInfo, ReviewComment, WebviewMessage, WorktreeFileDiff } from "../../src/types/messages"
import type { DiffSourceCapabilities, DiffSourceDescriptor } from "../../../src/diff/sources/types"
import type { DiffViewerNotice } from "../../src/types/messages/extension-messages"
import type { PRComment } from "../../../src/webview-shared/pr-types.ts"
import { reviewRequest } from "../../agent-manager/pr/pr-review-request"
import type { PRDiffSnapshot, PRTarget } from "../../../src/shared/pr-comment-actions"
import { createPRDiffs } from "../pr-diff"
import { notice as noticeFor } from "../review-setup"

export type DiffStyle = "unified" | "split"

export const post = (message: WebviewMessage) => getVSCodeAPI().postMessage(message)

// Compare only the PR identity. Ref-only refreshes must not clear local comments.
export function samePR(a: PRTarget | undefined, b: PRTarget | undefined) {
  return a?.projectId === b?.projectId && a?.prNumber === b?.prNumber && a?.prUrl === b?.prUrl
}

type VSCode = ReturnType<typeof useVSCode>
type Translate = ReturnType<typeof useLanguage>["t"]

export function createDiffViewerState(vscode: VSCode, t: Translate) {
  const [diffs, setDiffs] = createSignal<WorktreeFileDiff[]>([])
  const [loading, setLoading] = createSignal(true)
  const [comments, setComments] = createSignal<ReviewComment[]>([])
  const [context, setContext] = createSignal("")
  const [remote, setRemote] = createSignal<PRComment[]>([])
  const [target, setTarget] = createSignal<PRTarget>()
  const [threads, setThreads] = createSignal<string[]>([])
  const [focus, setFocus] = createSignal<{ id: string; file: string }>()
  const [diffStyle, setDiffStyle] = createSignal<DiffStyle>("unified")
  // Remembered style pushed by the host (diffViewer.initialDiffStyle); used
  // when the source or PR identity changes so a persisted choice survives.
  const [savedDiffStyle, setSavedDiffStyle] = createSignal<DiffStyle>()
  const [markdown, setMarkdown] = createSignal(false)
  const [reverting, setReverting] = createSignal<Set<string>>(new Set())
  const [loadingFiles, setLoadingFiles] = createSignal<Set<string>>(new Set())
  const [availableSources, setAvailableSources] = createSignal<DiffSourceDescriptor[]>([])
  const [currentSourceId, setCurrentSourceId] = createSignal<string | undefined>(undefined)
  const [initialFile, setInitialFile] = createSignal<string | undefined>(undefined)
  const [capabilities, setCapabilities] = createSignal<DiffSourceCapabilities | undefined>(undefined)
  const [notice, setNotice] = createSignal<DiffViewerNotice | undefined>(undefined)
  const [branches, setBranches] = createSignal<BranchInfo[]>([])
  const [defaultBranch, setDefaultBranch] = createSignal<string>("")
  const [autoBase, setAutoBase] = createSignal<string | undefined>(undefined)
  const [currentBase, setCurrentBase] = createSignal<string | undefined>(undefined)
  const [isAuto, setIsAuto] = createSignal(true)
  const [currentBranch, setCurrentBranch] = createSignal<string | undefined>(undefined)
  const [branchesLoading, setBranchesLoading] = createSignal(false)
  const [prMode, setPRMode] = createSignal(false)
  const [prSnapshot, setPRSnapshot] = createSignal<PRDiffSnapshot>()
  const [prLoading, setPRLoading] = createSignal(false)
  const [prError, setPRError] = createSignal<string>()
  let prKey = ""
  let prRequestId = ""

  const prDiffs = createMemo(() => {
    const snapshot = prSnapshot()
    return snapshot ? createPRDiffs(snapshot) : []
  })
  const activeDiffs = () => (prMode() ? prDiffs() : diffs())
  const activeLoading = () => (prMode() ? prLoading() : loading())
  const noLoadingFiles = new Set<string>()
  const activeLoadingFiles = () => (prMode() ? noLoadingFiles : loadingFiles())

  const isWorkspaceSource = () => {
    const id = currentSourceId()
    if (!id) return false
    const desc = availableSources().find((d) => d.id === id)
    return desc?.type === "workspace"
  }

  const noticeText = () => noticeFor(t, notice())

  const markReverting = (file: string, active: boolean) => {
    setReverting((prev) => {
      const next = new Set(prev)
      if (active) next.add(file)
      else next.delete(file)
      return next
    })
  }

  const markLoadingFile = (file: string, active: boolean) => {
    setLoadingFiles((prev) => {
      if (active && prev.has(file)) return prev
      if (!active && !prev.has(file)) return prev
      const next = new Set(prev)
      if (active) next.add(file)
      else next.delete(file)
      return next
    })
  }

  const requestDiffFile = (file: string) => {
    if (loadingFiles().has(file)) return
    markLoadingFile(file, true)
    post({ type: "diffViewer.requestFile", file })
  }

  const refreshStaleDiffs = (files: Set<string>) => {
    for (const file of files) {
      if (loadingFiles().has(file)) continue
      markLoadingFile(file, true)
      post({ type: "diffViewer.requestFile", file })
    }
  }

  // Clear all PR-specific state so a new source, target, or request starts clean.
  const resetPR = () => {
    prKey = ""
    prRequestId = ""
    setPRSnapshot(undefined)
    setPRLoading(false)
    setPRError(undefined)
    setPRMode(false)
  }

  const requestPRFiles = (next: PRTarget | undefined) => {
    if (!next) {
      resetPR()
      return
    }
    const key = JSON.stringify(next)
    if (prKey === key && (prLoading() || prSnapshot())) return
    prKey = key
    const requestId = crypto.randomUUID()
    prRequestId = requestId
    setPRSnapshot(undefined)
    setPRLoading(true)
    setPRError(undefined)
    reviewRequest({ ...next, type: "agentManager.loadPRFiles", requestId }, vscode.postMessage, (result) => {
      if (prKey !== key || prRequestId !== requestId) return
      if (result.type !== "agentManager.loadPRFilesResult") return
      if (!result.success || !result.snapshot) {
        setPRLoading(false)
        setPRError(result.error || t("diffViewer.comment.loadFailed"))
        return
      }
      setPRSnapshot(result.snapshot)
      setPRLoading(false)
    })
  }

  const togglePRMode = () => {
    if (!prSnapshot()) {
      requestPRFiles(target())
      return
    }
    setComments([])
    setPRMode((value) => !value)
  }

  const selectSource = (id: string) => {
    if (id === currentSourceId()) return
    setFocus(undefined)
    setInitialFile(undefined)
    post({ type: "selectSource", id })
  }

  const onBaseBranchSelect = (branch: string | undefined) => {
    // Optimistically reflect the new selection so the trigger label updates
    // immediately; the extension echoes back authoritative state next.
    setCurrentBase(branch ?? autoBase())
    setIsAuto(branch === undefined)
    post({ type: "diffViewer.setBaseBranch", branch })
  }

  return {
    diffs,
    setDiffs,
    loading,
    setLoading,
    comments,
    setComments,
    context,
    setContext,
    remote,
    setRemote,
    target,
    setTarget,
    threads,
    setThreads,
    focus,
    setFocus,
    diffStyle,
    setDiffStyle,
    savedDiffStyle,
    setSavedDiffStyle,
    markdown,
    setMarkdown,
    reverting,
    setReverting,
    loadingFiles,
    setLoadingFiles,
    availableSources,
    setAvailableSources,
    currentSourceId,
    setCurrentSourceId,
    initialFile,
    setInitialFile,
    capabilities,
    setCapabilities,
    notice,
    setNotice,
    branches,
    setBranches,
    defaultBranch,
    setDefaultBranch,
    autoBase,
    setAutoBase,
    currentBase,
    setCurrentBase,
    isAuto,
    setIsAuto,
    currentBranch,
    setCurrentBranch,
    branchesLoading,
    setBranchesLoading,
    prMode,
    setPRMode,
    prSnapshot,
    setPRSnapshot,
    prLoading,
    setPRLoading,
    prError,
    setPRError,
    activeDiffs,
    activeLoading,
    activeLoadingFiles,
    isWorkspaceSource,
    noticeText,
    markReverting,
    markLoadingFile,
    requestDiffFile,
    refreshStaleDiffs,
    resetPR,
    requestPRFiles,
    togglePRMode,
    selectSource,
    onBaseBranchSelect,
  }
}

export type DiffViewerState = ReturnType<typeof createDiffViewerState>
