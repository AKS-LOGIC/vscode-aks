import { createSignal } from "solid-js"
import type { Accessor } from "solid-js"
import type { Activity } from "../../../../src/shared/session-activity"
import { activity, activityFor, setActivity } from "./activity"
import { add, attach, remove } from "./mutations"
import { reorder, reorderDrag, reorderSideDrag } from "./ordering"
import { syncScripts } from "./scripts"
import {
  all,
  contextFor,
  current,
  currentKey,
  forSelection,
  hasRemembered,
  isScript,
  lookup,
  scriptStatus,
  sideActiveFor,
  sideFocusedId,
  sideKey,
  sides,
  sidesForContext,
  title,
} from "./selectors"
import { beginSide, completeSide, pendingSide, setSideActive } from "./side"
import { setTitle } from "./titles"
import type {
  ScriptTerminalStatus,
  SideRequest,
  TerminalFocusRequest,
  TerminalStateControls,
  TerminalStateCore,
  TerminalTabStateWithContext,
} from "./types"

/** Wire up reactive state for terminal tabs. The caller passes the current
 *  `selection()` accessor so the accessors below key by the right context.
 *
 *  ## Reference stability
 *
 *  Terminals are stored as `TerminalTabStateWithContext` (contextKey
 *  baked in) so the accessors below can return them *by reference*
 *  without ever allocating a new object per terminal. That matters
 *  because Solid's `<For>` uses element reference equality to decide
 *  whether a child is "the same" across renders. If `all()` created
 *  `{...t, contextKey}` each time (the original bug), adding a new
 *  terminal to context A would rewrite every object in every context —
 *  `<For>` would then unmount + remount every live xterm across the
 *  whole app, destroying instances and losing canvas state.
 *
 *  ## Plain accessors, not memos
 *
 *  The derived accessors are plain functions rather than `createMemo`.
 *  Signal reads inside them are still tracked by whatever computation
 *  calls them, and `<For>` identity comes from the stored records above
 *  (not from the array), so behavior is identical — while the module
 *  stays unit-testable: bun resolves `solid-js` to its server build,
 *  where a memo never recomputes after a signal write. Re-filtering a
 *  handful of terminals per read is far cheaper than an xterm frame.
 */
export function createTerminalState(selection: Accessor<string | null>): TerminalStateControls {
  const [terminalsByContext, setTerminalsByContext] = createSignal<Record<string, TerminalTabStateWithContext[]>>({})
  const [activeId, setActiveId] = createSignal<string | undefined>()
  const [focusedId, setFocusedId] = createSignal<string | undefined>()
  const [focusRequest, setFocusRequest] = createSignal<TerminalFocusRequest | undefined>()
  // OSC-provided titles, keyed by terminal id. Separate from the terminal
  // records on purpose: replacing a record would remount its xterm via
  // <For> reference inequality (see the module comment above).
  const [titles, setTitles] = createSignal<Record<string, string>>({})
  const [scripts, setScripts] = createSignal<Record<string, ScriptTerminalStatus>>({})
  const [activities, setActivities] = createSignal<Record<string, Activity>>({})
  // Active side terminal per context.
  const [actives, setActives] = createSignal<Record<string, string>>({})
  // In-flight side-terminal creates, keyed both ways: per context (what
  // the panel shows) and per request id (what the answer carries). A
  // context can have several creates in flight at once.
  const [pending, setPending] = createSignal<Record<string, string[]>>({})
  const requests = new Map<string, SideRequest>()

  const core: TerminalStateCore = {
    selection,
    terminalsByContext,
    setTerminalsByContext,
    activeId,
    setActiveId,
    focusedId,
    setFocusedId,
    focusRequest,
    setFocusRequest,
    titles,
    setTitles,
    scripts,
    setScripts,
    activities,
    setActivities,
    actives,
    setActives,
    pending,
    setPending,
    requests,
  }

  let focusSerial = 0
  const requestFocus = (id: string) => {
    focusSerial++
    setFocusRequest({ id, serial: focusSerial })
  }

  return {
    activity: (id) => activity(core, id),
    setActivity: (id, state) => setActivity(core, id, state),
    activityFor: (context) => activityFor(core, context),
    add: (worktreeId, term) => add(core, worktreeId, term),
    attach: (terminalId, input) => attach(core, terminalId, input),
    remove: (terminalId) => remove(core, terminalId),
    contextFor: (terminalId) => contextFor(core, terminalId),
    isScript: (terminalId) => isScript(core, terminalId),
    scriptStatus: (terminalId) => scriptStatus(core, terminalId),
    syncScripts: (views) => syncScripts(core, views),
    forSelection: (sel) => forSelection(core, sel),
    lookup: () => lookup(core),
    current: () => current(core),
    all: () => all(core),
    sides: () => sides(core),
    sidesForContext: (key) => sidesForContext(core, key),
    sideActiveFor: (key) => sideActiveFor(core, key),
    setSideActive: (key, terminalId) => setSideActive(core, key, terminalId),
    sideFocusedId: () => sideFocusedId(core),
    currentKey: () => currentKey(core),
    sideKey: () => sideKey(core),
    activeId,
    setActiveId,
    focusedId,
    setFocusedId,
    focusRequest,
    requestFocus,
    hasRemembered: (sel, remembered) => hasRemembered(core, sel, remembered),
    title: (terminalId) => title(core, terminalId),
    setTitle: (terminalId, next) => setTitle(core, terminalId, next),
    reorder: (key, orderedIds) => reorder(core, key, orderedIds),
    reorderDrag: (from, to) => reorderDrag(core, from, to),
    reorderSideDrag: (key, from, to) => reorderSideDrag(core, key, from, to),
    pendingSide: (key) => pendingSide(core, key),
    beginSide: (key, createId) => beginSide(core, key, createId),
    completeSide: (createId) => completeSide(core, createId),
  }
}
