import { createEffect } from "solid-js"
import type { Terminal } from "@xterm/xterm"

interface Fitter {
  fit(): void
}

export interface RepaintDeps {
  host: HTMLElement
  term: Terminal
  fit: Fitter
  /** Whether this terminal is currently the focused tab. */
  active: () => boolean
  /** Serial of the latest explicit focus request for this terminal. */
  focusSerial: () => number | undefined
  /** Side terminals only repaint on activation; focus is restored explicitly. */
  focusOnActivate: () => boolean | undefined
  /** Forward a new cols/rows pair to the backend PTY. */
  syncSize: (force?: boolean) => void
  /** Whether the backend PTY has been told this terminal's size yet. */
  isSynced: () => boolean
  log: (...args: unknown[]) => void
}

/**
 * Coalesced repaint recovery for xterm's inactive slots.
 *
 * Inactive xterm slots slide off-screen with their layout box intact, so
 * their canvases are not composed while hidden but FitAddon keeps
 * measuring. xterm's render observer pauses hidden terminals and replays a
 * full refresh when they slide back in, but browsers still defer some
 * canvas/render work: forcing a `fit + refresh(0, rows-1)` once per
 * activation reclaims paint priority immediately. Focus is opt-in per
 * repaint so resizes or font changes never yank the cursor out of the chat
 * input, only explicit activation / focus requests may.
 */
export function createRepaint(deps: RepaintDeps) {
  let pendingFrame: number | null = null
  let repaintTimer: ReturnType<typeof setTimeout> | undefined
  let shouldFocus = false

  const isRenderable = () => {
    if (!deps.host.isConnected) return false
    const rect = deps.host.getBoundingClientRect()
    return rect.width > 1 && rect.height > 1
  }

  const runRepaint = () => {
    pendingFrame = null
    clearTimeout(repaintTimer)
    repaintTimer = undefined
    if (!deps.active()) return
    if (!isRenderable()) return
    try {
      deps.fit.fit()
      deps.syncSize(!deps.isSynced())
    } catch (err) {
      // Layout not settled yet; ResizeObserver retries on next change.
      deps.log("repaint fit() threw", err)
    }
    deps.term.refresh(0, Math.max(0, deps.term.rows - 1))
    if (shouldFocus && document.hasFocus()) deps.term.focus()
    shouldFocus = false
  }

  const scheduleRepaint = (focus = false) => {
    shouldFocus ||= focus
    if (pendingFrame !== null) return
    pendingFrame = requestAnimationFrame(runRepaint)
    repaintTimer = setTimeout(() => {
      if (pendingFrame === null) return
      cancelAnimationFrame(pendingFrame)
      runRepaint()
    }, 250)
  }

  // Activation and explicit focus requests focus the terminal; deactivation
  // blurs it so keystrokes never land in a hidden xterm. `wasActive` starts
  // false so a terminal mounted already-active still gets its initial repaint.
  let wasActive = false
  let lastFocusSerial = -1
  createEffect(() => {
    const now = deps.active()
    const serial = deps.focusSerial() ?? 0
    if (now && (!wasActive || serial !== lastFocusSerial)) {
      const focus = (serial > 0 && serial !== lastFocusSerial) || deps.focusOnActivate() !== false
      // xterm creates its textarea synchronously in term.open(). Focus it
      // now so a freshly revealed terminal accepts input in this event turn.
      if (focus && document.hasFocus()) deps.term.focus()
      scheduleRepaint(focus)
    }
    if (!now && wasActive) deps.term.blur()
    wasActive = now
    lastFocusSerial = serial
  })

  // Recover when the user returns from an external window or the OS-level
  // window manager — the browser often suspends canvas paint while the window
  // is in the background, and the Solid `active` prop alone doesn't see that.
  // Gated on `active` and on the terminal already owning focus so returning to
  // the window never steals the cursor back from the chat input.
  const ownsFocus = () => deps.host.contains(document.activeElement)
  const onVisibilityChange = () => {
    if (document.hidden) return
    if (!deps.active()) return
    scheduleRepaint(ownsFocus())
  }
  const onWindowFocus = () => {
    if (!deps.active()) return
    scheduleRepaint(ownsFocus())
  }
  document.addEventListener("visibilitychange", onVisibilityChange)
  window.addEventListener("focus", onWindowFocus)

  const dispose = () => {
    if (pendingFrame !== null) cancelAnimationFrame(pendingFrame)
    clearTimeout(repaintTimer)
    document.removeEventListener("visibilitychange", onVisibilityChange)
    window.removeEventListener("focus", onWindowFocus)
  }

  return { scheduleRepaint, dispose }
}
