import { createEffect, createMemo, createSignal, onCleanup } from "solid-js"
import type { DragEvent } from "@thisbeyond/solid-dnd"
import { useDialog } from "@aks-copilot/ui/context/dialog"
import { useVSCode } from "../../src/context/vscode"
import { OrphanDialog } from "../orphans/OrphanDialog"
import { useBaseUpdate } from "../update-from-base"
import { applyTabOrder, firstOrderedTitle, reorderTabs } from "../tab-order"
import {
  buildSidebarOrder,
  buildTopLevelItems,
  sortWorktrees,
} from "../section-helpers"
import { LOCAL, nextSelectionAfterDelete } from "../navigate"
import { outsideSidebar, sectionAwareDetector } from "../section-dnd"
import { createProjectStore } from "../project/store"
import { projectSidebarOrder, projectWorktreeRow } from "../project-local-navigation"
import { rootSessions } from "../project/session-filter"
import { createWorktreeCompletion } from "../worktree-completion"
import { worktreeDropReference } from "../worktree-references"
import { beginPromptMentionDrop, endPromptMentionDrop } from "../../src/utils/prompt-mention-drop"
import type { Props } from "./types"

/** Setup, drag-and-drop and rename state for one expanded project. */
export function useProjectSidebar(props: Props) {
  const vscode = useVSCode()
  const dialog = useDialog()
  const updateBase = useBaseUpdate()
  const store = props.store ?? createProjectStore(props.project.id)
  if (!props.store) {
    createEffect(() => {
      const state = props.state
      if (state) store.applyState(state)
    })
  }
  const [pending, setPending] = createSignal<string>()
  const [renaming, setRenaming] = createSignal<string>()
  const [dragging, setDragging] = createSignal<string>()
  const [dragOrigin, setDragOrigin] = createSignal<string[]>()
  const [name, setName] = createSignal("")
  let pendingTimer: ReturnType<typeof setTimeout> | undefined
  onCleanup(() => clearTimeout(pendingTimer))
  const post = (message: Record<string, unknown>) =>
    vscode.postMessage({ ...message, projectId: props.project.id } as never)
  /** Arm on the first click, execute on the second, matching the legacy sidebar. */
  const confirmDelete = (worktreeId: string) => {
    if (props.busy(worktreeId) || props.blocked(worktreeId)) return
    if (pending() === worktreeId) {
      clearTimeout(pendingTimer)
      setPending(undefined)
      store.setBusy((prev) => new Map([...prev, [worktreeId, { reason: "deleting" as const }]]))
      post({ type: "agentManager.deleteWorktree", worktreeId })
      selectAfterDelete(worktreeId)
      return
    }
    clearTimeout(pendingTimer)
    setPending(worktreeId)
    pendingTimer = setTimeout(() => setPending(undefined), 2500)
  }
  const state = () => props.state
  const sessions = (worktreeId: string | null) => rootSessions(props.sessions ?? [], worktreeId)
  const active = () => props.selectedProject === props.project.id
  const runs = () => store.runStatuses()
  const sections = () => store.sections()
  const worktrees = () => store.worktrees()
  const order = () => store.worktreeOrder()
  const completion = createWorktreeCompletion(
    () => sortWorktrees(worktrees(), order()),
    () => props.project.id,
    (wt) => wt.label || firstOrderedTitle(sessions(wt.id), store.tabOrder()[wt.id], wt.branch),
  )
  const sorted = completion.rows
  const members = (sectionId: string) => sorted().filter((wt) => wt.sectionId === sectionId)
  const ungrouped = createMemo(() => sorted().filter((wt) => !wt.sectionId))
  const top = createMemo(() => buildTopLevelItems(sections(), ungrouped(), sorted(), order()))
  const sidebarOrder = createMemo(() => projectSidebarOrder(top(), sorted(), sections(), members))
  const openOrphanDialog = () =>
    dialog.show(() => (
      <OrphanDialog
        orphans={store.orphanDirectories()}
        onReveal={(path) => post({ type: "agentManager.revealPath", path })}
        onDelete={(paths) => {
          post({ type: "agentManager.cleanOrphanDirectories", paths })
          dialog.close()
        }}
        onClose={() => dialog.close()}
      />
    ))
  const localState = () => props.activityFor(null)

  const selectAfterDelete = (id: string) => {
    if (!active() || props.selection !== id) return
    const ids = new Set(store.managedSessions().map((item) => item.worktreeId))
    const order = buildSidebarOrder(top(), sorted(), sections(), members, id)
      .filter((item) => item.type === "wt")
      .map((item) => item.id)
    const next = nextSelectionAfterDelete(
      id,
      order,
      (id) => ids.has(id) && !props.busy(id) && !store.staleWorktreeIds().has(id),
    )
    if (next === LOCAL) return props.onSelectLocal(props.project.id)
    props.onSelectWorktree(props.project.id, next)
  }

  const row = (id: string) =>
    projectWorktreeRow({
      projectId: props.project.id,
      activeProjectId: props.selectedProject,
      worktreeId: id,
      activeId: props.selection ?? props.currentSessionID?.(),
      flatIds: sidebarOrder(),
      bindings: props.bindings,
      shortcuts: props.shortcutMap?.(),
    })

  const scope = (kind: "section" | "worktree", id: string) => `${props.project.id}:${kind}:${id}`
  const parse = (kind: "section" | "worktree", value: unknown) => {
    if (typeof value !== "string") return
    const prefix = `${props.project.id}:${kind}:`
    return value.startsWith(prefix) ? value.slice(prefix.length) : undefined
  }

  const worktreeIds = createMemo(() => new Set(worktrees().map((wt) => wt.id)))
  const sectionIds = createMemo(() => new Set(sections().map((section) => scope("section", section.id))))
  const home = createMemo(
    () =>
      new Map(
        worktrees().map(
          (wt) => [scope("worktree", wt.id), wt.sectionId ? scope("section", wt.sectionId) : undefined] as const,
        ),
      ),
  )
  const detector = sectionAwareDetector(sectionIds, home)
  const dragIds = createMemo(() => sorted().map((wt) => scope("worktree", wt.id)))

  const onDragStart = (event: DragEvent) => {
    const id = parse("worktree", event.draggable?.id)
    if (!id || !worktreeIds().has(id)) return
    setDragging(id)
    setDragOrigin(order())
    const wt = worktrees().find((item) => item.id === id)
    if (wt) {
      beginPromptMentionDrop({
        kind: "worktree",
        worktree: worktreeDropReference(
          wt,
          wt.label || firstOrderedTitle(sessions(wt.id), store.tabOrder()[wt.id], wt.branch),
          sessions(wt.id).map((session) => ({ id: session.id })),
          wt.id === props.selection || store.staleWorktreeIds().has(wt.id) || store.busy().has(wt.id),
        ),
      })
    }
    document.body.classList.add("am-wt-dragging-active")
  }

  const onDragOver = (event: DragEvent) => {
    // Once the card leaves the sidebar it is on its way to the prompt, so stop
    // reordering the list under it.
    if (outsideSidebar(event.draggable)) return
    const from = parse("worktree", event.draggable?.id)
    const to = parse("worktree", event.droppable?.id)
    if (!from || !to || !worktreeIds().has(from) || !worktreeIds().has(to)) return
    store.setWorktreeOrder((previous) => {
      const current = applyTabOrder(
        sorted().map((wt) => ({ id: wt.id })),
        previous,
      ).map((item) => item.id)
      return reorderTabs(current, from, to) ?? previous
    })
  }

  const onDragEnd = (event: DragEvent) => {
    const handled = endPromptMentionDrop()
    const from = parse("worktree", event.draggable?.id)
    const section = parse("section", event.droppable?.id)
    const to = parse("worktree", event.droppable?.id)
    setDragging(undefined)
    const origin = dragOrigin()
    setDragOrigin(undefined)
    document.body.classList.remove("am-wt-dragging-active")
    // A drop on the prompt inserts a mention. Do not also move the worktree to
    // whatever section happens to be under the pointer. Both this path and an
    // outside release undo the reorder applied while passing over sibling rows.
    if (handled || outsideSidebar(event.draggable)) {
      if (origin) store.setWorktreeOrder(origin)
      return
    }
    if (!from || !worktreeIds().has(from)) {
      if (origin) store.setWorktreeOrder(origin)
      return
    }
    if (section && sections().some((item) => item.id === section)) {
      post({ type: "agentManager.moveToSection", worktreeIds: [from], sectionId: section })
      return
    }
    if (!to || !worktreeIds().has(to)) {
      if (origin) store.setWorktreeOrder(origin)
      return
    }
    post({ type: "agentManager.setWorktreeOrder", order: order() })
  }

  onCleanup(() => document.body.classList.remove("am-wt-dragging-active"))

  // Escape unmounts the focused rename input, which fires a synchronous blur
  // that would re-commit the cancelled value; this flag swallows that blur.
  let cancelled = false
  const commitRename = (worktreeId: string) => {
    if (cancelled) {
      cancelled = false
      return
    }
    const label = name().trim()
    setRenaming(undefined)
    if (label) post({ type: "agentManager.renameWorktree", worktreeId, label })
  }
  const cancelRename = () => {
    cancelled = true
    setRenaming(undefined)
  }

  return {
    updateBase,
    store,
    post,
    state,
    sessions,
    active,
    runs,
    sections,
    worktrees,
    order,
    completion,
    sorted,
    members,
    ungrouped,
    top,
    sidebarOrder,
    openOrphanDialog,
    localState,
    selectAfterDelete,
    row,
    scope,
    detector,
    dragIds,
    onDragStart,
    onDragOver,
    onDragEnd,
    pending,
    setPending,
    renaming,
    setRenaming,
    name,
    setName,
    dragging,
    commitRename,
    cancelRename,
    confirmDelete,
  }
}
