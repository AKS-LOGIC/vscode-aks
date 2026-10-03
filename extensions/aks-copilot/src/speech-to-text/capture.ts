import { readFile, stat } from "fs/promises"
import * as os from "os"
import * as path from "path"
import { spawn } from "../util/process"
import { ffmpegCaptureArgs, inputArgSets, macCaptureArgs, resolveFFmpeg, useMacCapture } from "./capture-platform"
import {
  captureState,
  createState,
  pipeProcess,
  removeFile,
  requireActive,
  stopProcess,
  summary,
  waitForStart,
  type Args,
  type Audio,
  type Input,
  type Recording,
} from "./capture-session"

export { macCaptureArgs, ffmpegCaptureArgs, ffmpegPipeArgs, useMacCapture, parseDshowAudioDevices } from "./capture-platform"
export { cleanOutput } from "./capture-platform"

export async function prewarmSpeechCapture(): Promise<void> {
  if (useMacCapture(process.platform, process.env)) return
  await resolveFFmpeg()
}

export async function startSpeechCapture(input: Input): Promise<boolean> {
  if (captureState.active || captureState.starting) throw new Error("Speech recording is already in progress")

  captureState.starting = input.requestId
  try {
    const file = path.join(os.tmpdir(), `aks-copilot-stt-${process.pid}-${Date.now()}.m4a`)
    if (useMacCapture(process.platform, process.env)) {
      const result = await startMac(file, input).catch((err: unknown) => {
        console.warn("[aks-copilot New] Native macOS speech capture failed, falling back to FFmpeg", err)
        return undefined
      })
      if (result) return !result.stopped
    }
    const bin = await resolveFFmpeg()
    const state = await startWithArgs(bin, file, input, await inputArgSets(bin))
    return !state.stopped
  } finally {
    if (captureState.starting === input.requestId) captureState.starting = undefined
  }
}

export async function stopSpeechCapture(requestId: string): Promise<Audio> {
  const state = requireActive(requestId)
  state.stopped = true
  captureState.active = undefined

  await stopProcess(state)

  const size = await stat(state.file)
    .then((info) => info.size)
    .catch((err: unknown) => {
      console.warn("[aks-copilot New] Failed to stat speech recording", err)
      return 0
    })

  if (size < 44) {
    await removeFile(state.file)
    throw new Error(summary(state, "No audio was recorded"))
  }

  const file = await readFile(state.file)
  await removeFile(state.file)
  return { data: file.toString("base64"), format: "m4a", model: state.model, language: state.language }
}

export async function cancelSpeechCapture(requestId: string): Promise<void> {
  const state = captureState.active
  if (!state || state.requestId !== requestId) return
  state.stopped = true
  captureState.active = undefined
  await stopProcess(state)
  await removeFile(state.file)
}

async function startMac(file: string, input: Input): Promise<Recording> {
  const proc = spawn("/usr/bin/osascript", macCaptureArgs(file), { stdio: ["pipe", "ignore", "pipe"] })
  const state = createState(input, file, proc)
  await waitForStart(state)
  return state
}

async function startWithArgs(bin: string, file: string, input: Input, args: Args[]): Promise<Recording> {
  const [first, ...rest] = args
  if (!first) throw new Error(`Unsupported platform for speech input: ${process.platform}`)

  const proc = first.pipe
    ? pipeProcess(first.pipe, bin, file)
    : spawn(bin, ffmpegCaptureArgs(first.input, file), {
        stdio: ["pipe", "ignore", "pipe"],
      })
  const state = createState(input, file, proc)
  try {
    await waitForStart(state)
    return state
  } catch (err) {
    if (state.stopped) return state
    if (rest.length === 0) throw err
    return startWithArgs(bin, file, input, rest)
  }
}
