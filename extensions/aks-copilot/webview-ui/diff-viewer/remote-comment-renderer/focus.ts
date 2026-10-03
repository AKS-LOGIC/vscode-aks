import { onCleanup } from "solid-js"

function findTarget(container: HTMLElement, id: string, place: "inline" | "outside"): HTMLElement | undefined {
  const selector =
    place === "inline"
      ? ".am-remote-comment-annotations [data-thread-id]"
      : ".am-remote-comments-outside [data-thread-id]"
  for (const node of container.querySelectorAll<HTMLElement>(selector)) {
    if (node.dataset.threadId === id) return node
  }
  return undefined
}

export function createRemoteFocus(
  root: () => HTMLElement | undefined,
  pending?: (file?: string) => void,
  scroll?: { root: () => HTMLElement | undefined; to: (offset: number) => void },
) {
  let observer: MutationObserver | undefined
  let resize: ResizeObserver | undefined
  let frame: number | undefined
  let token = 0

  const stop = () => {
    token += 1
    observer?.disconnect()
    observer = undefined
    resize?.disconnect()
    resize = undefined
    if (frame !== undefined) cancelAnimationFrame(frame)
    frame = undefined
    pending?.()
  }

  const move = (card: HTMLElement, inline: boolean) => {
    const view = inline ? scroll?.root() : undefined
    if (!view) return card.scrollIntoView({ block: "center", behavior: "smooth" })
    const rect = card.getBoundingClientRect()
    scroll?.to(view.scrollTop + rect.top - view.getBoundingClientRect().top - view.clientHeight / 2 + rect.height / 2)
  }

  const request = (
    id: string,
    file: string,
    prepare: () => void,
    location: () => "inline" | "outside" | "pending",
    reveal?: () => boolean,
  ) => {
    stop()
    const current = token
    let seen: HTMLElement | undefined
    pending?.(file)
    prepare()

    const settle = () => {
      if (current !== token) return true
      const container = root()
      if (!container) return false
      observer!.observe(container, { childList: true, subtree: true })
      const place = location()
      if (place === "pending") return false
      const ready = place !== "inline" || !reveal || reveal()
      const target = ready ? findTarget(container, id, place) : undefined
      if (!target) {
        if (!ready) prepare()
        return false
      }
      if (place === "inline") {
        resize?.observe(target)
        if (target !== seen) {
          seen = target
          update()
          return false
        }
        const shadow = target.closest("diffs-container")?.shadowRoot
        if (shadow) observer?.observe(shadow, { childList: true, subtree: true })
        const slot = target.closest<HTMLElement>("[data-annotation-slot]")
        const rect = target.getBoundingClientRect()
        if ((slot && !slot.assignedSlot) || Math.min(rect.width, rect.height) <= 0) return false
      }
      const card = target.closest<HTMLElement>('[data-component="pr-comment"], .am-pr-comment') ?? target
      move(card, place === "inline")
      const focus = card.querySelector<HTMLElement>('[data-slot="button"], button')
      focus?.focus({ preventScroll: true })
      stop()
      return true
    }

    const update = () => {
      if (frame !== undefined) return
      frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(() => {
          frame = undefined
          settle()
        })
      })
    }
    observer = new MutationObserver(update)
    if (typeof ResizeObserver !== "undefined") resize = new ResizeObserver(update)
    update()
  }

  onCleanup(stop)
  return { request, stop }
}
