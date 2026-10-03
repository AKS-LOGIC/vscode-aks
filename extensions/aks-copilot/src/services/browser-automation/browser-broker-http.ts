import { timingSafeEqual } from "node:crypto"
import type { IncomingMessage, ServerResponse } from "node:http"
import { URL } from "node:url"
import { type BrowserBrokerCtor, type BrowserBrokerInternals } from "./browser-broker-base"
import { diagnostic, json, read, type RequestBody } from "./browser-broker-shared"

/**
 * HTTP transport: bearer auth, status endpoint, and operation dispatch.
 */
export function withBrowserHttp<TBase extends BrowserBrokerCtor>(Base: TBase) {
  return class extends Base {
    protected authorized(req: IncomingMessage): boolean {
      const value = req.headers.authorization
      if (typeof value !== "string") return false
      const actual = Buffer.from(value)
      const expected = Buffer.from(`Bearer ${this.token}`)
      return actual.byteLength === expected.byteLength && timingSafeEqual(actual, expected)
    }

    protected status(req: IncomingMessage, res: ServerResponse, route: URL): boolean {
      if (req.method !== "GET" || route.pathname !== "/browser/status") return false
      json(res, 200, {
        enabled: !this.closed && this.opts.enabled?.() !== false && this.opts.trusted?.() !== false,
      })
      return true
    }

    protected async operation(path: string, body: RequestBody & { sessionID: string; directory: string }) {
      const project = typeof body.projectID === "string" ? body.projectID : undefined
      if (path === "/browser/open") {
        if (typeof body.url !== "string") throw new Error("A local application URL is required")
        return (this as unknown as BrowserBrokerInternals).open(
          { projectId: project, sessionId: body.sessionID, directory: body.directory },
          body.url,
        )
      }
      if (!["/browser/refresh", "/browser/close"].includes(path)) return undefined
      const entry = this.require(body.sessionID, body.directory, project)
      if (path === "/browser/refresh") {
        return (this as unknown as BrowserBrokerInternals).refresh(entry.route.sessionId, entry.route.projectId)
      }
      await (this as unknown as BrowserBrokerInternals).close(entry.route.sessionId, entry.route.projectId)
      return { sessionId: entry.route.sessionId, status: "closed" as const }
    }

    protected async handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
      const route = new URL(req.url ?? "/", "http://127.0.0.1")
      if (this.tools && (await this.tools.handle(req, res, route))) return
      if (!this.authorized(req)) {
        json(res, 401, { error: "Unauthorized" })
        return
      }
      if (this.status(req, res, route)) return
      if (req.method !== "POST") {
        json(res, 405, { error: "Method not allowed" })
        return
      }
      let body: RequestBody
      try {
        const value: unknown = JSON.parse(await read(req))
        if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid JSON object")
        body = value
      } catch (error) {
        json(res, 400, { error: error instanceof Error ? error.message : "Invalid JSON" })
        return
      }
      if (typeof body.sessionID !== "string" || typeof body.directory !== "string") {
        json(res, 400, { error: "sessionID and directory are required" })
        return
      }
      try {
        const result = await this.operation(route.pathname, {
          ...body,
          sessionID: body.sessionID,
          directory: body.directory,
        })
        if (!result) {
          json(res, 404, { error: "Unknown browser operation" })
          return
        }
        json(res, 200, result)
      } catch (error) {
        json(res, 400, { error: diagnostic(error, typeof body.url === "string" ? body.url : undefined) })
      }
    }
  }
}
