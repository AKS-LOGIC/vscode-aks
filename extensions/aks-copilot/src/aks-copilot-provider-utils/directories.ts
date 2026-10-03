/**
 * Directory and settings-path resolution helpers shared across the provider.
 */
import * as path from "path"

export function buildSettingPath(key: string): { section: string; leaf: string } {
  const parts = key.split(".")
  const section = parts.slice(0, -1).join(".")
  const leaf = parts[parts.length - 1]!
  return { section, leaf }
}

export function resolveWorkspaceDirectory(input: {
  sessionID?: string
  sessionDirectories: Map<string, string>
  workspaceDirectory: string
}) {
  if (!input.sessionID) return input.workspaceDirectory

  const dir = input.sessionDirectories.get(input.sessionID)
  if (dir) return dir

  return input.workspaceDirectory
}

export function resolveContextDirectory(input: {
  currentSessionID?: string
  contextSessionID?: string
  sessionDirectories: Map<string, string>
  workspaceDirectory: string
  forceWorkspaceRoot?: boolean
}) {
  if (input.forceWorkspaceRoot) return input.workspaceDirectory

  return resolveWorkspaceDirectory({
    sessionID: input.currentSessionID ?? input.contextSessionID,
    sessionDirectories: input.sessionDirectories,
    workspaceDirectory: input.workspaceDirectory,
  })
}

export function resolveNewSessionDirectory(input: {
  sessionID?: string
  currentSessionID?: string
  contextSessionID?: string
  agentManagerContext?: string
  contextDirectory?: string
  sessionDirectories: Map<string, string>
  workspaceDirectory: string
}) {
  if (input.sessionID) {
    return resolveWorkspaceDirectory({
      sessionID: input.sessionID,
      sessionDirectories: input.sessionDirectories,
      workspaceDirectory: input.workspaceDirectory,
    })
  }

  if (input.contextDirectory) return input.contextDirectory

  return resolveContextDirectory({
    currentSessionID: input.currentSessionID,
    contextSessionID: input.contextSessionID,
    sessionDirectories: input.sessionDirectories,
    workspaceDirectory: input.workspaceDirectory,
    forceWorkspaceRoot: input.agentManagerContext === "local",
  })
}

export function sameDirectory(a: string, b: string): boolean {
  if (!a || !b) return false

  const left = path.resolve(a)
  const right = path.resolve(b)
  if (path.relative(left, right) === "") return true

  if (process.platform !== "win32") return false
  return path.relative(left.toLowerCase(), right.toLowerCase()) === ""
}
