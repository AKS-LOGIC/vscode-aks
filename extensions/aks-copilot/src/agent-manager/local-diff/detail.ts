import type { GitOps } from "../GitOps"
import { check, fileSize, MAX_DETAIL_BYTES, readAfter, summarize, type Meta } from "../local-diff-batch"
import { resolveInside } from "../../diff/shared/path"
import { classifyGenerated, generatedLike, gitGeneratedFiles } from "../../diff/shared/git-attributes"
import { measure } from "../git-stats-snapshot"
import { ancestor, counts, numstat, statStamp, statusFromCode } from "./core"
import { imageMime, loadImage, readImageFile } from "../../diff/shared/image"
import * as fs from "fs/promises"
import type { Status, Log } from "./core"
import type { WorktreeDiffEntry } from "../types"



export async function detailReads(git: GitOps, dir: string, anc: string, meta: Meta, signal?: AbortSignal) {
  return Promise.all([
    readBefore(git, dir, anc, meta.file, meta.status, signal),
    readAfter(dir, meta.file, meta.status),
    meta.tracked ? unifiedPatch(git, dir, anc, meta.file, signal) : Promise.resolve(""),
  ])
}

export async function sizes(git: GitOps, dir: string, anc: string, meta: Meta, signal?: AbortSignal) {
  return Promise.all([
    meta.status === "added" ? 0 : blobSize(git, dir, anc, meta.file, signal),
    meta.status === "deleted" ? 0 : fileSize(dir, meta.file),
  ])
}

export async function detailMeta(
  git: GitOps,
  dir: string,
  anc: string,
  file: string,
  signal?: AbortSignal,
): Promise<Meta | undefined> {
  const full = resolveInside(dir, file)
  if (!full) return undefined
  const configured = await gitGeneratedFiles(git, dir, [file], { signal })
  const tracked = await git.execGit(["ls-files", "--error-unmatch", "--", file], dir, { signal, priority: true })
  check(signal)
  if (tracked.code !== 0) {
    const untracked = await git.execGit(["ls-files", "--others", "--exclude-standard", "--", file], dir, {
      signal,
      priority: true,
    })
    check(signal)
    if (untracked.code !== 0 || !untracked.stdout.split("\n").includes(file)) return undefined
    const value = await measure(full)
    if (!value) return undefined
    return {
      file,
      additions: value.count,
      deletions: 0,
      status: "added",
      tracked: false,
      generatedLike: classifyGenerated(file, configured),
      binary: value.binary,
      stamp: value.stamp,
    }
  }

  const nameStatus = await git.execGit(
    ["-c", "core.quotepath=false", "diff", "--name-status", "--no-renames", anc, "--", file],
    dir,
    { signal, priority: true },
  )
  check(signal)
  if (nameStatus.code !== 0) return undefined
  const line = nameStatus.stdout.trim().split("\n")[0]
  if (!line) return undefined
  const parts = line.split("\t")
  const code = parts[0]
  const pathPart = parts.slice(1).join("\t") || file
  if (!code) return undefined

  const counts = await numstat(git, dir, anc, file, signal)
  const stat = counts.get(file) ?? counts.get(pathPart) ?? { additions: 0, deletions: 0, binary: false }
  const status = statusFromCode(code)
  return {
    file: pathPart,
    additions: stat.additions,
    deletions: stat.deletions,
    status,
    tracked: true,
    generatedLike: classifyGenerated(pathPart, configured),
    binary: stat.binary,
    stamp:
      status === "deleted"
        ? `deleted:${anc}`
        : `${imageMime(pathPart) ? `${anc}:` : ""}${await statStamp(dir, pathPart)}`,
  }
}

export async function blobSize(git: GitOps, dir: string, anc: string, file: string, signal?: AbortSignal): Promise<number> {
  const result = await git.execGit(["cat-file", "-s", `${anc}:${file}`], dir, { signal, priority: true })
  if (result.code !== 0) throw new Error(`Could not read base blob for ${file}`)
  return parseInt(result.stdout.trim(), 10) || 0
}

export async function readBlob(
  git: GitOps,
  dir: string,
  ref: string,
  file: string,
  signal?: AbortSignal,
): Promise<Buffer | undefined> {
  const result = await git.execGitBuffer(["show", `${ref}:${file}`], dir, { signal, priority: true })
  return result.code === 0 ? result.stdout : undefined
}

export async function readFile(dir: string, file: string): Promise<Buffer | undefined> {
  const full = resolveInside(dir, file)
  if (!full) return undefined
  const stat = await fs.lstat(full).catch(() => undefined)
  if (!stat?.isFile()) return undefined
  return readImageFile(full)
}

