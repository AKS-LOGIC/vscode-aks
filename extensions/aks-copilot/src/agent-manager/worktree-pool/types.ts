import type { SimpleGit } from "simple-git"
import * as path from "path"



export const METADATA_FILE = "aks-copilot-agent-manager-metadata.json"
/** Maximum commits between a slot base and the requested base for a delta claim. */
export const MAX_DELTA = 50

export interface PoolStart {
  ref: string
  branch: string
  remote?: string
}

export interface PoolDeps {
  root: string
  dir: string
  /** Target slot count. A function is read live so a settings change applies without a restart. */
  poolSize: number | (() => number)
  log: (msg: string) => void
  client: (cwd: string) => SimpleGit
  lock: <T>(fn: () => Promise<T>) => Promise<T>
  /** Resolve the git directory for a worktree so pool metadata can be written. */
  gitdir: (wtPath: string) => Promise<string | undefined>
  /** Cache-aware start point resolution. Must not force a fresh network fetch. */
  start: (base?: string) => Promise<PoolStart>
}

export interface PoolSlot {
  path: string
  baseRef: string
  baseOid: string
  ready: Promise<string>
  refreshed: boolean
}

export interface PoolMeta {
  pooled?: boolean
  owner?: number
  baseRef?: string
  baseOid?: string
}