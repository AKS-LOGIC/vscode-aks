import type { ApplyConflict, ExecOptions, ExecResult, ExecBufferResult } from "./types"
import { spawn } from "../../util/process"
import { nonInteractiveEnv } from "./support"
import { parseWorktreeList, normalizePath, parseForEachRefOutput, buildBranchList, type BranchListItem } from "../git-import"
import type { Semaphore } from "../semaphore"
import type { GitExecutable } from "../../util/git-executable"
import { GitOpsCache } from "./cache"

const DEFAULT_BRANCH_CACHE_TTL_MS = 10 * 60_000

export abstract class GitOpsRuntime extends GitOpsCache {

  protected readonly controller = new AbortController()
  protected runGit!: (args: string[], cwd: string) => Promise<string>
  protected injected!: boolean
  protected semaphore!: Semaphore | undefined
  protected executableCache: Promise<string> | undefined
  protected binary!: GitExecutable
  protected log!: (...args: unknown[]) => void
  protected constructor() { super() }



  protected raw(args: string[], cwd: string): Promise<string> {
    const signal = this.controller.signal
    if (signal.aborted) return Promise.reject(new Error("GitOps disposed"))
    return this.executable().then(() => {
      if (signal.aborted) throw new Error("GitOps disposed")
      const invoke = () => {
        const pending = this.runGit(args, cwd)
        if (!this.injected) return pending
        return new Promise<string>((resolve, reject) => {
          const onAbort = () => reject(new Error("GitOps disposed"))
          signal.addEventListener("abort", onAbort, { once: true })
          pending.then(
            (value) => {
              signal.removeEventListener("abort", onAbort)
              resolve(value)
            },
            (err) => {
              signal.removeEventListener("abort", onAbort)
              reject(err)
            },
          )
        })
      }
      return this.semaphore ? this.semaphore.run(invoke) : invoke()
    })
  }

  protected async exec(args: string[], cwd: string, options?: ExecOptions): Promise<ExecResult> {
    const result = await this.execBuffer(args, cwd, options)
    return { code: result.code, stdout: result.stdout.toString("utf8"), stderr: result.stderr }
  }

  protected async execBuffer(args: string[], cwd: string, options?: ExecOptions): Promise<ExecBufferResult> {
    if (this.controller.signal.aborted || options?.signal?.aborted) {
      return { code: 1, stdout: Buffer.alloc(0), stderr: "GitOps disposed" }
    }
    const cmd = await this.executable(options?.signal).catch(() => undefined)
    if (!cmd || this.controller.signal.aborted || options?.signal?.aborted) {
      return { code: 1, stdout: Buffer.alloc(0), stderr: "GitOps disposed" }
    }
    const invoke = () => this.invoke(cmd, args, cwd, options)
    return this.semaphore ? this.semaphore.run(invoke, options?.signal, options?.priority) : invoke()
  }

  protected executable(cancel?: AbortSignal): Promise<string> {
    const signal = this.controller.signal
    if (signal.aborted || cancel?.aborted) return Promise.reject(new Error("GitOps disposed"))

    return new Promise<string>((resolve, reject) => {
      const clear = () => {
        signal.removeEventListener("abort", abort)
        cancel?.removeEventListener("abort", abort)
      }
      const abort = () => {
        clear()
        reject(new Error("GitOps disposed"))
      }
      signal.addEventListener("abort", abort, { once: true })
      cancel?.addEventListener("abort", abort, { once: true })
      const cache = (this.executableCache ??= Promise.resolve().then(() => this.binary()))
      cache.then(
        (value) => {
          clear()
          resolve(value)
        },
        (err) => {
          clear()
          if (this.executableCache === cache) this.executableCache = undefined
          reject(err)
        },
      )
    })
  }

