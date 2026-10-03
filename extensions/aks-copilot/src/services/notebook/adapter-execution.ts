import * as vscode from "vscode"
import { normalizeOutputs } from "./output"
import { NotebookError } from "./path"
import { changed } from "./adapter-helpers"
import { cellFingerprint, sameCell, type NotebookState } from "./revision"
import type {
  NotebookAdapterDeps,
  NotebookExecuteRequest,
  NotebookExecuteResult,
} from "./types"

export interface ExecutionHost {
  deps: NotebookAdapterDeps
  timeout: number
  remember(document: vscode.NotebookDocument, target: string): NotebookState
  stale(path: string, index: number, revision: string, detail: string): NotebookError
}

export function waitForExecution(
  host: ExecutionHost,
  document: vscode.NotebookDocument,
  cell: vscode.NotebookCell,
  target: string,
  path: string,
  fingerprint: NotebookState["cells"][number],
  request: NotebookExecuteRequest,
): { promise: Promise<NotebookExecuteResult>; reject: (error: Error) => void } {
  const state: {
    done: boolean
    timer?: ReturnType<typeof setTimeout>
    startup?: ReturnType<typeof setTimeout>
  } = { done: false }
  const base = cell.executionSummary
  const disposables: vscode.Disposable[] = []
  const cleanup = () => {
    if (state.done) {
      return false
    }
    state.done = true
    if (state.timer) {
      clearTimeout(state.timer)
    }
    if (state.startup) {
      clearTimeout(state.startup)
    }
    for (const disposable of disposables) {
      disposable.dispose()
    }
    request.signal?.removeEventListener("abort", abort)
    return true
  }
  const holder: {
    resolve?: (value: NotebookExecuteResult) => void
    reject?: (error: Error) => void
  } = {}
  const promise = new Promise<NotebookExecuteResult>((resolve, reject) => {
    holder.resolve = resolve
    holder.reject = reject
  })
  const reject = (error: Error) => {
    if (cleanup()) {
      holder.reject?.(error)
    }
  }
  const resolve = () => {
    if (!cleanup()) {
      return
    }
    const normalized = normalizeOutputs(cell.outputs)
    holder.resolve?.({
      operation: "execute",
      path,
      requestPath: request.path,
      revision: host.remember(document, target).revision,
      index: request.index,
      status: cell.executionSummary?.success === false ? "error" : "success",
      outputs: normalized.outputs,
      ...(normalized.truncated ? { truncated: true } : {}),
    })
  }
  const stop = () =>
    void host.deps.execute("notebook.cell.cancelExecution", {
      ranges: [{ start: request.index, end: request.index + 1 }],
      document: document.uri,
    })
  const abort = () => {
    stop()
    reject(
      new NotebookError("cancelled", "Notebook execution cancellation was requested", {
        path,
        index: request.index,
      }),
    )
  }

  disposables.push(
    host.deps.change((event) => {
      if (event.notebook !== document) {
        return
      }
      const live = document.cellCount > request.index ? cellFingerprint(document.cellAt(request.index)) : undefined
      if (
        document.isClosed ||
        document.cellCount <= request.index ||
        document.cellAt(request.index) !== cell ||
        !sameCell(fingerprint, live)
      ) {
        const current = host.remember(document, target)
        reject(host.stale(path, request.index, current.revision, "The targeted notebook cell changed during execution"))
        stop()
        return
      }
      const change = event.cellChanges.find((item) => item.cell === cell)
      if (!change) {
        return
      }
      if (state.startup && (change.outputs !== undefined || change.executionSummary !== undefined)) {
        clearTimeout(state.startup)
        state.startup = undefined
      }
      const summary = change.executionSummary
      if (!summary || !changed(base, summary)) return
      if (summary.success !== undefined || summary.timing?.endTime !== undefined) resolve()
    }),
    host.deps.close((closed) => {
      if (closed === document) {
        reject(new NotebookError("closed", "Notebook closed during execution", { path, index: request.index }))
      }
    }),
  )
  const timeout = request.timeout ?? host.timeout
  state.startup = setTimeout(
    () => {
      stop()
      reject(
        new NotebookError(
          "execution_failed",
          "The execution command was dispatched, but VS Code reported no execution activity before the startup timeout. Ensure a kernel is selected and try again",
          { path, index: request.index },
        ),
      )
    },
    Math.min(timeout, 60_000),
  )
  state.timer = setTimeout(() => {
    stop()
    reject(new NotebookError("timeout", "Notebook execution timed out", { path, index: request.index }))
  }, timeout)
  if (request.signal?.aborted) {
    abort()
  } else {
    request.signal?.addEventListener("abort", abort, { once: true })
  }
  return { promise, reject }
}
