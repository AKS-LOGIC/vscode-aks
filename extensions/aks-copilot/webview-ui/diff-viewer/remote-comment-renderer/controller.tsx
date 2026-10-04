import {
  For,
  createEffect,
  createMemo,
  createSignal,
  getOwner,
  on,
  onCleanup,
  runWithOwner,
  type Owner,
} from "solid-js"
import { render as mount } from "solid-js/web"
import type { DiffLineAnnotation } from "@pierre/diffs"
import type { PRComment } from "../../../src/webview-shared/pr-types.ts"
import type { PRTarget } from "../../../src/shared/pr-comment-actions"
import { useVSCode } from "../../src/context/vscode"
import { useLanguage } from "../../src/context/language"
import { mapRemoteComments, remoteLocation, type RemoteCommentMap } from "../remote-comments"
import { RemoteCardView } from "./card"
import type { Entry, Mounted, Options, RemoteAnnotationMeta, RemoteCommentController } from "./types"

export function createRemoteCommentController(options: Options): RemoteCommentController {
  const vscode = useVSCode()
  const { t } = useLanguage()
  const owner: Owner | null = getOwner()
  const entries = new Map<string, Entry>()
  const mounted = new Map<string, Mounted>()
  const annotations = new Map<string, { ids: string; value: DiffLineAnnotation<RemoteAnnotationMeta> }>()
  const mapped = createMemo<RemoteCommentMap>(() => {
    if (!options.active()) return { anchors: new Map(), pending: new Map(), outside: [] }
    return mapRemoteComments(options.comments() ?? [], options.diffs())
  })
  let disposed = false
  let observer: MutationObserver | undefined

  const releaseMounted = (item: Mounted) => {
    if (item.frame !== undefined) cancelAnimationFrame(item.frame)
    item.dispose()
    if (mounted.get(item.key) === item) mounted.delete(item.key)
    if (mounted.size === 0) {
      observer?.disconnect()
      observer = undefined
    }
  }

  const disposeMounted = () => {
    for (const item of mounted.values()) releaseMounted(item)
  }

  const entry = (comment: PRComment): Entry => {
    const current = entries.get(comment.threadId)
    if (current) {
      current.setComment(comment)
      return current
    }
    const [value, setValue] = createSignal(comment)
    const [open, setOpen] = createSignal(!comment.resolved && !comment.outdated)
    const [sent, setSent] = createSignal(false)
    const [pending, setPending] = createSignal<{ route: PRTarget; resolved: boolean }>()
    const [error, setError] = createSignal<string>()
    const next = {
      comment: value,
      setComment: setValue,
      open,
      setOpen,
      sent,
      setSent,
      pending,
      setPending,
      error,
      setError,
    }
    entries.set(comment.threadId, next)
    return next
  }

  const sync = () => {
    if (!options.active()) return
    const current = new Set<string>()
    for (const comment of options.comments() ?? []) {
      current.add(comment.threadId)
      entry(comment)
    }
    for (const id of entries.keys()) {
      if (!current.has(id)) entries.delete(id)
    }
  }

  createEffect(
    on(
      () => [options.key(), options.active()] as const,
      () => {
        disposeMounted()
        entries.clear()
        annotations.clear()
      },
      { defer: true },
    ),
  )

  createEffect(() => {
    for (const comment of options.comments() ?? []) {
      const item = entries.get(comment.threadId)
      const pending = item?.pending()
      if (!pending) continue
      const route = options.target?.(comment)
      if (JSON.stringify(route) !== JSON.stringify(pending.route) || comment.resolved === pending.resolved)
        item?.setPending(undefined)
    }
  })
  const unsubscribe = vscode.onMessage((msg) => {
    if (msg.type !== "agentManager.resolveCommentResult" && msg.type !== "agentManager.unresolveCommentResult") return
    const item = entries.get(msg.threadId)
    const pending = item?.pending()
    if (!item || !pending || msg.projectId !== pending.route.projectId || msg.worktreeId !== pending.route.worktreeId)
      return
    if (msg.success) return
    item.setPending(undefined)
    item.setOpen(true)
    item.setError(
      t(
        msg.type === "agentManager.resolveCommentResult"
          ? "agentManager.pr.comment.resolveFailed"
          : "agentManager.pr.comment.unresolveFailed",
        { error: msg.error || t("common.requestFailed") },
      ),
    )
  })
  onCleanup(unsubscribe)

  createEffect(
    on(
      () => [options.key(), options.active(), options.comments(), options.diffs()] as const,
      () => sync(),
      { defer: true },
    ),
  )

  const card = (id: string, inline: boolean) => {
    const comment = (options.comments() ?? []).find((value) => value.threadId === id)
    if (comment) entry(comment)
    const item = entries.get(id)
    if (!item) return undefined
    return (
      <RemoteCardView
        item={item}
        inline={inline}
        target={() => options.target?.(item.comment())}
        reactions={options.reactions}
        applySuggestions={options.applySuggestions}
        activeTerminalId={options.activeTerminalId}
        onSendClick={options.onSendClick}
        onOpenFile={options.onOpenFile}
        onOpenUrl={options.onOpenUrl}
      />
    )
  }

  const render = (meta: RemoteAnnotationMeta) => {
    if (disposed) return
    const key = `${meta.file}:${meta.side}:${meta.line}`
    const ids = meta.comments.map((comment) => comment.threadId)
    const current = mounted.get(key)
    if (current) {
      current.setIds(ids)
      return current.host
    }
    const host = document.createElement("div")
    host.className = "am-remote-comment-annotations"
    host.dataset.remoteAnnotation = key
    const [values, setIds] = createSignal(ids)
    const attach = () => mount(() => <For each={values()}>{(id) => card(id, true)}</For>, host)
    const dispose = owner ? runWithOwner(owner, attach) : attach()
    if (!dispose) return
    const item: Mounted = { key, host, setIds, dispose }
    mounted.set(key, item)
    item.frame = requestAnimationFrame(() => {
      item.frame = undefined
      if (!host.isConnected) return releaseMounted(item)
      const parent = host.parentNode
      const scope = host.closest(".am-diff-panel, .am-review-layout") ?? parent?.parentNode ?? parent
      if (!(scope instanceof Node)) return
      observer ??= new MutationObserver(() => {
        for (const item of mounted.values()) {
          if (item.frame === undefined && !item.host.isConnected) releaseMounted(item)
        }
      })
      observer.observe(scope, { childList: true, subtree: true })
    })
    return host
  }

  const fileAnnotations = (file: string) =>
    createMemo(
      () =>
        (mapped().anchors.get(file) ?? []).map((anchor) => {
          const ids = anchor.comments.map((comment) => comment.threadId).join("\0")
          const key = `${anchor.file}:${anchor.side}:${anchor.line}`
          const current = annotations.get(key)
          if (current?.ids === ids) return current.value
          const value: DiffLineAnnotation<RemoteAnnotationMeta> = {
            side: anchor.side,
            lineNumber: anchor.line,
            metadata: { type: "remote", ...anchor },
          }
          annotations.set(key, { ids, value })
          return value
        }),
      [],
      { equals: (a, b) => a.length === b.length && a.every((item, index) => item === b.at(index)) },
    )

  const outside = createMemo(() => mapped().outside.map((comment) => comment.threadId))

  onCleanup(() => {
    disposed = true
    disposeMounted()
    entries.clear()
  })

  return {
    map: mapped,
    annotations: fileAnnotations,
    outside,
    fileCount: (file) => {
      const map = mapped()
      const anchors = map.anchors.get(file) ?? []
      return anchors.reduce((count, anchor) => count + anchor.comments.length, map.pending.get(file)?.length ?? 0)
    },
    location: (file, id) => remoteLocation(mapped(), file, id),
    open: (id) => {
      const comment = (options.comments() ?? []).find((item) => item.threadId === id)
      if (comment) entry(comment).setOpen(true)
    },
    render,
    card,
    cleanup: () => disposeMounted(),
  }
}