  protected invoke(cmd: string, args: string[], cwd: string, options?: ExecOptions): Promise<ExecBufferResult> {
    if (this.controller.signal.aborted || options?.signal?.aborted) {
      return Promise.resolve({ code: 1, stdout: Buffer.alloc(0), stderr: "GitOps disposed" })
    }

    return new Promise<ExecBufferResult>((resolve) => {
      const child = spawn(cmd, args, {
        cwd,
        env: options?.env,
        stdio: ["pipe", "pipe", "pipe"],
      })
      const out: Buffer[] = []
      const err: Buffer[] = []
      let failure: string | undefined
      const abort = () => child.kill("SIGTERM")
      const timeout = options?.timeout
        ? setTimeout(() => {
            failure = `Git command timed out after ${options.timeout}ms`
            child.kill("SIGTERM")
          }, options.timeout)
        : undefined

      this.controller.signal.addEventListener("abort", abort, { once: true })
      options?.signal?.addEventListener("abort", abort, { once: true })
      child.stdout?.on("data", (chunk: Buffer) => out.push(chunk))
      child.stderr?.on("data", (chunk: Buffer) => err.push(chunk))

      child.on("error", (error) => {
        failure = error.message
      })
      child.on("close", (code) => {
        if (timeout) clearTimeout(timeout)
        this.controller.signal.removeEventListener("abort", abort)
        options?.signal?.removeEventListener("abort", abort)
        resolve({
          code: code ?? 1,
          stdout: Buffer.concat(out),
          stderr: failure ?? Buffer.concat(err).toString("utf8"),
        })
      })

      if (options?.stdin === undefined) return
      if (child.stdin) {
        child.stdin.end(options.stdin)
        return
      }
      failure = "stdin not available for git process"
      child.kill("SIGTERM")
    })
  }

  /**
   * Run a git command returning `{code, stdout, stderr}`. Gated by the shared
   * semaphore and respects the dispose abort signal. Never throws — commands
   * with non-zero exit codes resolve normally (nothrow semantics), making this
   * suitable for callers that need to tolerate legitimate failures (e.g.
   * `merge-base` on an orphan branch, `ls-files --error-unmatch`).
   */
  execGit(
    args: string[],
    cwd: string,
    options?: { stdin?: string; signal?: AbortSignal; priority?: boolean; env?: NodeJS.ProcessEnv },
  ): Promise<ExecResult> {
    return this.exec(args, cwd, options)
  }

  execGitBuffer(
    args: string[],
    cwd: string,
    options?: { stdin?: string; signal?: AbortSignal; priority?: boolean },
  ): Promise<ExecBufferResult> {
    return this.execBuffer(args, cwd, options)
  }

  protected parseApplyConflicts(output: string): ApplyConflict[] {
    const lines = output
      .split(/\r?\n/g)
      .map((line) => line.trim())
      .filter(Boolean)

    const seen = new Set<string>()
    const conflicts: ApplyConflict[] = []

    for (const line of lines) {
      const patchFailed = /^error:\s+patch failed:\s+(.+?):\d+$/i.exec(line)
      if (patchFailed) {
        const file = patchFailed[1]!
        const reason = "patch failed"
        const key = `${file}:${reason}`
        if (seen.has(key)) continue
        seen.add(key)
        conflicts.push({ file, reason })
        continue
      }

      const fileReason =
        /^error:\s+(.+?):\s+(does not match index|patch does not apply|cannot read the current contents.*)$/i.exec(line)
      if (fileReason) {
        const file = fileReason[1]!
        const reason = fileReason[2]!
        const key = `${file}:${reason}`
        if (seen.has(key)) continue
        seen.add(key)
        conflicts.push({ file, reason })
        continue
      }
    }

    if (conflicts.length > 0) return conflicts
    const first = lines[0]
    if (first) return [{ reason: first }]
    return [{ reason: "Patch does not apply cleanly" }]
  }

  /** Return the name of the currently checked-out branch, or `"HEAD"` if detached. */
  async currentBranch(cwd: string): Promise<string> {
    return this.raw(["rev-parse", "--abbrev-ref", "HEAD"], cwd).catch(() => "")
  }

  async root(cwd: string): Promise<string | undefined> {
    return this.raw(["rev-parse", "--show-toplevel"], cwd).catch(() => undefined)
  }

  /**
   * Resolve the remote name for a branch. Checks (in order):
   * 1. The configured upstream's remote (e.g. upstream from `upstream/main`)
   * 2. `branch.<name>.remote` config
   * 3. Falls back to `origin`
   */
  async resolveRemote(cwd: string, branch?: string): Promise<string> {
    const cacheKey = `remote:${cwd}:${branch}`
    const cached = this.getCached(cacheKey)
    if (cached) return cached

    const upstream = await this.raw(["rev-parse", "--abbrev-ref", "--symbolic-full-name", "@{upstream}"], cwd).catch(
      () => "",
    )
    if (upstream.includes("/")) {
      const result = upstream.split("/")[0]
      this.setCached(cacheKey, result)
      return result
    }

    const name = branch || (await this.raw(["branch", "--show-current"], cwd).catch(() => ""))
    if (name) {
      const configured = await this.raw(["config", `branch.${name}.remote`], cwd).catch(() => "")
      if (configured) {
        this.setCached(cacheKey, configured)
        return configured
      }
    }

    const result = "origin"
    this.setCached(cacheKey, result)
    return result
  }

