import { createEffect, onCleanup, untrack } from "solid-js"
import { CLEAR_KEY, modelKey, type ModelSelectorBaseProps } from "./shapes"
import type { ModelSelectorState } from "./state"
import type { ModelSelectorNavigation } from "./navigation"

/** Reactive sync effects and window listeners for the selector. */
export function installModelSelectorEffects(
  core: ModelSelectorState,
  props: ModelSelectorBaseProps,
  nav: ModelSelectorNavigation,
) {
  const { dom, flags } = core

  // When the visible tree changes, preserve virtual focus only while its
  // active descendant remains rendered. Collapsing a group moves focus to
  // its heading before removing the child nodes.
  createEffect(() => {
    core.nodes() // track
    core.setSelectedKey((prev) => {
      if (core.nodeMap().has(prev)) return prev
      const next = untrack(() => core.activeKey(core.activeModel()))
      return core.nodeMap().has(next) ? next : core.defaultKey()
    })
    core.setPreActiveKey((prev) => (prev && core.rowMap().has(prev) ? prev : null))
    core.setPreviewKey((prev) => (prev && core.rowMap().has(prev) ? prev : null))
  })

  createEffect(() => {
    const saved = core.anchor()
    core.nodes()
    if (!saved) return
    requestAnimationFrame(() => {
      const handle = core.virtualizer()
      const idx = core.nodeIndex().get(saved.key)
      if (handle && idx !== undefined && saved.offset !== undefined) {
        // Keep the anchored row pinned to the same viewport position after
        // rows above it appear or disappear, even while it is virtualized out.
        handle.scrollTo(handle.getItemOffset(idx) - (saved.offset - saved.scroll))
      } else {
        handle?.scrollTo(saved.scroll)
      }
      core.setAnchor(null)
    })
  })

  // Reset selection when the search filter changes. Uses canonicalKey
  // directly (not activeKey) to avoid a reactive dependency on favoriteKeys,
  // which would cause star/unstar to reset selection mid-interaction.
  // Falls back to defaultKey when the active model is filtered out.
  createEffect(() => {
    const query = core.search()
    const list = core.filtered()
    const searchChanged = query !== flags.previousSearch
    flags.previousSearch = query
    untrack(() => {
      const active = core.activeModel()
      const canon = active ? core.canonicalKey(active) : null
      const match = list[0]
      const first = match ? core.canonicalKey(match) : null
      const next =
        core.hasSearch() && first
          ? first
          : canon && core.rowMap().has(canon)
            ? canon
            : first && core.rowMap().has(first)
              ? first
              : props.allowClear
                ? CLEAR_KEY
                : core.defaultKey()
      core.setSelectedKey(next)
      core.setBrowsing(core.hasSearch() && (!!first || props.allowClear === true))
      core.setNavigating(false)
      core.setPreActiveKey(next)
      core.setPreviewKey(next)
      if (!core.open() || !searchChanged) return
      if (flags.scrollFrame !== undefined) cancelAnimationFrame(flags.scrollFrame)
      flags.scrollFrame = requestAnimationFrame(() => {
        flags.scrollFrame = undefined
        nav.scrollRow(next, "nearest")
      })
    })
  })

  createEffect(() => {
    if (core.open()) {
      const active = core.activeModel()
      const snap = active ? modelKey(active.providerID, active.id) : null
      core.setOpenSnapshot(snap)
      // Defer key resolution to next microtask so favoriteModels/groups/rows
      // recompute with the snapshot before we try to resolve the key.
      queueMicrotask(() => {
        const next = core.activeKey(core.activeModel())
        core.setSelectedKey(next ?? core.defaultKey())
        core.setBrowsing(true)
        core.setNavigating(false)
        core.setPreActiveKey(next)
        core.setPreviewKey(next)
        requestAnimationFrame(() => {
          dom.searchRef?.focus()
          nav.scrollRow(next ?? CLEAR_KEY, "center")
        })
      })
      return
    }
    core.setOpenSnapshot(null)
    core.setBrowsing(false)
    core.setNavigating(false)
    core.setSearch("")
    clearTimeout(flags.previewTimer)
    if (flags.scrollFrame !== undefined) cancelAnimationFrame(flags.scrollFrame)
    flags.scrollFrame = undefined
  })

  // Register before the popover mounts so programmatic slash-command opens
  // always restore the prompt before the popover's own Escape handler runs.
  const onTrigger = (event: Event) => {
    const source = (event as CustomEvent<{ source?: string }>).detail?.source
    if (source !== props.trigger || props.blocked) return
    core.setOpen(true)
  }
  const onEscape = (e: KeyboardEvent) => {
    if (!core.open() || e.key !== "Escape") return
    e.preventDefault()
    e.stopImmediatePropagation()
    nav.cancel()
  }
  createEffect(() => {
    if (props.blocked) {
      core.setOpen(false)
      return
    }
    window.addEventListener("openModelPicker", onTrigger)
    window.addEventListener("keydown", onEscape, true)
    onCleanup(() => {
      window.removeEventListener("openModelPicker", onTrigger)
      window.removeEventListener("keydown", onEscape, true)
    })
  })
  onCleanup(() => {
    clearTimeout(flags.previewTimer)
    if (flags.scrollFrame !== undefined) cancelAnimationFrame(flags.scrollFrame)
  })
}
