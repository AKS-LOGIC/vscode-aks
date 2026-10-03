/**
 * Logic/state for the task-header background agent strip.
 *
 * Polls background jobs from the host, merges them with tool-part derived
 * agents as a fallback, and exposes the presentation-ready accessors used by
 * <BackgroundAgentsView />. Kept free of JSX so the component file stays small.
 */

import { createEffect, createMemo, createSignal, on, onCleanup, onMount } from "solid-js"
import type { BackgroundJobInfo } from "../../../types/messages"
import { useLanguage } from "../../../context/language"
import { useSession } from "../../../context/session"
import { useVSCode } from "../../../context/vscode"
import { useWorktreeMode } from "../../../context/worktree-mode"
import {
  backgroundAgents,
  backgroundJobAgents,
  fitBackgroundAgents,
  showBackgroundAgent,
  type BackgroundAgent,
} from "../background-agents"
import { openSubagent } from "../open-subagent"

export type BackgroundAgentsModel = ReturnType<typeof useBackgroundAgents>

export function useBackgroundAgents() {
  const session = useSession()
  const language = useLanguage()
  const vscode = useVSCode()
  const worktree = useWorktreeMode()
  const [open, setOpen] = createSignal(false)
  const [jobs, setJobs] = createSignal<BackgroundJobInfo[]>([])
  const [loaded, setLoaded] = createSignal(false)
  const [mounted, setMounted] = createSignal(false)
  let pending: string | undefined
  let list: HTMLDivElement | undefined
  let toggle: HTMLButtonElement | undefined
  let revision = 0

  createEffect(
    on(session.currentSessionID, () => {
      setOpen(false)
      setLoaded(false)
      setJobs([])
      pending = undefined
      if (mounted()) requestJobs()
    }),
  )

  const requestJobs = () => {
    const id = session.currentSessionID()
    if (!id || pending) return
    pending = `${id}:${++revision}`
    vscode.postMessage({ type: "requestBackgroundJobs", sessionID: id, requestID: pending })
  }

  onMount(() => {
    setMounted(true)
    const unsub = vscode.onMessage((message) => {
      if (message.type !== "backgroundJobsLoaded") return
      if (message.sessionID !== session.currentSessionID()) return
      if (message.requestID !== pending) return
      pending = undefined
      if (message.error) {
        setJobs([])
        setLoaded(false)
        return
      }
      setJobs(message.jobs)
      setLoaded(true)
    })
    requestJobs()
    const timer = setInterval(requestJobs, 1000)
    onCleanup(() => {
      setMounted(false)
      unsub()
      clearInterval(timer)
    })
  })

  const fallback = createMemo(() => {
    const id = session.currentSessionID()
    if (!id) return []
    return backgroundAgents(session.getSessionToolParts(id), session.allStatusMap())
  })

  const agents = createMemo(() => {
    const id = session.currentSessionID()
    if (!id) return []
    if (loaded()) return backgroundJobAgents(jobs(), id, session.scopedPermissions(id), session.scopedQuestions(id))
    return fallback()
  })

  const visible = createMemo(() => {
    const id = session.currentSessionID()
    if (!id) return []
    const hidden = session.dismissedBackgroundJobs(id)
    return agents().filter((agent) => showBackgroundAgent(agent, hidden))
  })
  const running = createMemo(() => visible().filter((agent) => agent.status === "running"))
  const summary = createMemo(() => {
    const running = visible().filter((agent) => agent.status === "running").length
    const total = visible().length
    if (total === 1) return language.t("task.backgroundAgents.running.one")
    if (running === 0 || running === total)
      return language.t("task.backgroundAgents.running.many", { count: String(total) })
    return language.t("task.backgroundAgents.summary", { running: String(running), total: String(total) })
  })

  const waiting = createMemo(() => visible().filter((agent) => agent.permission || agent.question).length)

  const label = (agent: BackgroundAgent) =>
    agent.description ?? agent.agent ?? language.t("task.backgroundAgents.untitled")

  const active = createMemo(() =>
    visible().filter((agent) => agent.status === "running" || agent.permission || agent.question),
  )
  createEffect(
    on(
      () => active().length > 0,
      (running, previous) => {
        if (!previous || running) return
        if (list?.contains(document.activeElement)) toggle?.focus({ preventScroll: true })
        setOpen(false)
      },
    ),
  )
  const state = createMemo(() => {
    if (active().length > 0) return "running"
    if (visible().some((agent) => agent.status === "error")) return "error"
    if (visible().some((agent) => agent.status === "cancelled")) return "cancelled"
    return "completed"
  })
  const keys = createMemo(() =>
    [...active(), ...visible().filter((agent) => !active().includes(agent))].map((agent) => agent.jobID),
  )
  const signature = createMemo(() => keys().join("\0"))
  const [box, setBox] = createSignal<HTMLDivElement>()
  const [preview, setPreview] = createSignal<HTMLDivElement>()
  const [overflow, setOverflow] = createSignal<HTMLButtonElement>()
  const [layout, setLayout] = createSignal({ count: 0, offset: 0 })
  const count = createMemo(() => (open() ? 0 : Math.min(layout().count, visible().length)))
  const remaining = createMemo(() => visible().length - count())
  const caption = createMemo(() => (waiting() > 0 ? language.t("task.backgroundAgents.waiting") : summary()))
  const accessible = createMemo(() =>
    state() === "running" ? caption() : `${caption()} (${language.t(`task.backgroundAgents.status.${state()}`)})`,
  )
  const more = (count: number) => language.t("task.backgroundAgents.more", { count: String(count) })

  createEffect(() => {
    const container = box()
    const content = preview()
    const control = overflow()
    if (!signature() || !container || !content || !control || typeof ResizeObserver === "undefined") return
    const items = Array.from(content.children)
    const measure = () => {
      const widths = items.map((item) => item.getBoundingClientRect().width)
      const gap = Number.parseFloat(getComputedStyle(content).columnGap) || 0
      const count =
        container.clientWidth > 0
          ? fitBackgroundAgents(widths, container.clientWidth, control.getBoundingClientRect().width, gap)
          : 0
      const offset = widths.slice(0, count).reduce((sum, width) => sum + width + gap, 0)
      setLayout({ count, offset })
    }
    const observer = new ResizeObserver(measure)
    observer.observe(container)
    observer.observe(control)
    for (const item of items) observer.observe(item)
    onCleanup(() => observer.disconnect())
    measure()
  })

  const status = (agent: BackgroundAgent) => language.t(`task.backgroundAgents.status.${agent.status}`)

  const icon = (status: BackgroundAgent["status"]) => {
    if (status === "completed") return "circle-check" as const
    if (status === "cancelled") return "circle-ban-sign" as const
    if (status === "error") return "warning" as const
    return undefined
  }

  const tooltip = (agent: BackgroundAgent) =>
    `${language.t("task.backgroundAgents.open")}: ${label(agent)} (${agent.permission || agent.question ? language.t("task.backgroundAgents.needsInput") : status(agent)})`

  const openAgent = (agent: BackgroundAgent) =>
    openSubagent({
      sessionID: agent.id,
      title: agent.description,
      parentSessionID: session.currentSessionID(),
      worktree: !!worktree,
      post: vscode.postMessage,
    })

  const cancelAgent = (event: MouseEvent, agent: BackgroundAgent) => {
    event.stopPropagation()
    if (agent.status !== "running") return
    const id = session.currentSessionID()
    if (!id) return
    pending = `${id}:${++revision}`
    vscode.postMessage({ type: "cancelBackgroundJob", jobID: agent.jobID, sessionID: id, requestID: pending })
  }

  const hide = (ids: string[]) => {
    const id = session.currentSessionID()
    if (id) session.dismissBackgroundJobs(id, ids)
  }

  const hideFinished = () =>
    hide(
      agents()
        .filter((agent) => agent.status !== "running")
        .map((agent) => agent.jobID),
    )

  return {
    open,
    setOpen,
    visible,
    running,
    waiting,
    keys,
    layout,
    count,
    remaining,
    caption,
    accessible,
    state,
    more,
    setBox,
    setPreview,
    setOverflow,
    setList: (el: HTMLDivElement) => (list = el),
    setToggle: (el: HTMLButtonElement) => (toggle = el),
    label,
    status,
    icon,
    tooltip,
    openAgent,
    cancelAgent,
    hide,
    hideFinished,
  }
}
