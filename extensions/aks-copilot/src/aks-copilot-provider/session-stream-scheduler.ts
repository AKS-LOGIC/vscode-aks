/**
 * Session-aware streaming scheduler.
 *
 * Sits between SSE events and the webview `postMessage` path. Coalesces
 * repeated `partUpdated` events for the same `(sessionID, messageID, partID)`
 * tuple, prioritizes the focused session, and throttles background sessions
 * so multi-agent streaming doesn't saturate the renderer main thread.
 */

import type { PartBatch, PartUpdate } from "../shared/stream-messages"
import { mergePartUpdate, partUpdateKey } from "./session-stream-scheduler/part-updates"
export type { PartBatch, PartUpdate } from "../shared/stream-messages"

export type StreamSchedulerStats = {
  received: number
  emitted: number
  batches: number
  active: number
  visible: number
  background: number
}

export type StreamSchedulerOptions = {
  /** Flush cadence for the focused/active session. Defaults to 16ms. */
  activeMs?: number
  /** Base background cadence. Defaults to 150ms. */
  backgroundBaseMs?: number
  /** Additional ms per background session above the first 2. Defaults to 20ms. */
  backgroundStepMs?: number
  /** Hard cap for the background cadence. Defaults to 400ms. */
  backgroundMaxMs?: number
  /** Flush cadence for visible inline child sessions. Defaults to 50ms. */
  visibleMs?: number
}

const DEFAULT_ACTIVE_MS = 16
const DEFAULT_VISIBLE_MS = 50
const DEFAULT_BG_BASE_MS = 150
const DEFAULT_BG_STEP_MS = 20
const DEFAULT_BG_MAX_MS = 400

export class SessionStreamScheduler {
  private active: string | undefined
  private atimer: ReturnType<typeof setTimeout> | null = null
  private vtimer: ReturnType<typeof setTimeout> | null = null
  private btimer: ReturnType<typeof setTimeout> | null = null
  private bgFirstQueuedAt = 0
  private visibleFirstQueuedAt = 0
  private readonly queues = new Map<string, Map<string, PartUpdate>>()
  private readonly visible = new Set<string>()
  private readonly activeMs: number
  private readonly visibleMs: number
  private readonly bgBase: number
  private readonly bgStep: number
  private readonly bgMax: number
  private readonly counters: StreamSchedulerStats = {
    received: 0,
    emitted: 0,
    batches: 0,
    active: 0,
    visible: 0,
    background: 0,
  }

  constructor(
    private readonly send: (msg: PartUpdate | PartBatch) => void,
    opts?: StreamSchedulerOptions,
  ) {
    this.activeMs = opts?.activeMs ?? DEFAULT_ACTIVE_MS
    this.visibleMs = opts?.visibleMs ?? DEFAULT_VISIBLE_MS
    this.bgBase = opts?.backgroundBaseMs ?? DEFAULT_BG_BASE_MS
    this.bgStep = opts?.backgroundStepMs ?? DEFAULT_BG_STEP_MS
    this.bgMax = opts?.backgroundMaxMs ?? DEFAULT_BG_MAX_MS
  }

  focus(sessionID?: string): void {
    if (this.active === sessionID) return
    const prev = this.active
    if (this.atimer) {
      clearTimeout(this.atimer)
      this.atimer = null
    }
    this.active = sessionID
    if (prev && this.queues.get(prev)?.size) this.schedule(prev)
    if (sessionID) this.flush(sessionID)
  }

  /** Currently focused (active-lane) session ID, if any. */
  get focused(): string | undefined {
    return this.active
  }

  setVisible(sessionID: string, visible: boolean): void {
    const changed = visible ? !this.visible.has(sessionID) : this.visible.has(sessionID)
    if (!changed) return
    if (visible) this.visible.add(sessionID)
    else this.visible.delete(sessionID)
    if (this.queues.get(sessionID)?.size) this.schedule(sessionID)
    if (this.vtimer && !this.hasVisible()) {
      clearTimeout(this.vtimer)
      this.vtimer = null
    }
    if (this.btimer && !this.hasBackground()) {
      clearTimeout(this.btimer)
      this.btimer = null
    }
  }

  push(msg: PartUpdate): void {
    this.counters.received++
    const key = partUpdateKey(msg)
    if (!key) {
      // Non-keyable updates can't be merged. Flush pending first to preserve order.
      this.flush(msg.sessionID)
      this.emitOne(msg)
      return
    }

    const queue = this.ensureQueue(msg.sessionID)
    const prev = queue.get(key)
    // A full-part replacement after buffered deltas would lose information; flush first.
    if (prev?.delta && !msg.delta) {
      this.flush(msg.sessionID)
      this.ensureQueue(msg.sessionID).set(key, msg)
    } else {
      queue.set(key, mergePartUpdate(prev, msg))
    }
    this.schedule(msg.sessionID)
  }

  flush(sessionID?: string): void {
    if (!sessionID) {
      this.clearTimers()
      this.emit(this.takeAll())
      return
    }

    if (this.active === sessionID && this.atimer) {
      clearTimeout(this.atimer)
      this.atimer = null
    }

    this.emit(this.take(sessionID))

    if (this.vtimer && !this.hasVisible()) {
      clearTimeout(this.vtimer)
      this.vtimer = null
    }

    if (this.btimer && !this.hasBackground()) {
      clearTimeout(this.btimer)
      this.btimer = null
    }
  }

