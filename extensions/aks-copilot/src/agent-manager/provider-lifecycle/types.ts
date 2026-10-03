import type { CreateWorktreeOnDiskOptions, CreateWorktreeOnDiskResult } from "../worktree-create"
import { Timing } from "../creation-timing"
import type { aks_copilot_client, Session } from "@aks-copilot/sdk/v2/client"
import type { CreateWorktreeResult } from "../WorktreeManager"
import type { ManagedSession } from "../WorktreeStateManager"
import type { AgentManagerOutMessage } from "../types"
import type { PanelContext } from "../host"



/** A backend-instance boot started after directory preparation, awaited before session creation. */
export interface CreationBoot {
  /** Timing clock reading captured when the boot request started. */
  at: number
  metadata: () => Promise<Record<string, unknown>>
}

/**
 * Provider capabilities the worktree lifecycle needs beyond project state.
 * State is reached through the ProjectContext the handler receives; this host
 * only carries what genuinely belongs to the provider: shared creation
 * helpers, the panel session facade, route registration, poller skips, the
 * diff controller, telemetry, and the webview boundary.
 */
export interface LifecycleHost {
  createOnDisk: (opts?: CreateWorktreeOnDiskOptions) => Promise<CreateWorktreeOnDiskResult | null>
  hasScript: () => boolean
  runSetup: (dir: string, branch: string, id: string, early?: () => Promise<void>) => Promise<void>
  createSession: (
    dir: string,
    branch: string,
    id: string,
    boot?: CreationBoot,
    timing?: Timing,
  ) => Promise<Session | null>
  notifyReady: (sessionId: string, result: CreateWorktreeResult, worktreeId?: string) => void
  sessions: {
    register: (session: Session) => void
    clearDirectory: (sessionId: string) => void
    setSessionDirectory: (sessionId: string, directory: string) => void
    registerSessionRoute?: (
      ref: { projectId: string; sessionId: string },
      directory: string,
      generation: number,
    ) => void
    directories: () => ReadonlyMap<string, string> | undefined
    abort: (sessionIds: string[]) => Promise<void>
    forget: (sessionId: string) => void
  }
  push: () => void
  register: (sessionId: string, dir: string) => void
  skipStats: (worktreeId: string) => void
  unskipStats: (worktreeId: string) => void
  removePR: (worktreeId: string) => void
  removeRun: (worktreeId: string) => Promise<void>
  /** Stop the run script's terminal; false aborts the worktree removal. */
  clearRun: (worktreeId: string) => Promise<boolean>
  forgetName: (worktreeId: string) => void
  stopDiffs: (path: string, orphaned: ManagedSession[]) => void
  capture: (event: string, props: Record<string, unknown>) => void
  autoName: () => { enabled: boolean }
  client: () => aks_copilot_client
  acquirePtyCleanup: (directory: string) => Promise<() => void>
  metadata: (client: aks_copilot_client, dir: string) => Promise<Record<string, unknown>>
  post: (message: AgentManagerOutMessage) => void
  notify: (message: string) => void
  log: (...args: unknown[]) => void
}

/**
 * Build the `sessions` sub-object of {@link LifecycleHost} from the panel and its supporting state.
 *
 * Every call routes through the panel's `SessionProvider` (or is a safe no-op without one), closing
 * a directory-scoped browser session first so a session move or removal never leaves a stale browser
 * tab pointed at a directory it no longer owns.
 */
export function lifecycleSessions(
  panel: PanelContext | undefined,
  browserLifecycle: { close: (sessionId: string) => void } | undefined,
  panelSessions: Set<string>,
): LifecycleHost["sessions"] {
  return {
    register: (session) => panel?.sessions.registerSession(session),
    clearDirectory: (sid) => (browserLifecycle?.close(sid), panel?.sessions.clearSessionDirectory(sid)),
    setSessionDirectory: (sid, dir) => (browserLifecycle?.close(sid), panel?.sessions.setSessionDirectory(sid, dir)),
    registerSessionRoute: (ref, dir, gen) => panel?.sessions.registerSessionRoute?.(ref, dir, gen),
    directories: () => panel?.sessions.getSessionDirectories(),
    abort: (ids) => panel?.sessions.abortSessions(ids) ?? Promise.resolve(),
    forget: (sid) => void panelSessions.delete(sid),
  }
}