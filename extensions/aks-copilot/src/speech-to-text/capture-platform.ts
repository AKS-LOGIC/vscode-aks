import { existsSync } from "fs"
import * as path from "path"
import { exec } from "../util/process"

export type Args = {
  pipe?: string[]
  input: string[]
}

export const macScript = `
ObjC.import("AVFoundation")
ObjC.import("Foundation")
function run(args) {
  const settings = $.NSMutableDictionary.alloc.init
  settings.setObjectForKey($.NSNumber.numberWithUnsignedInt(1633772320), $.AVFormatIDKey)
  settings.setObjectForKey($.NSNumber.numberWithDouble(16000), $.AVSampleRateKey)
  settings.setObjectForKey($.NSNumber.numberWithInt(1), $.AVNumberOfChannelsKey)
  settings.setObjectForKey($.NSNumber.numberWithInt(24000), $.AVEncoderBitRateKey)
  const error = Ref()
  const url = $.NSURL.fileURLWithPath(args[0])
  const recorder = $.AVAudioRecorder.alloc.initWithURLSettingsError(url, settings, error)
  if (!recorder || !recorder.prepareToRecord || !recorder.record) {
    const description = error[0] && error[0].localizedDescription
    throw new Error(description ? description.js : "Could not start recording")
  }
  console.log("ready")
  $.NSFileHandle.fileHandleWithStandardInput.readDataToEndOfFile
  recorder.stop
}`

export function useMacCapture(platform: NodeJS.Platform, env: NodeJS.ProcessEnv): boolean {
  return platform === "darwin" && !env.KILO_FFMPEG_PATH && !env.FFMPEG_PATH
}

export function macCaptureArgs(file: string): string[] {
  return ["-l", "JavaScript", "-e", macScript, file]
}

export function ffmpegCaptureArgs(input: string[], file: string): string[] {
  return ["-y", ...input, "-c:a", "aac", "-b:a", "24k", "-ar", "16000", "-ac", "1", "-movflags", "+faststart", file]
}

export function ffmpegPipeArgs(file: string): string[] {
  return [
    "-y",
    "-f",
    "s16le",
    "-ar",
    "16000",
    "-ac",
    "1",
    "-i",
    "pipe:0",
    "-c:a",
    "aac",
    "-b:a",
    "24k",
    "-ar",
    "16000",
    "-ac",
    "1",
    "-movflags",
    "+faststart",
    file,
  ]
}

let ffmpeg: Promise<string> | undefined

export async function resolveFFmpeg(): Promise<string> {
  const cached = ffmpeg
  if (cached) {
    const bin = await cached
    if (!path.isAbsolute(bin) || existsSync(bin)) return bin
  }

  const task = findFFmpeg()
  ffmpeg = task
  try {
    return await task
  } catch (err) {
    if (ffmpeg === task) ffmpeg = undefined
    throw err
  }
}

async function findFFmpeg(): Promise<string> {
  const paths = [
    process.env.KILO_FFMPEG_PATH,
    process.env.FFMPEG_PATH,
    ...platformPaths(),
    "ffmpeg",
  ].filter(Boolean)

  for (const bin of paths) {
    if (!bin) continue
    if (path.isAbsolute(bin) && !existsSync(bin)) continue
    try {
      await exec(bin, ["-version"], { timeout: 3000 })
      return bin
    } catch (err) {
      console.warn(`[aks-copilot New] FFmpeg candidate failed: ${bin}`, err)
    }
  }

  throw new Error("Speech input needs FFmpeg on PATH. Install it (e.g. `sudo pacman -S ffmpeg`) or set KILO_FFMPEG_PATH.")
}

