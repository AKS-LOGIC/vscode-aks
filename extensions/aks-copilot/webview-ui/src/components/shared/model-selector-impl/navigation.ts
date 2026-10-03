import { CLEAR_KEY, groupKey } from "./shapes"
import type { ModelRow, ModelSelectorBaseProps } from "./shapes"
import type { ModelSelectorState } from "./state"
import { isEnterKeyCommitNotIme } from "../../../utils/ime-enter"
import type { EnrichedModel } from "../../../context/provider"

/** Pointer, keyboard and programmatic interaction handlers for the selector. */
export function createModelSelectorNavigation(core: ModelSelectorState, props: ModelSelectorBaseProps) {
  const { dom, flags } = core
  const session = core.session

  function onSplitterMouseDown(e: MouseEvent) {
    e.preventDefault()
    const startY = e.clientY
    const startH = core.previewHeight()
    const body = dom.bodyRef

    function onMove(e: MouseEvent) {
      if (!body) return
      const delta = e.clientY - startY
      // Subtract fixed chrome (search wrapper + splitter) so the list always
      // retains at least 80px, rather than the preview consuming that space.
      const chrome = (dom.searchWrapperRef?.offsetHeight ?? 0) + (dom.splitterRef?.offsetHeight ?? 0)
      const max = body.offsetHeight - chrome - 80
      core.setPreviewHeight(Math.max(80, Math.min(max, startH + delta)))
    }

    function onUp() {
      window.removeEventListener("mousemove", onMove)
      window.removeEventListener("mouseup", onUp)
    }

    window.addEventListener("mousemove", onMove)
    window.addEventListener("mouseup", onUp)
  }

  function toggleGroup(key: string) {
    const target = groupKey(key)
    core.setSelectedKey(target)
    core.setBrowsing(true)
    core.setNavigating(true)
    core.setCollapsed((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
    scrollSelectedIntoView()
  }

  function pick(model: EnrichedModel) {
    props.onSelect(model.providerID, model.id)
    core.setOpen(false)
    props.onPick?.()
  }

  function pickClear() {
    core.setSelectedKey(CLEAR_KEY)
    core.setPreActiveKey(CLEAR_KEY)
    core.setPreviewKey(CLEAR_KEY)
    props.onSelect("", "")
    core.setOpen(false)
    props.onPick?.()
  }

  function cancel() {
    if (!core.open()) return
    core.setOpen(false)
    props.onCancel?.()
  }

  function setRow(key: string) {
    core.setSelectedKey(key)
    core.setPreActiveKey(key)
  }

  function schedulePreview(key: string | null) {
    clearTimeout(flags.previewTimer)
    flags.previewTimer = setTimeout(() => core.setPreviewKey(key), 200)
  }

  function pointerMove(e: MouseEvent) {
    const target = e.target
    if (!(target instanceof Element)) return
    const item = target.closest<HTMLElement>('[role="treeitem"][data-key]')
    const key = item?.dataset.key
    if (!key) return
    const moved =
      flags.pointerX !== undefined &&
      flags.pointerY !== undefined &&
      (e.clientX !== flags.pointerX || e.clientY !== flags.pointerY)
    flags.pointerX = e.clientX
    flags.pointerY = e.clientY
    if (!moved) return
    core.setPointer(true)
    core.setSelectedKey(key)
  }

  function scrollRow(key: string | null | undefined, block: ScrollLogicalPosition = "nearest") {
    if (!key) return
    const idx = core.nodeIndex().get(key)
    if (idx === undefined) return
    const align = block === "center" || block === "start" || block === "end" ? block : "nearest"
    core.virtualizer()?.scrollToIndex(idx, { align })
  }

  function activate(key: string) {
    core.setSelectedKey(key)
    core.setBrowsing(true)
    core.setNavigating(true)
    const row = core.nodeMap().get(key)?.row
    core.setPreActiveKey(row?.model ? key : null)
    schedulePreview(row?.model ? key : null)
    scrollSelectedIntoView()
  }

  function move(step: number) {
    const list = core.nodes()
    if (list.length === 0) return
    const idx = core.nodeIndex().get(core.selectedKey()) ?? (step > 0 ? -1 : list.length)
    const next = Math.max(0, Math.min(idx + step, list.length - 1))
    const key = list[next]?.key
    if (key) activate(key)
  }

  function edge(index: number) {
    const key = core.nodes()[index]?.key
    if (key) activate(key)
  }

  function horizontal(step: -1 | 1) {
    if (core.hasSearch()) return
    const node = core.nodeMap().get(core.selectedKey())
    if (!node) return
    if (node.kind === "group" && node.group && node.group.label) {
      if (step === -1 && core.isGroupOpen(node.group.key)) {
        toggleGroup(node.group.key)
        return
      }
      if (step === 1 && !core.isGroupOpen(node.group.key)) {
        toggleGroup(node.group.key)
        return
      }
      if (step === 1) {
        const key = node.group.rows[0]?.key
        if (key) activate(key)
      }
      return
    }
    if (step === -1 && node.group) activate(groupKey(node.group.key))
  }

  function selectRow(row: ModelRow) {
    if (row.kind === "clear") {
      pickClear()
      return
    }
    if (!row.model) return
    setRow(row.key)
    core.setPreviewKey(row.key)
    pick(row.model)
  }

  function toggleFavorite(model: EnrichedModel, row: ModelRow) {
    if (!session) return
    const canon = core.canonicalKey(model)
    // When unfavoriting from the top duplicate, the favorite row will
    // disappear — anchor to the canonical provider row instead so the
    // scroll restore finds an element that still exists after rerender.
    const key = row.kind === "favorite" ? canon : row.key
    const idx = core.nodeIndex().get(key)
    core.setAnchor({
      key,
      offset: idx !== undefined ? core.virtualizer()?.getItemOffset(idx) : undefined,
      scroll: dom.listRef?.scrollTop ?? 0,
    })
    if (row.kind === "favorite") {
      setRow(canon)
      core.setPreviewKey(canon)
    }
    session.toggleFavorite(model.providerID, model.id)
  }

  function handleKeyDown(e: KeyboardEvent) {
    const list = core.nodes()

    if (e.key === "Escape") {
      e.preventDefault()
      cancel()
      return
    }

    if (list.length === 0) return

    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault()
      core.setPointer(false)
      move(e.key === "ArrowDown" ? 1 : -1)
      return
    }

    if (core.navigating() && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
      e.preventDefault()
      core.setPointer(false)
      horizontal(e.key === "ArrowLeft" ? -1 : 1)
      return
    }

    if (core.navigating() && (e.key === "Home" || e.key === "End")) {
      e.preventDefault()
      core.setPointer(false)
      edge(e.key === "Home" ? 0 : list.length - 1)
      return
    }

    if (isEnterKeyCommitNotIme(e)) {
      const node = core.nodeMap().get(core.selectedKey())
      if (!node) return
      e.preventDefault()
      if (node.kind === "group" && node.group) {
        toggleGroup(node.group.key)
        return
      }
      if (node.row) selectRow(node.row)
    }
  }

  function scrollSelectedIntoView() {
    requestAnimationFrame(() => {
      scrollRow(core.preActiveKey() ?? core.selectedKey(), "nearest")
    })
  }

  return {
    onSplitterMouseDown,
    toggleGroup,
    pick,
    pickClear,
    cancel,
    setRow,
    schedulePreview,
    pointerMove,
    scrollRow,
    activate,
    move,
    edge,
    horizontal,
    selectRow,
    toggleFavorite,
    handleKeyDown,
    scrollSelectedIntoView,
  }
}

export type ModelSelectorNavigation = ReturnType<typeof createModelSelectorNavigation>
