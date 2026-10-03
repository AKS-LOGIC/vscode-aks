import { createEffect, createSignal, onCleanup } from "solid-js"
import { useLanguage } from "../../../src/context/language"
import { useVSCode } from "../../../src/context/vscode"
import type { PRMergeMethod } from "../../../src/types/messages"
import type { PRMergeRequest } from "../../../../src/shared/pr-comment-actions"
import { reviewRequest } from "../pr-review-request"
import { conflictFailed, conflictFiles, setConflictFailed, setConflictFiles } from "../pr-conflict-state"
import { useBaseUpdate } from "../../update-from-base"
import { autoEligible, label } from "./helpers"
import type { Props } from "./types"

/** Merge-state signals, computed labels and wire actions for `PRMerge`. */
export function usePRMerge(props: Props) {
  const { t } = useLanguage()
  const vscode = useVSCode()
  const baseUpdate = useBaseUpdate()
  const [pending, setPending] = createSignal(false)
  const [error, setError] = createSignal<string>()
  const [chosen, setChosen] = createSignal<PRMergeMethod>()
  const [confirming, setConfirming] = createSignal(false)
  const [loadingConflicts, setLoadingConflicts] = createSignal(false)
  const merge = () => props.pr.merge
  const conflictKey = () => `${props.worktreeId}:${props.pr.headRefOid ?? ""}`
  const conflicts = () => (merge()?.mergeable === "conflicting" ? conflictFiles(conflictKey()) : undefined)
  const methods = () => merge()?.methods ?? []
  const selected = () => {
    const value = chosen()
    return value && methods().includes(value) ? value : (merge()?.method ?? methods().at(0) ?? "squash")
  }
  const state = () => merge()?.state ?? "unknown"
  const auto = () => autoEligible(merge(), state())
  const blocked = () => pending() || (state() !== "clean" && !auto())
  const target = () => ({
    projectId: props.projectId,
    worktreeId: props.worktreeId,
    prNumber: props.pr.number,
    prUrl: props.pr.url,
  })
  const send = (message: PRMergeRequest) => {
    if (pending()) return
    setPending(true)
    setError(undefined)
    reviewRequest(message, vscode.postMessage, (result) => {
      if (result.type !== `${message.type}Result`) return
      setPending(false)
      if (!result.success) setError(result.error ?? t("agentManager.pr.merge.failed"))
    })
  }
  const update = () => {
    const head = props.pr.headRefOid
    if (!head) return
    send({
      ...target(),
      type: "agentManager.updatePRBranch",
      requestId: crypto.randomUUID(),
      head,
    })
  }
  const mergePR = (auto: boolean) => {
    const head = props.pr.headRefOid
    if (!head) return
    send({
      ...target(),
      type: "agentManager.mergePR",
      requestId: crypto.randomUUID(),
      method: selected(),
      auto,
      head,
    })
  }
  const disableAuto = () => {
    send({ ...target(), type: "agentManager.disablePRAutoMerge", requestId: crypto.randomUUID() })
  }
  let requestKey: string | undefined
  let cancel: (() => void) | undefined
  createEffect(() => {
    if (props.mode !== "status") return
    const value = merge()
    if (value?.mergeable !== "conflicting") return
    const base = props.pr.baseRefOid
    const head = props.pr.headRefOid
    if (!base || !head) return
    const key = conflictKey()
    if (conflictFiles(key) || conflictFailed(key) || requestKey === key) return
    cancel?.()
    requestKey = key
    setLoadingConflicts(true)
    const dispose = reviewRequest(
      { ...target(), type: "agentManager.loadPRConflicts", requestId: crypto.randomUUID(), base, head },
      vscode.postMessage,
      (result) => {
        if (result.type !== "agentManager.loadPRConflictsResult") return
        setLoadingConflicts(false)
        if (result.success) setConflictFiles(key, result.files ?? [])
        else setConflictFailed(key)
      },
      30_000,
      true,
    )
    cancel = dispose
    onCleanup(() => {
      dispose()
      if (cancel === dispose) cancel = undefined
      if (requestKey === key) {
        requestKey = undefined
        setLoadingConflicts(false)
      }
    })
  })
  const confirm = () => {
    setConfirming(true)
  }
  const fix = () => baseUpdate(props.worktreeId, props.projectId, props.sessionId)
  const statusLabel = () => {
    if (merge()?.mergeable === "conflicting") return t("agentManager.pr.merge.conflicts")
    if (state() === "behind") return t("agentManager.pr.merge.behind")
    if (state() === "blocked") return t("agentManager.pr.merge.blocked")
    if (state() === "unstable") return t("agentManager.pr.merge.unstable")
    if (state() === "draft") return t("agentManager.pr.merge.draft")
    if (state() === "has_hooks") return t("agentManager.pr.merge.checking")
    if (state() === "clean") return t("agentManager.pr.merge.ready")
    return t("agentManager.pr.merge.checking")
  }
  const statusHint = () => {
    if (merge()?.mergeable === "conflicting") return t("agentManager.pr.merge.conflictsHint")
    if (state() === "behind") return t("agentManager.pr.merge.behindHint")
    if (state() === "blocked") return t("agentManager.pr.merge.blockedHint")
    if (state() === "unstable") return t("agentManager.pr.merge.unstableHint")
    if (state() === "draft") return t("agentManager.pr.merge.draftHint")
    return undefined
  }
  const footerNote = () => {
    if (merge()?.auto) return t("agentManager.pr.merge.autoNote")
    if (state() === "clean") return undefined
    if (auto()) return t("agentManager.pr.merge.autoMethodNote", { method: label(selected(), t) })
    return t("agentManager.pr.merge.unavailableNote")
  }
  const statusIcon = () => {
    if (merge()?.mergeable === "conflicting" || state() === "unstable" || state() === "behind") return "warning"
    if (state() === "clean") return "circle-check"
    return "warning"
  }

  return {
    t,
    merge,
    pending,
    error,
    confirming,
    setConfirming,
    setChosen,
    loadingConflicts,
    conflicts,
    methods,
    selected,
    state,
    blocked,
    update,
    mergePR,
    disableAuto,
    confirm,
    fix,
    statusLabel,
    statusHint,
    footerNote,
    statusIcon,
  }
}
