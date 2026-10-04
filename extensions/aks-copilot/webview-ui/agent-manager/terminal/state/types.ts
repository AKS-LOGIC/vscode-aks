import type { Accessor, Setter } from "solid-js"
import { LOCAL } from "../../navigate"
import type { Activity } from "../../../../src/shared/session-activity"
import type { ScriptTerminalKind, ScriptTerminalView } from "../../../src/types/messages/extension-messages"
import type { TerminalDestination, TerminalFont, TerminalPlacement } from "../../../../src/webview-shared/agent-manager.ts"

export type { TerminalDestination }

/** Status is separate from mounted xterm records so snapshot updates never remount them. */
export type ScriptTerminalStatus = Pick<ScriptTerminalView, "state" | "exitCode" | "kind">

/** One row in `terminalsByContext`. `wsUrl` is short-lived and never persisted. */
export interface TerminalTabState {
  id: string
  title: string
  wsUrl: string
  font: TerminalFont
  placement: TerminalPlacement
  /** Provider-owned script terminal, never created through the webview create flow. */
  kind?: ScriptTerminalKind
}

/** Terminal row enriched with the sidebar context it belongs to. Used by
 *  the render layer so every xterm instance stays mounted across
 *  worktree switches and we only toggle visibility, not lifecycle. */
export interface TerminalTabStateWithContext extends TerminalTabState {
  contextKey: string
}

/** Explicit focus demand, consumed by `TerminalTab` via the render layer.
 *  The serial lets repeated requests for the same terminal retrigger the
 *  focus effect. */
export interface TerminalFocusRequest {
  id: string
  serial: number
}

/** A create request for a side terminal that has not been answered yet.
 *  Multiple creates can be in flight for the same context at once. */
export interface SideRequest {
  contextKey: string
}

/** Shared signal handles passed to the state helper modules. */
export interface TerminalStateCore {
  selection: Accessor<string | null>
  terminalsByContext: Accessor<Record<string, TerminalTabStateWithContext[]>>
  setTerminalsByContext: Setter<Record<string, TerminalTabStateWithContext[]>>
  activeId: Accessor<string | undefined>
  setActiveId: Setter<string | undefined>
  focusedId: Accessor<string | undefined>
  setFocusedId: Setter<string | undefined>
  focusRequest: Accessor<TerminalFocusRequest | undefined>
  setFocusRequest: Setter<TerminalFocusRequest | undefined>
  titles: Accessor<Record<string, string>>
  setTitles: Setter<Record<string, string>>
  scripts: Accessor<Record<string, ScriptTerminalStatus>>
  setScripts: Setter<Record<string, ScriptTerminalStatus>>
  activities: Accessor<Record<string, Activity>>
  setActivities: Setter<Record<string, Activity>>
  actives: Accessor<Record<string, string>>
  setActives: Setter<Record<string, string>>
  pending: Accessor<Record<string, string[]>>
  setPending: Setter<Record<string, string[]>>
  requests: Map<string, SideRequest>
}

