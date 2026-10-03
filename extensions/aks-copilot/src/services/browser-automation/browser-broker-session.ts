import { randomUUID } from "node:crypto"
import { URL } from "node:url"
import { chromium } from "patchright-core"
import { options } from "./browser-runtime"
import { type BrowserBrokerCtor } from "./browser-broker-base"
import {
  BrowserNavigationError,
  framing,
  reserve,
  type BrowserContextFactory,
  type BrowserRoute,
  type BrowserState,
  type Entry,
} from "./browser-broker-shared"

/**
 * Session engine: browser/context lifecycle, request routing, and navigation.
 */
export function withBrowserSession<TBase extends BrowserBrokerCtor>(Base: TBase) {
  return class extends Base {
    protected async create(scope: BrowserRoute, target: string): Promise<BrowserState> {
      this.available()
      const url = this.validate(target)
      const existing = this.entries.get(this.key(scope.sessionId, scope.projectId))
      if (existing) {
        if (existing.route.directory !== scope.directory) throw new Error("Browser session directory cannot change")
        if (scope.projectId && existing.route.projectId && existing.route.projectId !== scope.projectId) {
          throw new Error("Browser session project cannot change")
        }
        existing.route.projectId = scope.projectId ?? existing.route.projectId
        existing.state.projectId = existing.route.projectId
        const reload = existing.state.status === "ready" && existing.page.url() === url.href
        await this.goto(existing, url, reload)
        return this.copy(existing.state)
      }

      const browser = await this.ensureBrowser()
      this.available()
      const context = await browser.newContext({
        serviceWorkers: "block",
        viewport: { width: 1280, height: 720 },
      })
      const page = await context.newPage().catch(async (error: unknown) => {
        await context.close().catch((failure: unknown) => this.opts.log("Browser context close failed", failure))
        throw error
      })
      if (this.closed) {
        await context.close().catch((error: unknown) => this.opts.log("Browser context close failed", error))
        throw new Error("Browser broker is closed")
      }
      const entry: Entry = {
        route: { ...scope },
        browserId: randomUUID(),
        context,
        page,
        origin: url.origin,
        state: {
          browserId: "",
          projectId: scope.projectId,
          sessionId: scope.sessionId,
          navigation: 0,
          status: "starting",
          errors: 0,
          logs: [],
        },
      }
      entry.state.browserId = entry.browserId
      const key = this.key(scope.sessionId, scope.projectId)
      this.entries.set(key, entry)
      this.attach(entry)
      await this.route(entry).catch(async (error: unknown) => {
        this.entries.delete(key)
        await context.close().catch((failure: unknown) => this.opts.log("Browser context close failed", failure))
        throw error
      })
      this.emit(entry.state)
      await this.goto(entry, url)
      return this.copy(entry.state)
    }

    protected async ensureBrowser(): Promise<BrowserContextFactory> {
      if (this.closed) throw new Error("Browser broker is closed")
      if (this.browser) return this.browser
      if (this.browserStarting) return this.browserStarting
      this.browserStarting = (async () => {
        const port = this.opts.launch ? undefined : await reserve()
        const config = options(this.opts.useSystemChrome?.() !== false, port)
        const browser = await (this.opts.launch?.(config) ?? chromium.launch(config))
        this.debugging = ("debugging" in browser ? browser.debugging : undefined) ?? port
        this.browser = browser
        return browser
      })()
      try {
        return await this.browserStarting
      } catch (error) {
        const detail = error instanceof Error ? error.message : String(error)
        const action =
          this.opts.useSystemChrome?.() === false
            ? "Install a compatible Patchright Chromium browser or enable Use System Chrome in aks_copilot Settings > Experimental for the Integrated Browser."
            : "Install Google Chrome or disable Use System Chrome in aks_copilot Settings > Experimental for the Integrated Browser to use an installed Patchright Chromium browser."
        throw new Error(`${action} ${detail}`.slice(0, 1000), { cause: error })
      } finally {
        this.browserStarting = undefined
      }
    }

    protected attach(entry: Entry): void {
      entry.page.on("response", (response) => {
        if (response.request().isNavigationRequest() && response.frame() === entry.page.mainFrame()) {
          entry.response = response.status()
        }
      })
      entry.page.on("console", (message) => {
        const type = message.type()
        if (type === "error") entry.state.errors++
        this.record(entry, `[${type}] ${message.text()}`)
        this.emit(entry.state)
      })
      entry.page.on("pageerror", (error) => {
        entry.state.errors++
        this.record(entry, error.message)
        this.emit(entry.state)
      })
      entry.page.on("popup", (page) => {
        entry.state.errors++
        this.record(entry, "Blocked browser popup")
        this.emit(entry.state)
        void page.close().catch((error: unknown) => this.opts.log("Browser popup close failed", error))
      })
      entry.page.on("framenavigated", (frame) => {
        if (frame !== entry.page.mainFrame()) return
        void this.update(entry).catch((error: unknown) => this.fail(entry, error))
      })
    }

    protected async route(entry: Entry): Promise<void> {
      await entry.context.route("**/*", async (route, request) => {
        const target = request.url()
        if (this.allowed(entry, target, Boolean(request.isNavigationRequest?.()))) {
          await route.continue()
          return
        }
        const origin = URL.canParse(target) ? new URL(target).origin : "invalid"
        this.opts.log("Blocked browser request", { sessionId: entry.route.sessionId, origin })
        entry.state.errors++
        this.record(entry, `Blocked browser request: ${origin}`)
        this.emit(entry.state)
        await route.abort("blockedbyclient")
      })
      await entry.context.routeWebSocket("**/*", async (socket) => {
        const target = socket.url()
        if (this.allowed(entry, target)) {
          socket.connectToServer()
          return
        }
        const origin = URL.canParse(target) ? new URL(target).origin : "invalid"
        this.opts.log("Blocked browser WebSocket", { sessionId: entry.route.sessionId, origin })
        entry.state.errors++
        this.record(entry, `Blocked browser request: ${origin}`)
        this.emit(entry.state)
        await socket.close({ code: 1008, reason: "Blocked browser origin" })
      })
    }

    protected async goto(entry: Entry, url: URL, reload = false): Promise<void> {
      entry.origin = url.origin
      entry.response = undefined
      entry.state.navigation++
      entry.state.status = "loading"
      entry.state.url = url.href
      entry.state.title = undefined
      entry.state.error = undefined
      entry.state.frameError = undefined
      entry.state.errors = 0
      entry.state.logs = []
      this.emit(entry.state)
      try {
        const response = reload
          ? await entry.page.reload({ waitUntil: "domcontentloaded", timeout: 30_000 })
          : await entry.page.goto(url.href, { waitUntil: "domcontentloaded", timeout: 30_000 })
        entry.response = response?.status() ?? entry.response
        entry.state.frameError = framing(response?.headers?.())
        if (entry.response !== undefined && entry.response >= 400) {
          await this.update(entry)
          await this.capture(entry)
          throw new BrowserNavigationError(`Local application returned HTTP ${entry.response}`, entry.response)
        }
        await this.update(entry)
        await this.capture(entry)
        entry.state.status = "ready"
        this.emit(entry.state)
      } catch (error) {
        entry.state.url = url.href
        this.fail(entry, error)
        throw error
      }
    }
  }
}