function platformPaths(): string[] {
  if (process.platform === "darwin")
    return ["/opt/homebrew/bin/ffmpeg", "/usr/local/bin/ffmpeg", "/opt/local/bin/ffmpeg"]
  if (process.platform === "win32") {
    return [
      "C:\\ffmpeg\\bin\\ffmpeg.exe",
      process.env.ProgramFiles ? path.join(process.env.ProgramFiles, "ffmpeg", "bin", "ffmpeg.exe") : undefined,
      process.env["ProgramFiles(x86)"]
        ? path.join(process.env["ProgramFiles(x86)"], "ffmpeg", "bin", "ffmpeg.exe")
        : undefined,
      process.env.USERPROFILE
        ? path.join(process.env.USERPROFILE, "scoop", "apps", "ffmpeg", "current", "bin", "ffmpeg.exe")
        : undefined,
      "C:\\ProgramData\\chocolatey\\bin\\ffmpeg.exe",
    ].filter((item): item is string => !!item)
  }
  return ["/usr/bin/ffmpeg", "/usr/local/bin/ffmpeg", "/snap/bin/ffmpeg", "/home/linuxbrew/.linuxbrew/bin/ffmpeg"]
}

export async function inputArgSets(bin: string): Promise<Args[]> {
  if (process.platform === "darwin") return [{ input: ["-f", "avfoundation", "-i", ":default"] }]
  if (process.platform === "linux") {
    const device = process.env.KILO_FFMPEG_AUDIO_DEVICE
    if (device)
      return [
        { pipe: ["--target", device, "--format", "s16", "--rate", "16000", "--channels", "1", "-"], input: [] },
        { input: ["-f", "pulse", "-i", device] },
        { input: ["-f", "alsa", "-i", device] },
      ]
    return [
      { pipe: ["--format", "s16", "--rate", "16000", "--channels", "1", "-"], input: [] },
      { input: ["-f", "pulse", "-i", "default"] },
      { input: ["-f", "alsa", "-i", "default"] },
    ]
  }
  if (process.platform === "win32") return await windowsInputArgSets(bin)
  return []
}

async function windowsInputArgSets(bin: string): Promise<Args[]> {
  const configured = process.env.KILO_FFMPEG_AUDIO_DEVICE
  if (configured) return [{ input: ["-f", "dshow", "-i", `audio=${configured}`] }]

  const devices = await listDshowAudioDevices(bin)
  if (devices.length === 0) throw new Error("No Windows audio input devices found for speech input")
  return devices.map((device) => ({ input: ["-f", "dshow", "-i", `audio=${device}`] }))
}

async function listDshowAudioDevices(bin: string): Promise<string[]> {
  const raw = await exec(bin, ["-list_devices", "true", "-f", "dshow", "-i", "dummy"], { timeout: 5000 })
    .then((result) => `${result.stdout}\n${result.stderr}`)
    .catch((err: unknown) => processOutput(err))
  return parseDshowAudioDevices(raw)
}

export function parseDshowAudioDevices(raw: string): string[] {
  const devices = new Set<string>()
  const state = { audio: false }
  const legacy = /"([^"]+)"\s+\(audio\)/
  const quoted = /"([^"]+)"/
  const section = (line: string) => /DirectShow audio devices/i.test(line)
  const other = (line: string) => /DirectShow (video|external) devices/i.test(line)
  const alt = (line: string) => /\]\s+Alternative name\s+"/i.test(line)
  for (const line of raw.split(/\r?\n/)) {
    const match = legacy.exec(line)
    if (match) devices.add(match[1]!)

    if (section(line)) {
      state.audio = true
      continue
    }
    if (other(line)) {
      if (!state.audio) continue
      state.audio = false
      break
    }
    if (!state.audio || alt(line)) continue
    const found = quoted.exec(line)
    if (found) devices.add(found[1]!)
  }
  return [...devices]
}

function processOutput(err: unknown): string {
  if (!err || typeof err !== "object") return ""
  const result = err as { stdout?: unknown; stderr?: unknown }
  return `${typeof result.stdout === "string" ? result.stdout : ""}\n${typeof result.stderr === "string" ? result.stderr : ""}`
}

export function cleanOutput(raw: string): string {
  const lines = raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .filter((line) => !/^(ffmpeg version|built with|configuration:|lib[a-z]+\s+\d)/i.test(line))
  return lines.join("\n").trim()
}
