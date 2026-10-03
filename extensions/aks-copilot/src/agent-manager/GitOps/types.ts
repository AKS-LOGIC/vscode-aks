import type { Semaphore } from "../semaphore"
import type { GitExecutable } from "../../util/git-executable"



export interface GitOpsOptions {
  log: (...args: unknown[]) => void
  /** Override git command execution for testing. */
  runGit?: (args: string[], cwd: string) => Promise<string>
  /** Shared concurrency gate for child process spawning. */
  semaphore?: Semaphore
  /** Validated Git executable shared by Agent Manager operations. */
  binary?: GitExecutable | string
}

export interface ApplyConflict {
  file?: string
  reason: string
}

export interface ApplyCheckResult {
  ok: boolean
  conflicts: ApplyConflict[]
  message: string
}

export interface ApplyPatchResult {
  ok: boolean
  conflicts: ApplyConflict[]
  message: string
}

export interface ExecOptions {
  env?: NodeJS.ProcessEnv
  stdin?: string
  timeout?: number
  signal?: AbortSignal
  priority?: boolean
}

export interface ExecResult {
  code: number
  stdout: string
  stderr: string
}

export interface ExecBufferResult {
  code: number
  stdout: Buffer
  stderr: string
}