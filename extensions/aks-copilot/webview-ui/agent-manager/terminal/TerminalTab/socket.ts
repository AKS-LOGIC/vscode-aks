import type { Terminal } from "@xterm/xterm"
import type { WebviewMessage } from "../../../src/types/messages"
import type { useLanguage } from "../../../src/context/language"
import { createInputBuffer, createReplayGate } from "../replay"
import { registerActivity } from "../activity"
import type { TerminalTabProps } from "./props"

export interface TerminalSocketDeps {
  term: Terminal
  props: TerminalTabProps
  postMessage: (message: WebviewMessage) => void
  t: ReturnType<typeof useLanguage>["t"]
  write: (data: string | Uint8Array, callback?: () => void) => void
  log: (...args: unknown[]) => void
}

export interface TerminalSocket {
  /** Forward user keystrokes/paste to the PTY (or the input buffer). */
  send: (data: string) => void
  markUser: () => void
  /** Annotate the output once if a setup script ended in failure. */
  noteFailure: () => void
  open: (url: string) => void
  resetRestart: () => void
  hasSocket: () => boolean
  dispose: () => void
}

/**
 * WebSocket PTY session for one terminal tab.
 *
 * Owns the socket, the replay gate, the write batcher's failure line, and
 * the input buffer used while a restartable terminal is disconnected. The
 * extension host is only involved at create/close/resize time; once the
 * socket is up raw bytes bypass postMessage entirely.
 */
export function createTerminalSocket(deps: TerminalSocketDeps): TerminalSocket {
  const { term, props } = deps
  let ws: WebSocket | undefined
  let closed = false
  let user = false
  let restartRequested = false
  let disconnected = false
  let readyTimer: ReturnType<typeof setTimeout> | undefined
  let fallbackTimer: ReturnType<typeof setTimeout> | undefined
  let streamed = false
  let socketEnded = false
  let failureWritten = false
  const input = createInputBuffer()

  const writeLine = (data: string) => deps.write(`${data}\r\n`)
  const activity = registerActivity(term.parser, (state) => {
    props.onActivityChange?.(closed || socketEnded ? "idle" : state)
  })

  // The failure line must not depend on event ordering: the stream can
  // close before the exited snapshot lands (fast failures), or stay open
  // when a background child outlives the script. Write it exactly once,
  // from whichever signal arrives first.
  const noteFailure = () => {
    if (failureWritten || (!streamed && !socketEnded)) return
    const status = props.status?.()
    if (status?.kind !== "setup") return
    if (status.state === "failed") {
      failureWritten = true
      writeLine(`\r\n\x1b[31m[${deps.t("agentManager.terminal.setupFailed")}]\x1b[0m`)
      return
    }
    if (status.state === "exited" && status.exitCode !== 0) {
      failureWritten = true
      writeLine(`\r\n\x1b[31m[${deps.t("agentManager.terminal.setupFailedCode")} ${status.exitCode ?? "?"}]\x1b[0m`)
    }
  }

  const requestRestart = () => {
    if (restartRequested) return
    restartRequested = true
    deps.postMessage({
      type: "agentManager.terminal.restart",
      terminalId: props.terminalId,
      cols: term.cols,
      rows: term.rows,
    })
  }

  const markUser = () => {
    user = true
    queueMicrotask(() => {
      user = false
    })
  }

  const flush = (all = false) => {
    if (ws?.readyState !== WebSocket.OPEN) return
    if (readyTimer) {
      clearTimeout(readyTimer)
      readyTimer = undefined
    }
    if (fallbackTimer) {
      clearTimeout(fallbackTimer)
      fallbackTimer = undefined
    }
    const data = input.take()
    if (data && (all || /[^\r\n]/.test(data))) ws.send(data)
    disconnected = false
    restartRequested = false
  }

  const scheduleFlush = () => {
    if (!disconnected) return
    if (readyTimer) clearTimeout(readyTimer)
    readyTimer = setTimeout(() => {
      readyTimer = undefined
      flush()
    }, 100)
  }

  const replay = createReplayGate({
    write: (data, callback) => deps.write(data, callback),
    flush: () => flush(true),
  })

  const send = (data: string) => {
    const reply = replay.draining() && !user
    user = false
    if (props.restartable && (replay.blocked() || disconnected || ws?.readyState !== WebSocket.OPEN)) {
      input.add(data, reply)
      if (disconnected) requestRestart()
      return
    }
    if (ws?.readyState === WebSocket.OPEN) {
      ws.send(data)
      return
    }
  }

  const open = (url: string) => {
    if (closed || !url) return
    if (ws && ws.readyState !== WebSocket.CLOSING && ws.readyState !== WebSocket.CLOSED) return
    replay.attach(disconnected)
    const next = new WebSocket(url)
    next.binaryType = "arraybuffer"
    ws = next
    next.onopen = () => {
      if (closed || ws !== next) return
      socketEnded = false
      if (props.restartable && disconnected) {
        fallbackTimer = setTimeout(() => {
          fallbackTimer = undefined
          flush()
        }, 1_000)
      }
    }
    next.onmessage = (event) => {
      if (closed || ws !== next) return
      streamed = true
      if (typeof event.data === "string") {
        if (!replay.output(event.data)) {
          input.clear()
          next.close(4009, "terminal replay exceeded limit")
          return
        }
        scheduleFlush()
        return
      }
      if (event.data instanceof ArrayBuffer) {
        const bytes = new Uint8Array(event.data)
        if (replay.frame(bytes)) return
        if (!replay.output(bytes)) {
          input.clear()
          next.close(4009, "terminal replay exceeded limit")
          return
        }
        scheduleFlush()
      }
    }
    next.onerror = () => {
      if (closed || ws !== next) return
      writeLine(`\r\n\x1b[90m[${deps.t("agentManager.terminal.connectionError")}]\x1b[0m`)
    }
    next.onclose = () => {
      if (closed || ws !== next) return
      ws = undefined
      if (readyTimer) {
        clearTimeout(readyTimer)
        readyTimer = undefined
      }
      if (fallbackTimer) {
        clearTimeout(fallbackTimer)
        fallbackTimer = undefined
      }
      socketEnded = true
      activity.clear()
      noteFailure()
      if (props.restartable) {
        disconnected = true
        restartRequested = false
      }
      const key = props.restartable ? "agentManager.terminal.endedRestartable" : "agentManager.terminal.ended"
      writeLine(`\r\n\x1b[90m[${deps.t(key)}]\x1b[0m`)
    }
  }

  return {
    send,
    markUser,
    noteFailure,
    open,
    resetRestart: () => {
      restartRequested = false
    },
    hasSocket: () => ws !== undefined,
    dispose: () => {
      closed = true
      activity.dispose()
      replay.cancel()
      if (readyTimer) clearTimeout(readyTimer)
      if (fallbackTimer) clearTimeout(fallbackTimer)
      try {
        ws?.close()
      } catch (err) {
        // Already closed (ws.close on a closed socket is a no-op in
        // most browsers; the throw is defensive). Logged so unexpected
        // error classes don't get silently dropped.
        deps.log("ws.close() threw", err)
      }
    },
  }
}
