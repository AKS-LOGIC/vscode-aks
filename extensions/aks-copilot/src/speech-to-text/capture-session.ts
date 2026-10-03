import { unlink } from "fs/promises"
import type { ChildProcess } from "child_process"
import { spawn } from "../util/process"
import { cleanOutput, ffmpegPipeArgs } from "./capture-platform"

export type { Args } from "./capture-platform"

export type Input = {
  requestId: string
  model: string
  language?: string
}

export type Recording = Input & {
  file: string
  proc: ChildProcess
  stderr: string[]
  stopped: boolean
  exit?: {
    code: number | null
    signal: string | null
  }
}

export type Audio = {
  data: string
  format: "m4a"
  model: string
  language?: string
}

/** Process-wide speech capture state shared across the capture modules. */
export const captureState: {
  active?: Recording
  starting?: string
} = {}

export function summary(state: Recording, fallback: string): string {
  const stderr = cleanOutput(state.stderr.join("\n"))
  if (!stderr) return fallback
  return `${fallback}: ${stderr.slice(-800)}`
}

export function createState(input: Input, file: string, proc: ChildProcess): Recording {
  const state: Recording = { ...input, file, proc, stderr: [], stopped: false }
  captureState.active = state

  proc.stderr?.on("data", (data: Buffer) => {
    if (state.stderr.length < 20) state.stderr.push(data.toString())
  })
  proc.on("exit", (code, signal) => {
    state.exit = { code, signal }
    if (captureState.active === state && !state.stopped) captureState.active = undefined
  })
  proc.on("error", (err) => {
    state.stderr.push(err.message)
    if (captureState.active === state && !state.stopped) captureState.active = undefined
  })
  return state
}

export function pipeProcess(pipe: string[], bin: string, file: string): ChildProcess {
  const source = spawn("pw-record", pipe, { stdio: ["ignore", "pipe", "pipe"] })
  const proc = spawn(bin, ffmpegPipeArgs(file), {
    stdio: ["pipe", "ignore", "pipe"],
  })

  if (source.stdout && proc.stdin) source.stdout.pipe(proc.stdin)
  source.on("error", (err) => proc.emit("error", err))
  source.stderr?.on("data", (data: Buffer) => proc.stderr?.emit("data", data))
  source.once("exit", () => {
    if (proc.stdin?.writable) proc.stdin.end()
  })
  proc.once("exit", () => {
    if (!source.killed) source.kill("SIGTERM")
  })

  return proc
}

export async function stopProcess(state: Recording): Promise<void> {
  if (state.proc.exitCode !== null || state.proc.signalCode) return

  await new Promise<void>((resolve) => {
    const timer = setTimeout(() => {
      if (!state.proc.killed) state.proc.kill("SIGKILL")
      resolve()
    }, 2000)

    state.proc.once("exit", () => {
      clearTimeout(timer)
      resolve()
    })

    if (state.proc.stdin?.writable) {
      state.proc.stdin.write("q")
      state.proc.stdin.end()
      return
    }

    state.proc.kill("SIGTERM")
  })
}

export async function waitForStart(state: Recording): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const done = () => {
      state.proc.off("error", onError)
      state.proc.off("exit", onExit)
      state.proc.stderr?.off("data", onData)
      clearTimeout(timer)
      resolve()
    }
    const onError = (err: Error) => {
      state.proc.off("exit", onExit)
      state.proc.stderr?.off("data", onData)
      clearTimeout(timer)
      reject(err)
    }
    const onExit = () => {
      if (state.stopped) {
        done()
        return
      }
      onError(new Error(summary(state, "Could not start microphone recording")))
    }
    const onData = (data: Buffer) => {
      if (/^ready$|Output #0|Press \[q\]|size=\s*\d+/im.test(data.toString())) done()
    }
    const timer = setTimeout(() => {
      onError(new Error(summary(state, "Timed out starting microphone recording")))
    }, 5000)

    state.proc.stderr?.on("data", onData)
    state.proc.once("error", onError)
    state.proc.once("exit", onExit)
  }).catch(async (err: unknown) => {
    if (captureState.active === state) captureState.active = undefined
    await stopProcess(state)
    await removeFile(state.file)
    throw err
  })
}

export function requireActive(requestId: string): Recording {
  const state = captureState.active
  if (!state || state.requestId !== requestId) throw new Error("No active speech recording")
  return state
}

export async function removeFile(file: string): Promise<void> {
  await unlink(file).catch((err: unknown) => {
    console.warn("[aks-copilot New] Failed to remove speech recording", err)
  })
}
