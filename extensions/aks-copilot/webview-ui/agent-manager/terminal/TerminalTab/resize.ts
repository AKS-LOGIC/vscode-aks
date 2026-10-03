import type { Terminal } from "@xterm/xterm"
import type { useVSCode } from "../../../src/context/vscode"
import { RESIZE_DEBOUNCE_MS } from "./theme"
import type { TerminalTabProps } from "./props"

type VSCode = ReturnType<typeof useVSCode>

interface Fitter {
  fit(): void
}

export interface ResizeDeps {
  host: HTMLDivElement
  term: Terminal
  fit: Fitter
  vscode: VSCode
  props: TerminalTabProps
  log: (...args: unknown[]) => void
}

/**
 * Keep xterm fitted and forward dimensions to the backend PTY.
 *
 * The fit itself happens synchronously on every observation so the visible
 * terminal is never stale; only the backend dimension sync is debounced,
 * so dragging the panel divider does not flood the extension host.
 */
export function createResize(deps: ResizeDeps) {
  let resizeTimer: ReturnType<typeof setTimeout> | undefined
  let lastCols = deps.term.cols
  let lastRows = deps.term.rows
  let synced = false

  const syncSize = (force = false) => {
    if (!force && synced && deps.term.cols === lastCols && deps.term.rows === lastRows) return
    lastCols = deps.term.cols
    lastRows = deps.term.rows
    synced = true
    deps.vscode.postMessage({
      type: "agentManager.terminal.resize",
      terminalId: deps.props.terminalId,
      cols: deps.term.cols,
      rows: deps.term.rows,
    })
  }

  const fitNow = () => {
    try {
      deps.fit.fit()
      if (deps.props.active) syncSize(true)
    } catch (err) {
      // Host still detached at mount time. ResizeObserver will retry
      // once layout kicks in. Logged so regressions don't hide.
      deps.log("fit() threw", err)
    }
  }

  const ro = new ResizeObserver(() => {
    // Hidden terminals refit when activated, avoiding scrollback reflow
    // for every mounted terminal during an inspector drag.
    if (!deps.props.active) return
    try {
      deps.fit.fit()
    } catch (err) {
      // Host went detached/zero-size between observations — the next
      // observation cycle will retry. Logged so it's not invisible.
      deps.log("ResizeObserver fit() threw", err)
      return
    }
    clearTimeout(resizeTimer)
    resizeTimer = setTimeout(syncSize, RESIZE_DEBOUNCE_MS)
  })
  ro.observe(deps.host)

  const dispose = () => {
    clearTimeout(resizeTimer)
    ro.disconnect()
  }

  return { syncSize, fitNow, isSynced: () => synced, dispose }
}