export async function readBefore(
  git: GitOps,
  dir: string,
  anc: string,
  file: string,
  status: Status,
  signal?: AbortSignal,
): Promise<string> {
  if (status === "added") return ""
  const result = await git.execGit(["show", `${anc}:${file}`], dir, { signal, priority: true })
  if (result.code !== 0) throw new Error(`Could not read base file for ${file}`)
  return result.stdout
}

export async function unifiedPatch(
  git: GitOps,
  dir: string,
  anc: string,
  file: string,
  signal?: AbortSignal,
): Promise<string> {
  const result = await git.execGit(
    ["-c", "core.quotepath=false", "diff", "--no-ext-diff", "--no-renames", anc, "--", file],
    dir,
    { signal, priority: true },
  )
  if (result.code !== 0) throw new Error(`Could not create diff for ${file}`)
  return result.stdout
}

export function linesOf(text: string): number {
  if (!text) return 0
  return text.endsWith("\n") ? text.split("\n").length - 1 : text.split("\n").length
}

/**
 * Single-file detail view (infrequent — opened on demand when the user clicks
 * a file in the review panel). Returns full `before`, `after`, and unified
 * patch. Returns `null` if the file cannot be resolved.
 */
export async function diffFile(
  git: GitOps,
  dir: string,
  base: string,
  file: string,
  log?: Log,
  signal?: AbortSignal,
): Promise<WorktreeDiffEntry | null> {
  check(signal)
  const anc = await ancestor(git, dir, base, log, signal)
  if (!anc) return null
  const meta = await detailMeta(git, dir, anc, file, signal)
  check(signal)
  if (!meta) return null
  return materialize(git, dir, anc, meta, log, signal)
}

export async function materialize(
  git: GitOps,
  dir: string,
  anc: string,
  meta: Meta,
  log?: Log,
  signal?: AbortSignal,
): Promise<WorktreeDiffEntry> {
  const mime = imageMime(meta.file)
  if (meta.binary && !mime) return summarize(meta)
  const [beforeBytes, afterBytes] = await sizes(git, dir, anc, meta, signal)
  if (signal?.aborted) throw new Error("Diff detail aborted")
  if (mime) {
    const image = await loadImage(
      meta.file,
      meta.status === "added"
        ? undefined
        : { bytes: beforeBytes, read: () => readBlob(git, dir, anc, meta.file, signal) },
      meta.status === "deleted" ? undefined : { bytes: afterBytes, read: () => readFile(dir, meta.file) },
    )
    if (signal?.aborted) throw new Error("Diff detail aborted")
    return { ...summarize(meta), summarized: false, image }
  }
  // Cheap size probe before materializing content — protects the extension
  // host from OOM on huge tracked files. `git cat-file -s` returns the blob
  // size without streaming its contents, and `fs.stat` is a plain syscall.
  if (beforeBytes > MAX_DETAIL_BYTES || afterBytes > MAX_DETAIL_BYTES) {
    log?.("diffFile: file too large for detail view, returning summarized entry", {
      file: meta.file,
      beforeBytes,
      afterBytes,
      cap: MAX_DETAIL_BYTES,
    })
    return summarize(meta)
  }

  const [before, after, tracked] = await detailReads(git, dir, anc, meta, signal)
  if (signal?.aborted) throw new Error("Diff detail aborted")
  const patch = meta.tracked ? tracked : buildUntrackedPatch(meta.file, after)
  const additions = meta.status === "added" && meta.additions === 0 && !meta.tracked ? linesOf(after) : meta.additions
  return {
    file: meta.file,
    patch,
    before,
    after,
    additions,
    deletions: meta.deletions,
    status: meta.status,
    tracked: meta.tracked,
    generatedLike: meta.generatedLike,
    summarized: false,
    stamp: meta.stamp,
  }
}

/** Synthesize a unified-diff patch for an untracked (new) file. `git diff`
 *  only covers tracked paths, so we render the "everything added" patch
 *  ourselves. Format matches `git diff --no-index /dev/null <file>`. */
export function buildUntrackedPatch(file: string, content: string): string {
  if (!content) {
    return `diff --git a/${file} b/${file}\nnew file mode 100644\n--- /dev/null\n+++ b/${file}\n`
  }
  const lines = content.split("\n")
  const trailing = content.endsWith("\n")
  const body = trailing ? lines.slice(0, -1) : lines
  const header =
    `diff --git a/${file} b/${file}\n` +
    `new file mode 100644\n` +
    `--- /dev/null\n` +
    `+++ b/${file}\n` +
    `@@ -0,0 +1,${body.length} @@\n`
  const hunk = body.map((line) => `+${line}`).join("\n")
  return header + hunk + (trailing ? "\n" : "\n\\ No newline at end of file\n")
}