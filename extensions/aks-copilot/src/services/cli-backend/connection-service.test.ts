import { describe, expect, test } from "bun:test"
import * as vscode from "vscode"
import { aks_copilot_connection_service } from "./connection-service"
import type { SSEPayload } from "./sdk-sse-adapter"

function state(value: boolean) {
  return {
    get: <T>() => value as T,
    update: async () => undefined,
  }
}

describe("aks_copilot_connection_service sandbox preference", () => {
  test("uses workspace state instead of extension-global state", () => {
    const service = new aks_copilot_connection_service({
      workspaceState: state(false),
      globalState: state(true),
    } as any)

    expect(service.sandboxPreference.resolve(true)).toBe(false)
  })
})

describe("aks_copilot_connection_service visible sessions", () => {
  test("reports a session as visible while any surface displays it", () => {
    const service = new aks_copilot_connection_service({} as any)

    expect(service.isVisible("ses-1")).toBe(false)

    service.registerVisible("sidebar", ["ses-1"])
    service.registerVisible("agent-manager", ["ses-2"])
    expect(service.isVisible("ses-1")).toBe(true)
    expect(service.isVisible("ses-2")).toBe(true)
    expect(service.isVisible("ses-3")).toBe(false)

    // A hidden panel registers an empty set, which is what makes this usable as
    // the notification suppression check.
    service.registerVisible("sidebar", [])
    expect(service.isVisible("ses-1")).toBe(false)
    expect(service.isVisible("ses-2")).toBe(true)

    service.unregisterVisible("agent-manager")
    expect(service.isVisible("ses-2")).toBe(false)
  })
})

describe("aks_copilot_connection_service clients", () => {
  test("returns a connected client without a workspace folder", async () => {
    const service = new aks_copilot_connection_service({} as any)
    const client = {}
    const workspace = vscode.workspace as { workspaceFolders?: readonly vscode.WorkspaceFolder[] }
    const folders = workspace.workspaceFolders

    ;(service as any).client = client
    ;(service as any).state = "connected"
    workspace.workspaceFolders = undefined

    try {
      expect(await service.getClientAsync()).toBe(client)
    } finally {
      workspace.workspaceFolders = folders
    }
  })
})

describe("aks_copilot_connection_service explicit aborts", () => {
  const close = {
    id: "event-close",
    type: "session.turn.close",
    properties: { sessionID: "session", reason: "interrupted" },
  } as SSEPayload

  function setup() {
    const service = new aks_copilot_connection_service({} as any)
    const raw: SSEPayload[] = []
    const first: SSEPayload[] = []
    const second: SSEPayload[] = []
    service.onEvent((event) => raw.push(event))
    service.onEventFiltered(
      () => true,
      (event) => first.push(event),
    )
    service.onEventFiltered(
      () => true,
      (event) => second.push(event),
    )
    return { service, raw, first, second }
  }

  test("suppresses a successful explicit abort for filtered subscribers", async () => {
    const state = setup()

    await state.service.runExplicitAbort("session", "/repo", async () => {
      ;(state.service as any).broadcast(close, "/repo")
    })

    expect(state.first).toEqual([])
    expect(state.second).toEqual([])
    expect(state.raw).toEqual([close])
  })

  test("replays a failed explicit abort for filtered subscribers", async () => {
    const state = setup()

    await expect(
      state.service.runExplicitAbort("session", "/repo", async () => {
        ;(state.service as any).broadcast(close, "/repo")
        throw new Error("abort failed")
      }),
    ).rejects.toThrow("abort failed")

    expect(state.first).toEqual([close])
    expect(state.second).toEqual([close])
    expect(state.raw).toEqual([close])
  })
})

describe("aks_copilot_connection_service viewed sessions", () => {
  test("keeps Agent Manager sessions when sidebar visibility changes during a flush", async () => {
    const service = new aks_copilot_connection_service({} as any)
    const calls: Array<{ viewer: { id: string; active: boolean }; attached: string[]; visible: string[] }> = []
    let release!: () => void
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })
    let active = 0
    let max = 0

    ;(service as any).client = {
      session: {
        viewed: async (input: { viewer: { id: string; active: boolean }; attached: string[]; visible: string[] }) => {
          calls.push(input)
          active += 1
          max = Math.max(max, active)
          if (calls.length === 1) await gate
          active -= 1
        },
      },
    }

    service.registerVisible("agent-manager", ["am-1"])
    service.registerAttached("agent-manager", ["am-1", "am-2"])
    await Bun.sleep(175)
    expect(calls).toHaveLength(1)
    expect([...calls[0].visible].sort()).toEqual(["am-1"])
    expect([...calls[0].attached].sort()).toEqual(["am-1", "am-2"])

    service.registerVisible("sidebar", ["side-1"])
    await Bun.sleep(175)
    expect(calls).toHaveLength(1)

    release()
    await Bun.sleep(10)
    expect(max).toBe(1)
    expect([...calls[1].visible].sort()).toEqual(["am-1", "side-1"])
    expect([...calls[1].attached].sort()).toEqual(["am-1", "am-2", "side-1"])

    service.registerVisible("sidebar", [])
    await Bun.sleep(175)
    expect([...calls[2].visible].sort()).toEqual(["am-1"])
    expect([...calls[2].attached].sort()).toEqual(["am-1", "am-2"])
  })

  test("window focus gates viewer.active but not attachment", async () => {
    const window = vscode.window as unknown as {
      state: { focused: boolean }
      onDidChangeWindowState: (listener: (ws: { focused: boolean }) => void) => { dispose(): void }
    }
    const original = window.onDidChangeWindowState
    let listener: ((ws: { focused: boolean }) => void) | undefined
    window.onDidChangeWindowState = (cb) => {
      listener = cb
      return { dispose: () => {} }
    }

    try {
      const service = new aks_copilot_connection_service({} as any)
      const calls: Array<{ viewer: { id: string; active: boolean }; attached: string[]; visible: string[] }> = []
      ;(service as any).client = {
        session: {
          viewed: async (input: (typeof calls)[number]) => {
            calls.push(input)
          },
        },
      }

      service.registerVisible("sidebar", ["ses-1"])
      service.registerAttached("sidebar", ["ses-1", "ses-2"])
      await Bun.sleep(175)
      expect(calls).toHaveLength(1)
      expect(calls[0].viewer.active).toBe(true)

      listener!({ focused: false })
      await Bun.sleep(175)
      expect(calls).toHaveLength(2)
      expect(calls[1].viewer.active).toBe(false)
      expect([...calls[1].visible].sort()).toEqual(["ses-1"])
      expect([...calls[1].attached].sort()).toEqual(["ses-1", "ses-2"])
    } finally {
      window.onDidChangeWindowState = original
    }
  })

  test("sends snapshots while remote control is disabled", async () => {
    const service = new aks_copilot_connection_service({} as any)
    const calls: Array<{ viewer: { id: string; active: boolean }; attached: string[]; visible: string[] }> = []
    ;(service as any).client = {
      session: {
        viewed: async (input: (typeof calls)[number]) => {
          calls.push(input)
        },
      },
    }
    service.setRemoteService({
      getState: () => ({ enabled: false, connected: false }),
      onChange: () => () => {},
    } as any)

    service.registerVisible("sidebar", ["ses-1"])
    service.registerAttached("agent-manager", ["ses-2"])
    await Bun.sleep(175)

    expect(calls).toHaveLength(1)
    expect([...calls[0].visible].sort()).toEqual(["ses-1"])
    expect([...calls[0].attached].sort()).toEqual(["ses-1", "ses-2"])
  })
})