export interface TerminalStateControls {
  activity(terminalId: string): Activity
  setActivity(terminalId: string, state: Activity): void
  activityFor(context: string): Activity
  /** Add a terminal record to one context. */
  add(worktreeId: string | null, term: TerminalTabState): void
  /** Fill an optimistic terminal record without replacing its xterm-owning object. */
  attach(terminalId: string, input: Pick<TerminalTabState, "title" | "wsUrl" | "font">): boolean
  /** Drop a terminal from its context (location resolved automatically).
   *  Returns the removed record so callers can react to placement. */
  remove(terminalId: string): TerminalTabStateWithContext | undefined
  /** Resolve the context key a terminal lives in, if any. */
  contextFor(terminalId: string): string | undefined
  /** Whether a terminal belongs to a provider-owned script (Run/Setup). */
  isScript(terminalId: string): boolean
  /** Reactive script state, kept apart from stable xterm terminal records. */
  scriptStatus(terminalId: string): ScriptTerminalStatus | undefined
  /** Reconcile a complete provider-owned script terminal snapshot. Returns newly hydrated records. */
  syncScripts(views: ScriptTerminalView[]): TerminalTabStateWithContext[]
  /** All tab terminals for the given sidebar selection. */
  forSelection(selection: string | null): TerminalTabStateWithContext[]
  /** Map of { id -> tab state } for O(1) lookup. */
  lookup: Accessor<Map<string, TerminalTabStateWithContext>>
  /** All tab terminals for the currently selected context. */
  current: Accessor<TerminalTabStateWithContext[]>
  /** Every tab terminal across every context (for the persistent render layer). */
  all: Accessor<TerminalTabStateWithContext[]>
  /** Every side terminal across every context (for the side-panel layer). */
  sides: Accessor<TerminalTabStateWithContext[]>
  /** Every side terminal of the given context, in creation order. */
  sidesForContext(contextKey: string): TerminalTabStateWithContext[]
  /** Id of the active side terminal for a context. */
  sideActiveFor(contextKey: string): string | undefined
  /** Mark a side terminal as the visible one for its context. */
  setSideActive(contextKey: string, terminalId: string): void
  /** Id of the side terminal holding DOM focus in the current context, if any. */
  sideFocusedId(): string | undefined
  /** Context key for the current sidebar selection, or `undefined` when nothing is selected. */
  currentKey: Accessor<string | undefined>
  /** Context key for the side panel: like `currentKey` but unassigned
   *  sessions (null selection) share the LOCAL workspace-root terminal. */
  sideKey: Accessor<string>
  /** Active terminal id signal + setter. */
  activeId: Accessor<string | undefined>
  setActiveId: (id: string | undefined) => void
  /** The terminal that currently holds DOM focus, if any. Set by
   *  `TerminalTab` focus listeners; drives `Cmd+W` targeting. */
  focusedId: Accessor<string | undefined>
  setFocusedId: (id: string | undefined) => void
  /** Latest explicit focus demand. */
  focusRequest: Accessor<TerminalFocusRequest | undefined>
  requestFocus(id: string): void
  /** True when the given remembered tab id points to a live terminal for the given selection. */
  hasRemembered(selection: string | null, remembered: string | undefined): boolean
  /** Live display title for a terminal: the OSC-provided title when the
   *  shell/program set one, otherwise the create-time title. */
  title(terminalId: string): string | undefined
  /** Record an OSC title change for a terminal. Kept outside the
   *  terminal records so `<For>` reference stability (and therefore the
   *  mounted xterm instances) is preserved. */
  setTitle(terminalId: string, title: string): void
  /**
   * Persist a new order for a context's terminals (webview-memory only —
   * terminals are ephemeral and never round-trip through the extension
   * host). Unknown IDs are ignored; missing IDs keep their previous
   * relative order at the end of the list.
   */
  reorder(contextKey: string, orderedIds: string[]): void
  /**
   * Apply a drag-over reorder within the current context. Returns true
   * when both ends are terminals in the current context and the move
   * was applied, false otherwise so the caller can fall through.
   */
  reorderDrag(from: string, to: string): boolean
  /**
   * Apply a drag-over reorder within a context's side terminals (the
   * side-panel strip). Returns true when both ends are side terminals
   * of that context.
   */
  reorderSideDrag(contextKey: string, from: string, to: string): boolean
  /** Request ids of the in-flight side-terminal creates for a context. */
  pendingSide(contextKey: string): boolean
  /** Mark a side-terminal create as in flight for a context. */
  beginSide(contextKey: string, createId: string): void
  /** Settle a create request; returns it so the caller can validate. */
  completeSide(createId: string): SideRequest | undefined
}

export interface TerminalHandlerDeps {
  state: TerminalStateControls
  tabIds: Accessor<string[]>
  selectReview: () => void
  selectSessionTab: (id: string, pending: boolean) => void
  clearSession: () => void
  /** Reset review/pending state when activating a terminal. */
  resetOthers: () => void
  isPendingId: (id: string) => boolean
  /** Locate a session/pending tab by id. */
  findTab: (id: string) => { id: string } | undefined
  postMessage: (msg: unknown) => void
  onRemove?: () => void
  /** Reveal the right-side inspector in terminal mode. */
  onShowSide: (contextKey: string) => void
  /** Resolve the current sidebar selection for the new-terminal helper. */
  getSelection: () => string | null
  /** Sentinel value for the LOCAL sidebar selection. */
  LOCAL: string
  REVIEW_TAB_ID: string
  getFont: () => TerminalFont
}

export interface TerminalMessageHandlerDeps {
  state: TerminalStateControls
  activate: (id: string) => void
  saveTabMemory: () => void
  /** Remember the current session before a central terminal is selected. */
  rememberSession?: () => void
  setSelection: (sel: string | typeof LOCAL) => void
  showError: (message: string) => void
  postMessage: (message: unknown) => void
  /**
   * Called with the context key ("local" or worktree id) and the new
   * terminal id and owning project once a `terminal.created` message lands. The main
   * component uses this hook to append the id to its per-context tab
   * order so the terminal renders at the end of the tab bar rather
   * than wherever `tabIds()`'s base composition happens to put it.
   */
  onCreated?: (contextKey: string, terminalId: string, projectId?: string) => void
  /** Side terminal create failed for a context. */
  onSideError?: (contextKey: string) => void
  /** Side terminal was closed (locally or by the extension). */
  onSideClosed?: (contextKey: string, terminalId: string) => void
  /** A newly hydrated running script terminal belongs to the selected context. */
  onScriptRunning?: (contextKey: string, terminalId: string) => void
  /** The destination setting changed (live settings sync). */
  onDestinationChanged?: (destination: TerminalDestination) => void
}