  /** Resolve the upstream tracking ref for `branch`, or `undefined` if none is set. Note: the `@{upstream}` check uses the current HEAD, not `branch`. */
  async resolveTrackingBranch(cwd: string, branch: string): Promise<string | undefined> {
    const cacheKey = `tracking:${cwd}:${branch}`
    const cached = this.getCached(cacheKey)
    if (cached !== undefined) return cached === "" ? undefined : cached

    const upstream = await this.raw(["rev-parse", "--abbrev-ref", "@{upstream}"], cwd).catch(() => "")
    if (upstream) {
      this.setCached(cacheKey, upstream)
      return upstream
    }

    const remote = await this.resolveRemote(cwd, branch)
    const ref = `${remote}/${branch}`
    const resolved = await this.raw(["rev-parse", "--verify", ref], cwd).catch(() => "")
    if (resolved) {
      this.setCached(cacheKey, ref)
      return ref
    }

    this.setCached(cacheKey, "")
    return undefined
  }

  /** Resolve the repo's default branch from the remote, then local <remote>/HEAD. */
  async resolveDefaultBranch(cwd: string, branch?: string): Promise<string | undefined> {
    const remote = await this.resolveRemote(cwd, branch)
    const cacheKey = `default-branch:${cwd}:${remote}`
    const cached = this.getCached(cacheKey)
    if (cached !== undefined) return cached === "" ? undefined : cached

    const advertised = await this.remoteHead(cwd, remote)
    const match = advertised.match(/^ref:\s+refs\/heads\/(.+)\s+HEAD$/m)
    const current = match?.[1] ? `${remote}/${match[1]}` : undefined
    const local = current
      ? ""
      : await this.raw(["symbolic-ref", "--short", `refs/remotes/${remote}/HEAD`], cwd).catch(() => "")
    const result = current || local || undefined
    this.setCached(cacheKey, result ?? "", DEFAULT_BRANCH_CACHE_TTL_MS)
    return result
  }

  protected async remoteHead(cwd: string, remote: string): Promise<string> {
    const args = ["ls-remote", "--symref", remote, "HEAD"]
    if (this.injected) return this.raw(args, cwd).catch(() => "")

    const result = await this.exec(args, cwd, { env: nonInteractiveEnv(), timeout: 5000 })
    return result.code === 0 ? result.stdout.trim() : ""
  }

  /**
   * List local branches and `origin/*` remotes sorted by last commit date,
   * with the resolved default branch flagged. Mirrors WorktreeManager's
   * `listBranches` shape but takes `cwd` per call so it works outside the
   * worktree context (e.g. for the diff viewer's base branch picker).
   */
  async listBranches(cwd: string): Promise<{ branches: BranchListItem[]; defaultBranch: string }> {
    const def = (await this.resolveDefaultBranch(cwd)) ?? ""
    const raw = await this.raw(
      [
        "for-each-ref",
        "--sort=-committerdate",
        "--format=%(refname)\t%(committerdate:iso-strict)",
        "refs/heads/",
        "refs/remotes/origin/",
      ],
      cwd,
    ).catch((err) => {
      this.log("listBranches: for-each-ref failed", err instanceof Error ? err.message : String(err))
      return ""
    })
    const { locals, remotes, dates } = parseForEachRefOutput(raw)
    return { branches: buildBranchList(locals, remotes, dates, def), defaultBranch: def }
  }

  /** Return the set of worktree paths for the repo, excluding bare entries. */
  async listWorktreePaths(cwd: string): Promise<Map<string, string>> {
    const raw = await this.raw(["worktree", "list", "--porcelain"], cwd)
    const result = new Map<string, string>()
    for (const entry of parseWorktreeList(raw)) {
      if (entry.bare) continue
      result.set(normalizePath(entry.path), entry.branch)
    }
    return result
  }}