  /**
   * Discard any queued updates for a session without emitting them.
   *
   * Called when an authoritative snapshot supersedes buffered deltas
   * (messagesLoaded fetch) or when a session is deleted. Does NOT alter focus
   * state — callers that also want to clear focus should call `focus(undefined)`
   * themselves. A pending active-lane timer is left to fire harmlessly
   * (`take()` returns `[]` for the emptied queue).
   */
  drop(sessionID: string): void {
    this.queues.delete(sessionID)
    if (this.vtimer && !this.hasVisible()) {
      clearTimeout(this.vtimer)
      this.vtimer = null
    }
    if (this.btimer && !this.hasBackground()) {
      clearTimeout(this.btimer)
      this.btimer = null
    }
  }

  dispose(): void {
    this.clearTimers()
    this.queues.clear()
    this.visible.clear()
  }

  stats(): Readonly<StreamSchedulerStats> {
    return this.counters
  }

  private ensureQueue(sid: string): Map<string, PartUpdate> {
    const existing = this.queues.get(sid)
    if (existing) return existing
    const queue = new Map<string, PartUpdate>()
    this.queues.set(sid, queue)
    return queue
  }

  private schedule(sessionID: string): void {
    if (!this.queues.get(sessionID)?.size) return
    if (this.active === sessionID) {
      if (this.atimer) return
      this.atimer = setTimeout(() => this.flushActive(), this.activeMs)
      return
    }
    if (this.visible.has(sessionID)) {
      this.scheduleVisible()
      return
    }
    this.scheduleBackground()
  }

  private scheduleVisible(): void {
    if (!this.hasVisible()) return
    const now = Date.now()
    if (!this.vtimer) this.visibleFirstQueuedAt = now
    const elapsed = now - this.visibleFirstQueuedAt
    const remaining = Math.max(0, this.visibleMs - elapsed)
    if (this.vtimer) clearTimeout(this.vtimer)
    this.vtimer = setTimeout(() => this.flushVisible(), remaining)
  }

  private scheduleBackground(): void {
    const count = this.backgroundCount()
    if (count === 0) return
    const now = Date.now()
    if (!this.btimer) this.bgFirstQueuedAt = now
    const elapsed = now - this.bgFirstQueuedAt
    const extra = Math.max(0, count - 2) * this.bgStep
    const target = Math.min(this.bgMax, this.bgBase + extra)
    // Never defer past backgroundMaxMs from when the first update landed.
    // Each push can extend the timer up to that hard cap as the session count grows.
    const remaining = Math.max(0, Math.min(target - elapsed, this.bgMax - elapsed))
    if (this.btimer) clearTimeout(this.btimer)
    this.btimer = setTimeout(() => this.flushBackground(), remaining)
  }

  private flushActive(): void {
    this.atimer = null
    if (this.active) this.emit(this.take(this.active))
  }

  private flushBackground(): void {
    this.btimer = null
    this.bgFirstQueuedAt = 0
    this.emit(this.takeBackground())
  }

  private flushVisible(): void {
    this.vtimer = null
    this.visibleFirstQueuedAt = 0
    this.emit(this.takeVisible())
  }

  private take(sessionID: string): PartUpdate[] {
    const queue = this.queues.get(sessionID)
    if (!queue) return []
    this.queues.delete(sessionID)
    return [...queue.values()]
  }

  private takeAll(): PartUpdate[] {
    const updates = [...this.queues.values()].flatMap((queue) => [...queue.values()])
    this.queues.clear()
    return updates
  }

  private takeBackground(): PartUpdate[] {
    const updates: PartUpdate[] = []
    for (const [sid, queue] of this.queues) {
      if (sid === this.active) continue
      if (this.visible.has(sid)) continue
      updates.push(...queue.values())
      this.queues.delete(sid)
    }
    return updates
  }

  private takeVisible(): PartUpdate[] {
    const updates: PartUpdate[] = []
    for (const [sid, queue] of this.queues) {
      if (sid === this.active || !this.visible.has(sid)) continue
      updates.push(...queue.values())
      this.queues.delete(sid)
    }
    return updates
  }

  private visibleCount(): number {
    let n = 0
    for (const [sid, queue] of this.queues) {
      if (sid !== this.active && this.visible.has(sid) && queue.size > 0) n++
    }
    return n
  }

  private backgroundCount(): number {
    let n = 0
    for (const [sid, queue] of this.queues) {
      if (sid !== this.active && !this.visible.has(sid) && queue.size > 0) n++
    }
    return n
  }

  private hasVisible(): boolean {
    return this.visibleCount() > 0
  }

  private hasBackground(): boolean {
    return this.backgroundCount() > 0
  }

  private emit(updates: PartUpdate[]): void {
    if (updates.length === 0) return
    if (updates.length === 1) {
      this.emitOne(updates[0]!)
      return
    }
    this.counters.emitted += updates.length
    this.counters.batches++
    this.countLane(updates[0]!.sessionID)
    this.send({ type: "partsUpdated", updates })
  }

  private emitOne(msg: PartUpdate): void {
    this.counters.emitted++
    this.counters.batches++
    this.countLane(msg.sessionID)
    this.send(msg)
  }

  private countLane(sessionID: string): void {
    if (sessionID === this.active) this.counters.active++
    else if (this.visible.has(sessionID)) this.counters.visible++
    else this.counters.background++
  }

  private clearTimers(): void {
    if (this.atimer) clearTimeout(this.atimer)
    this.atimer = null
    if (this.vtimer) clearTimeout(this.vtimer)
    this.vtimer = null
    if (this.btimer) clearTimeout(this.btimer)
    this.btimer = null
  }
}
