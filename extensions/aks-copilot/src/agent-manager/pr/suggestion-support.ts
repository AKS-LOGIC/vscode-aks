import { createHash } from "node:crypto"
import * as fs from "node:fs"
import * as path from "node:path"
import { exec } from "../../util/process"
import { Marked } from "marked"
import type { PRTarget } from "../../shared/pr-comment-actions"
import type { PRReviewHost } from "./review-context"

export const limit = 1024 * 1024

export function hash(text: string) {
  return createHash("sha256").update(text).digest("hex")
}

export function require(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message)
}

export function route(message: Record<string, unknown>): PRTarget & { requestId: string } {
  require(typeof message.worktreeId === "string" && typeof message.requestId === "string", "Invalid request route")
  require(message.projectId === undefined || typeof message.projectId === "string", "Invalid project")
  require(Number.isSafeInteger(message.prNumber) && typeof message.prUrl === "string", "Invalid pull request")
  return {
    projectId: message.projectId as string | undefined,
    worktreeId: message.worktreeId,
    requestId: message.requestId,
    prNumber: message.prNumber as number,
    prUrl: message.prUrl,
  }
}

export function identity(target: PRTarget) {
  return JSON.stringify([target.projectId, target.worktreeId, target.prNumber, target.prUrl])
}

export async function git(directory: string, args: string[]) {
  return (
    await exec("git", ["--literal-pathspecs", "-C", directory, ...args], { maxBuffer: limit + 4096, timeout: 10_000 })
  ).stdout
}

export function text(buffer: Buffer) {
  require(buffer.length <= limit && !buffer.includes(0), "Binary or oversized file is not supported")
  const value = buffer.toString("utf8")
  require(Buffer.from(value).equals(buffer), "File must contain valid UTF-8")
  require(!value.replace(/\r\n/g, "").includes("\r"), "Unsupported line endings")
  require(!value.includes("\r\n") || !value.replace(/\r\n/g, "").includes("\n"), "Mixed line endings are not supported")
  return value
}

export function target(directory: string, file: string) {
  const parts = file.split("/")
  require(file.length > 0 &&
    !/[\\\x00-\x1f\x7f:]/.test(file) &&
    !path.isAbsolute(file) &&
    parts.every(
      (part) => part !== "" && !/[. ]$/.test(part) && !/^(?:\.git|git~[1-9])$/i.test(part),
    ), "Unsafe suggestion path")
  let current = directory
  for (const [index, part] of parts.entries()) {
    current = path.join(current, part)
    const stat = fs.lstatSync(current)
    require(!stat.isSymbolicLink(), "Symbolic links are not supported")
    require(index === parts.length - 1 || stat.isDirectory(), "Invalid parent directory")
  }
  require(fs.realpathSync(current) === current, "Suggestion path is not canonical")
  return current
}

export function clean(host: PRReviewHost, file: string) {
  for (const dirty of host.dirtyFiles()) {
    const canonical = fs.existsSync(dirty) ? fs.realpathSync(dirty) : path.resolve(dirty)
    require(canonical !== file, "Save the affected editor before applying a suggestion")
  }
}

export function opened<T>(file: string, run: (fd: number, stat: fs.Stats, value: string) => T, flags = fs.constants.O_RDONLY) {
  const fd = fs.openSync(file, flags | fs.constants.O_NOFOLLOW)
  try {
    const stat = fs.fstatSync(fd)
    require(stat.isFile() &&
      stat.nlink === 1 &&
      stat.size <= limit, "Target must be a small regular file without hard links")
    const value = text(fs.readFileSync(fd))
    return run(fd, stat, value)
  } finally {
    fs.closeSync(fd)
  }
}

export function lines(value: string) {
  return value.match(/[^\n]*\n|[^\n]+$/g) ?? []
}

export function anchor(node: { startLine: unknown; line: unknown; startDiffSide: unknown }) {
  require(node.startLine === null || typeof node.startLine === "number", "Missing suggestion start metadata")
  const start = node.startLine === null ? node.line : node.startLine
  const end = node.line
  require(typeof start === "number" && typeof end === "number", "Missing suggestion range")
  require(Number.isSafeInteger(start) &&
    Number.isSafeInteger(end) &&
    start > 0 &&
    end >= start, "Invalid suggestion range")
  require(node.startLine === null
    ? node.startDiffSide === null
    : node.startDiffSide === "RIGHT", "Ambiguous suggestion side")
  return { start, end }
}

export const lifetime = 120_000
export const marked = new Marked()
export const query = `query($thread: ID!) {
  node(id: $thread) { ... on PullRequestReviewThread {
    id path diffSide startDiffSide startLine line isOutdated
    pullRequest { number url headRefOid }
    comments(first: 100) { nodes { id body } }
  } }
}`
