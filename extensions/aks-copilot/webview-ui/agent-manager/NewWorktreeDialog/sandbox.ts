import { createEffect, onCleanup } from "solid-js"
import type { NewWorktreeContext } from "./context"

export function installSandbox(ctx: NewWorktreeContext) {
  const { vscode, server, sandboxVisible, sandboxRequestID, sandboxRevision, sandboxOverride } = ctx

  createEffect(() => {
    if (!sandboxVisible()) return
    if (server.connectionState() !== "connected") {
      ctx.setSandbox(undefined)
      ctx.setSandboxDefault(undefined)
      ctx.setSandboxOverride(undefined)
      return
    }
    vscode.postMessage({ type: "requestSandboxDefault", requestID: sandboxRequestID })
  })

  const unsubSandbox = vscode.onMessage((message: any) => {
    if (message.type !== "sandboxDefaultStatus") return
    if (message.requestID !== sandboxRequestID) return
    if (message.revision < sandboxRevision()) return

    ctx.setSandboxRevision(message.revision)
    ctx.setSandboxDefault(message.desired)
    ctx.setSandboxAvailable(message.available)
    ctx.setSandboxReason(message.reason)

    const override = sandboxOverride()
    if (override === undefined) {
      ctx.setSandbox(message.enabled)
      return
    }
    if (override === message.desired) ctx.setSandboxOverride(undefined)
  })
  onCleanup(unsubSandbox)

  ctx.toggleSandbox = () => {
    const current = ctx.sandbox()
    if (current === undefined || !ctx.sandboxAvailable()) return
    const next = !current
    ctx.setSandbox(next)
    ctx.setSandboxOverride(next === ctx.sandboxDefault() ? undefined : next)
    vscode.postMessage({ type: "setSandboxDefault", enabled: next, requestID: sandboxRequestID })
  }

  createEffect(() => {
    const state = vscode.getState() ?? {}
    vscode.setState({
      ...state,
      advancedDialogSelections: {
        ...ctx.preferences.saved(),
        sandbox: ctx.sandbox(),
      },
    })
  })
}
