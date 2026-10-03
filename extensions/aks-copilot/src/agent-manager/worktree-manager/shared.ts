import * as fs from "fs"
import { sanitizeBranchName } from "../branch-name"
import { createHash } from "crypto"



export const TEMP_PREFIX = ".aks-copilot-delete-"
export const RM_OPTS: fs.RmOptions = { recursive: true, force: true, maxRetries: 3, retryDelay: 200 }
export const NO_COMMITS_MESSAGE = "This repository has no commits yet. Create an initial commit before using worktrees."

export function directory(branch: string): string {
  // Keep ordinary directory names, but isolate refs that need filesystem escaping.
  if (
    /^[a-zA-Z0-9_-][a-zA-Z0-9._-]{0,99}$/.test(branch) &&
    !/^(con|prn|aux|nul|com[0-9]|lpt[0-9])(\.|$)/i.test(branch)
  ) {
    return branch
  }
  // Hash the original ref to distinguish names that produce the same shortened slug.
  const slug = sanitizeBranchName(branch) || "branch"
  const hash = createHash("sha256").update(branch).digest("hex").slice(0, 16)
  return `${slug}-${hash}`
}

/**
 * Backward compat: split a possibly-prefixed branch like "origin/main" into
 * `{ branch: "main", remote: "origin" }`. If no slash is found, returns bare branch.
 */
export function stripRemotePrefix(ref: string): { branch: string; remote?: string } {
  const idx = ref.indexOf("/")
  if (idx > 0) return { branch: ref.slice(idx + 1), remote: ref.slice(0, idx) }
  return { branch: ref }
}

export const SESSION_ID_FILE = "session-id"
export const METADATA_FILE = "metadata.json"
export const GIT_METADATA_FILE = "aks-copilot-agent-manager-metadata.json"

export const locks = new Map<string, Promise<void>>()
export const fetchCache = new Map<string, number>()
export const FETCH_CACHE_TTL = 60_000
export const LFS_PROBE_TTL = 300_000
