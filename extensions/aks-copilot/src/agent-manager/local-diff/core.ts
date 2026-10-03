import { check, type Meta } from "../local-diff-batch"
import type { GitOps } from "../GitOps"
import { resolveInside } from "../../diff/shared/path"
import * as fs from "fs/promises"
import { classifyGenerated, generatedLike, gitGeneratedFiles } from "../../diff/shared/git-attributes"
import { imageMime } from "../../diff/shared/image"
import { measure } from "../git-stats-snapshot"



const MAX_SUMMARY_FILES = 32
const BASE_CANDIDATES = ["main", "master", "dev", "develop"]

export type Status = Meta["status"]

export type Log = (...args: unknown[]) => void

export async function resolveBase(git: GitOps, dir: string, base: string, signal?: AbortSignal): Promise<string> {
  // If the caller gave an explicit base, honor it. Return it as-is so merge-base
  // fails loudly on a stale/misspelled ref instead of silently diffing against
  // an unrelated candidate branch.
  if (base && base !== "HEAD") return base
  for (const name of BASE_CANDIDATES) {
    const ok = await git.execGit(["rev-parse", "--verify", "--quiet", `refs/heads/${name}`], dir, {
      signal,
      priority: true,
    })
    check(signal)
    if (ok.code === 0) return name
  }
  return "HEAD"
}

export async function ancestor(
  git: GitOps,
  dir: string,
  base: string,
  log?: Log,
  signal?: AbortSignal,
): Promise<string | undefined> {
  const resolvedBase = await resolveBase(git, dir, base, signal)
  check(signal)
  const result = await git.execGit(["merge-base", "HEAD", resolvedBase], dir, { signal, priority: true })
  check(signal)
  if (result.code !== 0) {
    log?.("git merge-base failed", { code: result.code, stderr: result.stderr.trim(), dir, base, resolvedBase })
    return undefined
  }
  return result.stdout.trim()
}

export function counts(value: string) {
  const result = new Map<string, { additions: number; deletions: number; binary: boolean }>()
  for (const line of value.trim().split("\n")) {
    if (!line || line.startsWith(":")) continue
    const parts = line.split("\t")
    const add = parts[0]
    const del = parts[1]
    const file = parts.slice(2).join("\t")
    if (!file) continue
    result.set(file, {
      additions: add === "-" ? 0 : parseInt(add || "0", 10) || 0,
      deletions: del === "-" ? 0 : parseInt(del || "0", 10) || 0,
      binary: add === "-" || del === "-",
    })
  }
  return result
}

export async function numstat(git: GitOps, dir: string, base: string, file?: string, signal?: AbortSignal) {
  const args = ["-c", "core.quotepath=false", "diff", "--numstat", "--no-renames", base]
  if (file) args.push("--", file)
  const result = await git.execGit(args, dir, { signal, priority: true })
  check(signal)
  return counts(result.code === 0 ? result.stdout : "")
}

export async function statStamp(dir: string, file: string): Promise<string> {
  const full = resolveInside(dir, file)
  if (!full) return `missing:${file}`
  const stat = await fs.lstat(full).catch(() => undefined)
  if (!stat) return `missing:${file}`
  return `${stat.size}:${stat.mtimeMs}:${stat.ctimeMs}:${stat.ino ?? 0}`
}

export function statusFromCode(code: string): Status {
  if (code === "A") return "added"
  if (code === "D") return "deleted"
  return "modified"
}

export async function list(git: GitOps, dir: string, anc: string, log?: Log): Promise<Meta[]> {
  const markGenerated = async (entries: Meta[]) => {
    const configured = await gitGeneratedFiles(
      git,
      dir,
      entries.map((entry) => entry.file),
    )
    return entries.map((entry) => ({
      ...entry,
      generatedLike: classifyGenerated(entry.file, configured),
    }))
  }

  const [tracked, untracked] = await Promise.all([
    git.execGit(["-c", "core.quotepath=false", "diff", "--raw", "--numstat", "--no-renames", anc], dir, {
      priority: true,
    }),
    git.execGit(["ls-files", "--others", "--exclude-standard"], dir, { priority: true }),
  ])
  if (tracked.code !== 0) {
    log?.("git diff --raw --numstat failed", { code: tracked.code, stderr: tracked.stderr.trim() })
    return []
  }

  const result: Meta[] = []
  const seen = new Set<string>()
  const stats = counts(tracked.stdout)
  const lines = tracked.stdout
    .trim()
    .split("\n")
    .filter((line) => line.startsWith(":"))

  for (let index = 0; index < lines.length; index += MAX_SUMMARY_FILES) {
    const entries = await Promise.all(
      lines.slice(index, index + MAX_SUMMARY_FILES).map(async (line): Promise<Meta | undefined> => {
        const parts = line.split("\t")
        const code = parts[0]?.split(" ").at(-1)
        const file = parts.slice(1).join("\t")
        if (!file || !code) return undefined
        seen.add(file)
        const status = statusFromCode(code)
        const stat = stats.get(file) ?? { additions: 0, deletions: 0, binary: false }
        return {
          file,
          additions: stat.additions,
          deletions: stat.deletions,
          status,
          tracked: true,
          generatedLike: generatedLike(file),
          binary: stat.binary,
          stamp:
            status === "deleted"
              ? `deleted:${anc}`
              : `${imageMime(file) ? `${anc}:` : ""}${await statStamp(dir, file)}`,
        }
      }),
    )
    for (const entry of entries) {
      if (entry) result.push(entry)
    }
  }

  if (untracked.code !== 0) {
    log?.("git ls-files --others failed", { code: untracked.code, stderr: untracked.stderr.trim() })
    return markGenerated(result)
  }

  const files = untracked.stdout.trim()
  if (!files) return markGenerated(result)
  const paths = files.split("\n").filter((file) => file && !seen.has(file))

  for (let index = 0; index < paths.length; index += MAX_SUMMARY_FILES) {
    const entries = await Promise.all(
      paths.slice(index, index + MAX_SUMMARY_FILES).map(async (file): Promise<Meta | undefined> => {
        const full = resolveInside(dir, file)
        if (!full) return undefined
        const value = await measure(full)
        if (!value) return undefined
        return {
          file,
          additions: value.count,
          deletions: 0,
          status: "added",
          tracked: false,
          generatedLike: generatedLike(file),
          binary: value.binary,
          stamp: value.stamp,
        }
      }),
    )
    for (const entry of entries) {
      if (entry) result.push(entry)
    }
  }

  return markGenerated(result)
}