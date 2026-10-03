import { createServer } from "node:http"
import { capture as element, locate } from "./browser-element"
import { BrowserDevtools } from "./browser-devtools"
import { type BrowserBrokerCtor, type BrowserBrokerInternals } from "./browser-broker-base"
import {
  type BrowserDevtoolsInfo,
  type BrowserElement,
  type BrowserInspection,
  type BrowserRoute,
  type BrowserState,
} from "./browser-broker-shared"

/**
 * Public broker API: lifecycle, session registry, developer tools, and input.
 */
export function withBrowserControl<TBase extends BrowserBrokerCtor>(Base: TBase) {
  return class extends Base {
    async start(): Promise<void> {
      if (this.closed) throw new Error("Browser broker is closed")
      if (this.port !== undefined) return
      if (this.starting) return this.starting
      this.starting = new Promise<void>((resolve, reject) => {
        this.server = createServer((req, res) => {
          void (this as unknown as BrowserBrokerInternals).handle(req, res)
        })
        this.server.on("connection", (socket) => {
          this.sockets.add(socket)
          socket.once("close", () => this.sockets.delete(socket))
        })
        this.server.once("error", reject)
        this.server.listen(0, "127.0.0.1", () => {
          const server = this.server
          const address = server?.address()
          if (!server || !address || typeof address === "string") {
            reject(new Error("Browser broker did not receive a local port"))
            return
          }
          this.port = address.port
          this.tools = new BrowserDevtools(server, address.port, this.opts.log, (browser, active) => {
            const entry = [...this.entries.values()].find((item) => item.browserId === browser)
            if (!entry || entry.state.inspecting === active) return
            entry.state.inspecting = active
            this.emit(entry.state)
          })
          resolve()
        })
      }).finally(() => {
        this.starting = undefined
      })
      return this.starting
    }

    async env(): Promise<Record<string, string>> {
      await this.start()
      return {
        KILO_BROWSER_BROKER_URL: `http://127.0.0.1:${this.port}`,
        KILO_BROWSER_BROKER_TOKEN: this.token,
      }
    }

    bind(owner: (route: BrowserRoute) => BrowserRoute | undefined): void {
      this.owner = owner
    }

    subscribe(listener: (state: BrowserState) => void): () => void {
      this.listeners.add(listener)
      return () => this.listeners.delete(listener)
    }

    replay(listener: (state: BrowserState) => void): void {
      for (const entry of this.entries.values()) listener(this.copy(entry.state))
    }

    get(sessionId: string, projectId?: string): BrowserState | undefined {
      const entries = [...this.entries.values()].filter(
        (entry) =>
          entry.route.sessionId === sessionId && (projectId === undefined || entry.route.projectId === projectId),
      )
      return entries.length === 1 ? this.copy(entries[0].state) : undefined
    }

    sessions(): string[] {
      return [...new Set([...this.entries.values()].map((entry) => entry.route.sessionId))]
    }

    open(route: BrowserRoute, target: string): Promise<BrowserState> {
      const scope = this.owner ? this.owner(route) : route
      if (!scope)
        return Promise.reject(new Error("Browser session does not belong to the requested project or directory"))
      return this.serial(this.key(scope.sessionId, scope.projectId), () =>
        (this as unknown as BrowserBrokerInternals).create(scope, target),
      )
    }

    devtools(sessionId: string, projectId?: string, theme: "dark" | "light" = "dark"): Promise<BrowserDevtoolsInfo> {
      return this.serial(this.key(sessionId, projectId), async () => {
        this.available()
        const entry = this.require(sessionId, undefined, projectId)
        await this.start()
        const port = this.debugging ?? this.browser?.debugging
        if (!port || !this.tools || typeof entry.context.newCDPSession !== "function") {
          throw new Error("Browser developer tools are unavailable for this browser session")
        }
        const session = await entry.context.newCDPSession(entry.page)
        const info = await session
          .send("Target.getTargetInfo")
          .finally(() =>
            session.detach().catch((error: unknown) => this.opts.log("Browser CDP session close failed", error)),
          )
        return {
          browserId: entry.browserId,
          url: this.tools.open(entry.browserId, info.targetInfo.targetId, port, theme),
        }
      })
    }

    inspect(
      sessionId: string,
      projectId: string | undefined,
      position: { x: number; y: number; width: number; height: number },
      detail = true,
    ): Promise<BrowserInspection> {
      return this.serial(this.key(sessionId, projectId), async () => {
        this.available()
        const entry = this.require(sessionId, undefined, projectId)
        await this.point(entry, position)
        const selected: BrowserElement | undefined = await entry.page.evaluate(element, { ...position, detail })
        if (selected?.source) selected.source = await locate(entry.route.directory, selected.source)
        await this.update(entry)
        return {
          url: entry.state.url,
          title: entry.state.title,
          element: selected,
          logs: [...(entry.state.logs ?? [])],
        }
      })
    }

    input(
      sessionId: string,
      projectId: string | undefined,
      position: { x: number; y: number; width: number; height: number },
      click: boolean,
    ): Promise<void> {
      return this.serial(this.key(sessionId, projectId), async () => {
        this.available()
        const entry = this.require(sessionId, undefined, projectId)
        if (!entry.state.inspecting) return
        const point = await this.point(entry, position)
        await entry.page.mouse.move(point.x, point.y)
        if (!click) return
        await entry.page.mouse.down()
        await entry.page.mouse.up()
      })
    }

    refresh(sessionId: string, projectId?: string): Promise<BrowserState> {
      return this.serial(this.key(sessionId, projectId), async () => {
        this.available()
        const entry = this.require(sessionId, undefined, projectId)
        const url = this.validate(entry.state.url ?? entry.origin)
        await (this as unknown as BrowserBrokerInternals).goto(entry, url, true)
        return this.copy(entry.state)
      })
    }

    close(sessionId: string, projectId?: string): Promise<void> {
      const entries = [...this.entries.values()].filter(
        (entry) =>
          entry.route.sessionId === sessionId && (projectId === undefined || entry.route.projectId === projectId),
      )
      return Promise.all(
        entries.map((entry) =>
          this.serial(this.key(entry.route.sessionId, entry.route.projectId), async () => {
            const key = this.key(entry.route.sessionId, entry.route.projectId)
            if (this.entries.get(key) !== entry) return
            this.entries.delete(key)
            this.tools?.revoke(entry.browserId)
            await entry.context.close().catch((error: unknown) => this.opts.log("Browser context close failed", error))
            entry.state.status = "closed"
            entry.state.screenshot = undefined
            this.emit(entry.state)
          }),
        ),
      ).then(() => undefined)
    }

    async disposeAsync(): Promise<void> {
      if (this.closed) return
      this.closed = true
      await Promise.all(
        [...this.entries.values()].map((entry) => this.close(entry.route.sessionId, entry.route.projectId)),
      )
      await this.browserStarting?.catch((error: unknown) => this.opts.log("Browser startup failed", error))
      await this.browser?.close().catch((error: unknown) => this.opts.log("Browser close failed", error))
      this.browser = undefined
      this.debugging = undefined
      this.tools?.dispose()
      this.tools = undefined
      await new Promise<void>((resolve) => {
        if (!this.server) return resolve()
        this.server.close(() => resolve())
        for (const socket of this.sockets) socket.destroy()
        this.sockets.clear()
        if (!this.server.listening) resolve()
      })
      this.server = undefined
      this.port = undefined
      this.listeners.clear()
    }

    dispose(): void {
      void this.disposeAsync().catch((error: unknown) => this.opts.log("Browser broker dispose failed", error))
    }
  }
}
