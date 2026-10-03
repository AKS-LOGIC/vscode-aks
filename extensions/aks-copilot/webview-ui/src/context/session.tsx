/**
 * Session context
 * Manages session state, messages, and handles SSE events from the extension.
 * Also owns global (extension-lifetime) model selection (provider context is catalog-only).
 *
 * The implementation is split across `./session/*` modules; this file only
 * creates the context, wires the runtime through `composeSession`, and exposes
 * the public hooks.
 */

import { createContext, useContext, createEffect, createMemo, on, onCleanup } from "solid-js"
import type { Accessor, ParentComponent } from "solid-js"
import { useVSCode } from "./vscode"
import { useServer } from "./server"
import { useProvider } from "./provider"
import { useConfig } from "./config"
import { useLanguage } from "./language"
import type { SessionContextValue } from "./session-types"
import { composeSession } from "./session/session-compose"

export const SessionContext = createContext<SessionContextValue>()

export const SessionProvider: ParentComponent = (props) => {
  const vscode = useVSCode()
  const server = useServer()
  const provider = useProvider()
  const { config } = useConfig()
  const language = useLanguage()

  const value = composeSession({ vscode, server, provider, config, language })

  return <SessionContext.Provider value={value}>{props.children}</SessionContext.Provider>
}

export function useSessionVisibility(visible: Accessor<string | null | undefined>) {
  const session = useSession()
  const vscode = useVSCode()
  const current = createMemo(() => (vscode.active() ? visible() : undefined))
  // Mark the visible session as a visible stream so the host lifts it out of the throttled background lane.
  const mark = (id: string, visible: boolean) =>
    vscode.postMessage({ type: "streamSessionVisible", sessionID: id, visible })
  createEffect(
    on(current, (id, prev) => {
      if (prev && prev !== id) mark(prev, false)
      if (id && id !== prev) mark(id, true)
      if (id) session.acknowledge(id)
    }),
  )
  onCleanup(() => current() && mark(current()!, false))
}

export function useSession(): SessionContextValue {
  const context = useContext(SessionContext)
  if (!context) {
    throw new Error("useSession must be used within a SessionProvider")
  }
  return context
}
