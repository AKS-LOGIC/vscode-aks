/**
 * Shared runtime object for the session feature modules.
 *
 * `SessionProvider` creates a single mutable object and hands it to each
 * factory in `session/`. Factories read shared state and call other factories'
 * functions through this object, which keeps the original single-closure
 * semantics (one signal/store graph) while letting the implementation live in
 * small modules.
 *
 * Members are intentionally loosely typed: the public surface is checked by
 * `SessionContextValue` in `session-types.ts`, while cross-module calls are
 * late-bound at event time.
 */
export type SessionRuntime = Record<string, any>

export interface SessionRuntimeDeps {
  post: (message: any) => void
  onMessage: (handler: (message: any) => void) => () => void
  isConnected: () => boolean
}
