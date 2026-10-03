import { createServer, type IncomingMessage, type ServerResponse } from "node:http"
import { URL } from "node:url"
import { stripVTControlCharacters } from "node:util"
import type { BrowserContext, LaunchOptions, Page } from "patchright-core"

export type BrowserStatus = "starting" | "ready" | "loading" | "error" | "closed"

export interface BrowserRoute {
  projectId?: string
  sessionId: string
  directory: string
}

export interface BrowserState {
  browserId: string
  projectId?: string
  sessionId: string
  navigation: number
  status: BrowserStatus
  inspecting?: boolean
  url?: string
  title?: string
  screenshot?: string
  mime?: "image/jpeg"
  errors: number
  logs?: string[]
  error?: string
  frameError?: string
}

export interface BrowserElement {
  tag: string
  id?: string
  classes?: string
  text?: string
  selector?: string
  rect?: { x: number; y: number; width: number; height: number }
  hierarchy?: string[]
  html?: string
  styles?: { color?: string; backgroundColor?: string }
  source?: { file: string; line?: number; column?: number }
}

export interface BrowserInspection {
  url?: string
  title?: string
  element?: BrowserElement
  logs: string[]
}

export interface BrowserDevtoolsInfo {
  browserId: string
  url: string
}

export interface BrowserBrokerOptions {
  log: (...args: unknown[]) => void
  enabled?: () => boolean
  trusted?: () => boolean
  launch?: (options: LaunchOptions) => Promise<BrowserContextFactory>
  useSystemChrome?: () => boolean
}

export interface BrowserContextFactory {
  debugging?: number
  newContext(options: { serviceWorkers: "block"; viewport: { width: number; height: number } }): Promise<BrowserContext>
  close(): Promise<void>
}

export interface Entry {
  route: BrowserRoute
  browserId: string
  context: BrowserContext
  page: Page
  origin: string
  state: BrowserState
  response?: number
}

export type RequestBody = {
  sessionID?: unknown
  projectID?: unknown
  directory?: unknown
  url?: unknown
}

export const MAX_BODY = 32 * 1024
export const MAX_SCREENSHOT = 2 * 1024 * 1024

export class BrowserNavigationError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message)
    this.name = "BrowserNavigationError"
  }
}

export function diagnostic(error: unknown, url?: string): string {
  const text = stripVTControlCharacters(error instanceof Error ? error.message : String(error))
  if (/ERR_CONNECTION_REFUSED|ECONNREFUSED/i.test(text)) {
    return `Cannot connect to ${url ?? "the local application"}. Make sure the local server is running.`
  }
  if (/ERR_CONNECTION_TIMED_OUT|ETIMEDOUT|Timeout \d+ms exceeded/i.test(text)) {
    return "The local application did not respond in time. Check the server and try again."
  }
  if (/Target page, context or browser has been closed|Browser has been closed/i.test(text)) {
    return "The browser session was closed. Reopen the browser and try again."
  }
  return text
    .split(/\n\s*Call log:/i)[0]
    .replace(/^page\.(?:goto|reload):\s*/i, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 500)
}

export function reserve(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = createServer()
    server.once("error", reject)
    server.listen(0, "127.0.0.1", () => {
      const address = server.address()
      if (!address || typeof address === "string") {
        server.close(() => reject(new Error("Browser developer tools did not receive a local port")))
        return
      }
      server.close((error) => {
        if (error) return reject(error)
        resolve(address.port)
      })
    })
  })
}

export function framing(headers: Record<string, string> | undefined): string | undefined {
  if (!headers) return undefined
  const options = headers["x-frame-options"]?.trim().toLowerCase()
  if (options && (options === "deny" || options === "sameorigin" || options.startsWith("allow-from"))) {
    return `This application blocks embedded browser previews with X-Frame-Options: ${options.toUpperCase()}.`
  }
  const policy = headers["content-security-policy"]
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.toLowerCase().startsWith("frame-ancestors"))
  if (policy && /(?:^|\s)'(?:none|self)'(?:\s|$)/i.test(policy)) {
    return `This application blocks embedded browser previews with Content-Security-Policy: ${policy}.`
  }
  return undefined
}

export function loopback(url: URL): boolean {
  return url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname)
}

export function json(res: ServerResponse, status: number, value: unknown): void {
  const body = JSON.stringify(value)
  res.writeHead(status, { "content-type": "application/json", "content-length": Buffer.byteLength(body) })
  res.end(body)
}

export function read(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    let size = 0
    req.on("data", (chunk: Buffer) => {
      size += chunk.length
      if (size > MAX_BODY) {
        reject(new Error("Request body is too large"))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")))
    req.on("error", reject)
  })
}
