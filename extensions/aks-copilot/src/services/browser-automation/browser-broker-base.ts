import { randomBytes } from "node:crypto"
import type { IncomingMessage, Server, ServerResponse } from "node:http"
import type { Socket } from "node:net"
import { URL } from "node:url"
import { BrowserDevtools } from "./browser-devtools"
import {
  MAX_SCREENSHOT,
  diagnostic,
  loopback,
  type BrowserBrokerOptions,
  type BrowserContextFactory,
  type BrowserRoute,
  type BrowserState,
  type Entry,
} from "./browser-broker-shared"

export type BrowserBrokerCtor = new (...args: any[]) => BrowserBrokerBase

/**
 * Cross-mixin surface. Mixins only see the base instance through their generic
 * parameter, so calls into sibling mixins go through this declared shape.
 */
export interface BrowserBrokerInternals {
  create(scope: BrowserRoute, target: string): Promise<BrowserState>
  goto(entry: Entry, url: URL, reload?: boolean): Promise<void>
  handle(req: IncomingMessage, res: ServerResponse): Promise<void>
  open(route: BrowserRoute, target: string): Promise<BrowserState>
  refresh(sessionId: string, projectId?: string): Promise<BrowserState>
  close(sessionId: string, projectId?: string): Promise<void>
}

/**
 * Shared state and cross-cutting helpers for the browser broker. The public
 * surface, session engine, and HTTP transport live in sibling mixin modules.
 */
export class BrowserBrokerBase {
  protected readonly entries = new Map<string, Entry>()
  protected readonly pending = new Map<string, Promise<unknown>>()
  protected readonly listeners = new Set<(state: BrowserState) => void>()
  protected readonly token = randomBytes(32).toString("hex")
  protected owner: ((route: BrowserRoute) => BrowserRoute | undefined) | undefined
  protected server: Server | undefined
  protected readonly sockets = new Set<Socket>()
  protected port: number | undefined
  protected debugging: number | undefined
  protected tools: BrowserDevtools | undefined
  protected browser: BrowserContextFactory | undefined
  protected browserStarting: Promise<BrowserContextFactory> | undefined
  protected starting: Promise<void> | undefined
  protected closed = false

  constructor(protected readonly opts: BrowserBrokerOptions) {}

  protected key(session: string, project?: string): string {
    return `${project ?? ""}\0${session}`
  }

  protected async serial<T>(session: string, operation: () => Promise<T>): Promise<T> {
    const previous = this.pending.get(session)?.catch(() => undefined) ?? Promise.resolve()
    const next = previous.then(operation)
    this.pending.set(session, next)
    try {
      return await next
    } finally {
      if (this.pending.get(session) === next) this.pending.delete(session)
    }
  }

  protected available(): void {
    if (this.closed) throw new Error("Browser broker is closed")
    if (this.opts.trusted && !this.opts.trusted()) throw new Error("Browser preview requires a trusted workspace.")
    if (this.opts.enabled && !this.opts.enabled()) {
      throw new Error("Browser automation is disabled. Enable it in aks_copilot Settings > Experimental.")
    }
  }

  protected record(entry: Entry, message: string): void {
    const text = message.replace(/\s+/g, " ").trim().slice(0, 1000)
    if (!text) return
    entry.state.logs = [...(entry.state.logs ?? []), text].slice(-20)
  }

  protected fail(entry: Entry, error: unknown): void {
    entry.state.status = "error"
    const text = error instanceof Error ? error.message : String(error)
    entry.state.error =
      entry.response && text.includes("ERR_HTTP_RESPONSE_CODE_FAILURE")
        ? `Local application returned HTTP ${entry.response}`
        : diagnostic(error, entry.state.url)
    this.emit(entry.state)
  }

  protected require(sessionId: string, directory?: string, projectId?: string): Entry {
    const entries = [...this.entries.values()].filter((entry) => entry.route.sessionId === sessionId)
    if (entries.length === 0) throw new Error("No browser is open for this Agent Manager session")
    const projects = projectId === undefined ? entries : entries.filter((entry) => entry.route.projectId === projectId)
    if (projects.length === 0) throw new Error("Browser session project does not match")
    const directories =
      directory === undefined ? projects : projects.filter((entry) => entry.route.directory === directory)
    if (directories.length === 0) throw new Error("Browser session directory does not match")
    if (directories.length !== 1) throw new Error("Browser session identity is ambiguous")
    return directories[0]
  }

  validate(target: string): URL {
    let url: URL
    try {
      url = new URL(target)
    } catch {
      throw new Error("Browser URL is invalid")
    }
    if (!loopback(url) || url.username || url.password) {
      throw new Error(
        "Browser URLs must use HTTP localhost or 127.0.0.1 without credentials. Use localhost for IPv6 loopback servers.",
      )
    }
    return url
  }

  protected allowed(entry: Entry, target: string, navigation = false): boolean {
    let url: URL
    try {
      url = new URL(target)
    } catch {
      return false
    }
    if (["about:", "blob:", "data:"].includes(url.protocol)) return !navigation
    if (url.protocol === "ws:" || url.protocol === "wss:")
      return `${url.protocol === "ws:" ? "http:" : "https:"}//${url.host}` === entry.origin
    if (url.protocol !== "http:" && url.protocol !== "https:") return false
    return url.origin === entry.origin
  }

  protected copy(state: BrowserState): BrowserState {
    return { ...state, logs: state.logs ? [...state.logs] : undefined }
  }

  protected emit(state: BrowserState): void {
    if (state.status !== "closed") {
      if (this.closed) return
      const entry = this.entries.get(this.key(state.sessionId, state.projectId))
      if (!entry || entry.browserId !== state.browserId) return
    }
    const next = this.copy(state)
    for (const listener of this.listeners) listener(next)
  }

  protected async update(entry: Entry): Promise<void> {
    entry.state.url = entry.page.url()
    entry.state.title = await entry.page.title().catch(() => undefined)
  }

  protected async point(
    entry: Entry,
    position: { x: number; y: number; width: number; height: number },
  ): Promise<{ x: number; y: number }> {
    if (
      !Number.isFinite(position.x) ||
      !Number.isFinite(position.y) ||
      position.x < 0 ||
      position.x > 1 ||
      position.y < 0 ||
      position.y > 1 ||
      !Number.isFinite(position.width) ||
      !Number.isFinite(position.height) ||
      position.width < 1 ||
      position.height < 1
    ) {
      throw new Error("Browser element coordinates are invalid")
    }
    const width = Math.max(1, Math.min(1920, Math.round(position.width)))
    const height = Math.max(1, Math.min(1440, Math.round(position.height)))
    const viewport = entry.page.viewportSize?.()
    if (viewport?.width !== width || viewport.height !== height) {
      await entry.page.setViewportSize({ width, height })
    }
    return { x: position.x * width, y: position.y * height }
  }

  protected async capture(entry: Entry): Promise<void> {
    const data = await entry.page.screenshot({ type: "jpeg", quality: 70 })
    if (data.byteLength > MAX_SCREENSHOT) throw new Error("Browser screenshot is too large")
    entry.state.screenshot = `data:image/jpeg;base64,${data.toString("base64")}`
    entry.state.mime = "image/jpeg"
    this.emit(entry.state)
  }
}
