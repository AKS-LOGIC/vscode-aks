/**
 * Dependency-free Chrome DevTools Protocol client.
 *
 * `chromium.connectOverCDP` from Playwright initializes EVERY existing page
 * target during its handshake, so one unresponsive tab in a busy Vivaldi window
 * blocks the connection forever. Raw CDP over the browser-level WebSocket has
 * no such handshake: we create a single scratch target, attach to it, and talk
 * to that session only.
 *
 * The Node global `WebSocket` is used directly; the socket constructor and the
 * `/json/version` lookup are injectable so tests need no real browser.
 */

export const CDP_TIMEOUT_MS = 30_000
export const CDP_CONNECT_TIMEOUT_MS = 10_000

export interface CdpSocket {
  send(data: string): void
  close(): void
  onopen: (() => void) | null
  onmessage: ((event: { data: unknown }) => void) | null
  onerror: (() => void) | null
}

export interface CdpVersion {
  webSocketDebuggerUrl?: string
}

export interface CdpOptions {
  /** WebSocket factory; defaults to the Node global. */
  socket?: (url: string) => CdpSocket
  /** `/json/version` lookup; defaults to a real fetch. */
  fetchVersion?: (port: number, timeoutMs: number) => Promise<CdpVersion>
  timeoutMs?: number
}

export interface CdpTab {
  url(): Promise<string>
  navigate(url: string): Promise<void>
  evaluate<T>(fn: (arg: never) => T, arg?: unknown): Promise<T>
  close(): Promise<void>
}

export interface CdpConnection {
  send(method: string, params?: Record<string, unknown>, sessionId?: string, timeoutMs?: number): Promise<unknown>
  openTab(url?: string): Promise<CdpTab>
  close(): void
}

interface Pending {
  method: string
  resolve: (value: unknown) => void
  reject: (error: Error) => void
  timer: ReturnType<typeof setTimeout>
}

interface CdpMessage {
  id?: unknown
  result?: unknown
  error?: { message?: string }
}

type Send = (method: string, params?: Record<string, unknown>, sessionId?: string, timeoutMs?: number) => Promise<unknown>

function defaultSocket(url: string): CdpSocket {
  const Socket = globalThis.WebSocket
  if (typeof Socket === "undefined") {
    throw new Error("global WebSocket is unavailable; browser search needs a Node runtime with WebSocket support")
  }
  return new Socket(url) as unknown as CdpSocket
}

async function defaultVersion(port: number, timeoutMs: number): Promise<CdpVersion> {
  const response = await fetch(`http://127.0.0.1:${port}/json/version`, {
    signal: AbortSignal.timeout(timeoutMs),
  })
  if (!response.ok) throw new Error(`browser debugging endpoint on port ${port} returned ${response.status}`)
  return (await response.json()) as CdpVersion
}

function parseMessage(data: unknown): CdpMessage | null {
  if (typeof data !== "string") return null
  try {
    return JSON.parse(data) as CdpMessage
  } catch {
    return null
  }
}

function tab(send: Send, targetId: string, sessionId: string): CdpTab {
  return {
    async url() {
      const info = (await send("Target.getTargetInfo", { targetId })) as { targetInfo?: { url?: string } }
      return info.targetInfo?.url ?? ""
    },
    async navigate(url) {
      await send("Page.navigate", { url }, sessionId)
    },
    async evaluate<T>(fn: (arg: never) => T, arg?: unknown): Promise<T> {
      const expression = `(${fn.toString()})(${JSON.stringify(arg)})`
      const evaluated = (await send("Runtime.evaluate", { expression, returnByValue: true }, sessionId)) as {
        result?: { value?: unknown }
        exceptionDetails?: { text?: string; exception?: { description?: string } }
      }
      if (evaluated.exceptionDetails) {
        const detail =
          evaluated.exceptionDetails.exception?.description ?? evaluated.exceptionDetails.text ?? "evaluation failed"
        throw new Error(`Runtime.evaluate: ${detail}`)
      }
      return evaluated.result?.value as T
    },
    async close() {
      await send("Target.closeTarget", { targetId })
    },
  }
}

export async function connect(port: number, options: CdpOptions = {}): Promise<CdpConnection> {
  const timeoutMs = options.timeoutMs ?? CDP_TIMEOUT_MS
  const connectTimeoutMs = Math.min(timeoutMs, CDP_CONNECT_TIMEOUT_MS)
  const make = options.socket ?? defaultSocket
  const fetchVersion = options.fetchVersion ?? defaultVersion
  const version = await fetchVersion(port, connectTimeoutMs)
  const endpoint = version.webSocketDebuggerUrl
  if (!endpoint) throw new Error(`browser on port ${port} did not advertise a webSocketDebuggerUrl`)

  const ws = make(endpoint)
  const pending = new Map<number, Pending>()
  let nextId = 0

  const rejectAll = (error: Error): void => {
    for (const [id, entry] of pending) {
      clearTimeout(entry.timer)
      pending.delete(id)
      entry.reject(error)
    }
  }

  ws.onmessage = (event) => {
    const message = parseMessage(event.data)
    if (!message || typeof message.id !== "number") return
    const entry = pending.get(message.id)
    if (!entry) return
    clearTimeout(entry.timer)
    pending.delete(message.id)
    if (message.error) entry.reject(new Error(`${entry.method}: ${message.error.message ?? "CDP error"}`))
    else entry.resolve(message.result)
  }

  const handshake = Promise.withResolvers<void>()
  const handshakeTimer = setTimeout(
    () => handshake.reject(new Error(`CDP connect timed out after ${connectTimeoutMs}ms`)),
    connectTimeoutMs,
  )
  let ready = false
  ws.onopen = () => {
    ready = true
    clearTimeout(handshakeTimer)
    handshake.resolve()
  }
  ws.onerror = () => {
    if (ready) {
      rejectAll(new Error("CDP socket error"))
      return
    }
    clearTimeout(handshakeTimer)
    handshake.reject(new Error("CDP socket error"))
  }
  await handshake.promise

  const send: Send = (method, params = {}, sessionId, requestTimeout = timeoutMs) => {
    const id = ++nextId
    const deferred = Promise.withResolvers<unknown>()
    const entry: Pending = {
      method,
      resolve: deferred.resolve,
      reject: deferred.reject,
      timer: setTimeout(() => {
        pending.delete(id)
        deferred.reject(new Error(`${method}: timeout`))
      }, requestTimeout),
    }
    pending.set(id, entry)
    try {
      ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }))
    } catch (error) {
      clearTimeout(entry.timer)
      pending.delete(id)
      deferred.reject(error instanceof Error ? error : new Error(String(error)))
    }
    return deferred.promise
  }

  const openTab = async (initial = "about:blank"): Promise<CdpTab> => {
    const created = (await send("Target.createTarget", { url: initial })) as { targetId?: string }
    if (!created.targetId) throw new Error("Target.createTarget did not return a targetId")
    const attached = (await send("Target.attachToTarget", { targetId: created.targetId, flatten: true })) as {
      sessionId?: string
    }
    if (!attached.sessionId) throw new Error("Target.attachToTarget did not return a sessionId")
    return tab(send, created.targetId, attached.sessionId)
  }

  const close = (): void => {
    rejectAll(new Error("CDP connection closed"))
    ws.close()
  }

  return { send, openTab, close }
}
