import { batch } from "solid-js"
import type { ExtensionMessage } from "../../src/types/messages"
import { mergeWorktreeDiffs, resolveDiffFile } from "../diff-state"
import { samePR, type DiffViewerState } from "./state"

export function handleDiffViewerMessage(msg: ExtensionMessage, s: DiffViewerState) {
  if (msg.type === "diffViewer.context") {
    if (s.context() === msg.key) return
    batch(() => {
      s.setContext(msg.key)
      s.setDiffs([])
      s.setComments([])
      s.setRemote([])
      s.setTarget(undefined)
      s.setThreads([])
      s.setFocus(undefined)
      s.setInitialFile(undefined)
      s.setLoadingFiles(new Set<string>())
      s.setReverting(new Set<string>())
      s.setBranches([])
      s.setDefaultBranch("")
      s.setAutoBase(undefined)
      s.setCurrentBase(undefined)
      s.setCurrentBranch(undefined)
      s.setIsAuto(true)
      s.resetPR()
    })
    return
  }
  if (msg.type === "diffViewer.prComments") {
    // Only clear local comments when the PR identity changes. Ref-only
    // refreshes (a push or rebase) must keep unsent comments.
    const changed = !samePR(s.target(), msg.target)
    batch(() => {
      s.setRemote(msg.comments)
      s.setTarget(msg.target)
      s.setThreads(msg.threads ?? [])
      if (changed) {
        s.setComments([])
        s.setDiffStyle(s.savedDiffStyle() ?? "unified")
        s.setPRMode(false)
      }
    })
    s.requestPRFiles(msg.target)
    return
  }
  if (msg.type === "diffViewer.focusComment") {
    s.setFocus({ id: msg.id, file: msg.file })
    return
  }
  if (msg.type === "diffViewer.diffs") {
    // Preserve cached `before`/`after` across polls so summarized polling
    // updates don't clobber loaded detail. Mirrors the agent manager's
    // worktree diff merge — see worktree-diff-controller.ts.
    const merged = mergeWorktreeDiffs(s.diffs(), msg.diffs)
    s.setDiffs(merged.diffs)
    if (merged.stale.size > 0) s.refreshStaleDiffs(merged.stale)
    return
  }

  if (msg.type === "diffViewer.diffFile") {
    s.setDiffs((prev) => resolveDiffFile(prev, msg.file, msg.diff))
    s.markLoadingFile(msg.file, false)
    return
  }

  if (msg.type === "diffViewer.loading") {
    s.setLoading(msg.loading)
    return
  }

  if (msg.type === "diffViewer.revertFileResult") {
    s.markReverting(msg.file, false)
    return
  }

  if (msg.type === "diffViewer.markdownRender") {
    s.setMarkdown(msg.render)
    return
  }
  if (msg.type === "diffViewer.initialDiffStyle") {
    if (msg.style === "unified" || msg.style === "split") {
      s.setSavedDiffStyle(msg.style)
      s.setDiffStyle(msg.style)
    }
    return
  }
  if ((msg as { type: string; file?: string }).type === "diffViewer.initialFile") {
    s.setInitialFile((msg as { file?: string }).file)
    return
  }
  if ((msg as { type: string; render?: boolean }).type === "diffViewer.initialMarkdown") {
    s.setMarkdown((msg as { render?: boolean }).render === true)
    return
  }
  if (msg.type === "setAvailableSources") {
    batch(() => {
      s.setAvailableSources(msg.descriptors)
      s.setCurrentSourceId(msg.currentId)
      s.setLoadingFiles(new Set<string>())
    })
    return
  }

  if (msg.type === "diffViewer.capabilities") {
    s.setCapabilities(msg.capabilities)
    return
  }

  if (msg.type === "diffViewer.notice") {
    s.setNotice(msg.notice)
    return
  }

  if (msg.type === "diffViewer.branches") {
    s.setBranches(msg.branches)
    s.setDefaultBranch(msg.defaultBranch)
    s.setAutoBase(msg.autoBase)
    s.setCurrentBase(msg.currentBase)
    s.setIsAuto(msg.isAuto)
    s.setCurrentBranch(msg.currentBranch)
    s.setBranchesLoading(false)
    return
  }
}
