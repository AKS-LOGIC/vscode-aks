import type { ExecFileOptionsWithStringEncoding } from "child_process"
import { execWithShellEnv } from "../shell-env"
import { execGhRead } from "../gh"
import { BUDGET, isTimeout } from "../command-budget"
import { PR_LOOKUP_TTL, BASE_JSON_FIELDS, PR_JSON_FIELDS } from "./types"
import type { PRResult } from "../pr/am-pr-types"
import { parsePRResult, related } from "../pr/am-pr-utils"
import type { PRStatusPollerOptions, RepoInfo } from "./types"
import type { Semaphore } from "../semaphore"


export abstract class PollerHttp {

  protected  semaphore!: Semaphore | undefined

  protected generation = 0
  protected rich = true
  protected prCache = new Map<string, { result: PRResult | null; expires: number }>()
  protected constructor(protected readonly options: PRStatusPollerOptions) {}



  /** Run a command through the shared concurrency gate (when configured). */
  protected shell(
    cmd: string,
    args: string[],
    options?: Omit<ExecFileOptionsWithStringEncoding, "encoding">,
  ): Promise<{ stdout: string; stderr: string }> {
    const invoke = () => execWithShellEnv(cmd, args, options)
    return this.semaphore ? this.semaphore.run(invoke) : invoke()
  }

  protected gh(
    args: string[],
    options?: Omit<ExecFileOptionsWithStringEncoding, "encoding">,
  ): Promise<{ stdout: string; stderr: string }> {
    const invoke = () => execGhRead(args, options)
    return this.semaphore ? this.semaphore.run(invoke) : invoke()
  }

  protected key(branch: string, cwd: string): string {
    return `${this.options.getWorkspaceRoot() ?? cwd}\0${branch === "HEAD" ? cwd : branch}`
  }



  protected stale(generation: number): boolean {
    return generation !== this.generation
  }

  protected async query(args: string[], cwd: string, timeout: number = BUDGET.gh): Promise<string> {
    if (this.rich) {
      try {
        return (await this.gh([...args, "--json", PR_JSON_FIELDS], { cwd, timeout })).stdout
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err)
        if (!/unknown.*field|does(?:n't| not) exist|not accessible|insufficient|forbidden/i.test(msg)) throw err
        this.rich = false
      }
    }
    return (await this.gh([...args, "--json", BASE_JSON_FIELDS], { cwd, timeout })).stdout
  }

  /** Run `gh pr view [branch] --json ...` and parse the result, or return null. */
  protected async ghPRView(
    cwd: string,
    branch?: string,
    timeout: number = BUDGET.gh,
    timeouts?: unknown[],
  ): Promise<PRResult | null> {
    try {
      const args = ["pr", "view"]
      if (branch) args.push(branch)
      return parsePRResult(await this.query(args, cwd, timeout))
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      if (msg.includes("no pull requests found") || msg.includes("Could not resolve")) return null
      // A hanging lookup is not evidence that the PR does not exist; let the next strategy answer.
      if (isTimeout(err)) {
        this.options.log(`PR lookup timed out (${branch ?? "current branch"}), trying next strategy`)
        timeouts?.push(err)
        return null
      }
      throw err
    }
  }

  /** Search for PRs containing the current HEAD SHA. Finds PRs when branch name/tracking ref don't match. */
  protected async ghPRListBySHA(cwd: string, timeouts?: unknown[]): Promise<PRResult | null> {
    try {
      const { stdout: sha } = await this.shell("git", ["rev-parse", "HEAD"], { cwd, timeout: 5_000 })
      const head = sha.trim()
      if (!head) return null

      const stdout = await this.query(
        // New branches can share HEAD with a merged PR without belonging to it.
        ["pr", "list", "--state", "open", "--search", `${head} is:pr`, "--limit", "5"],
        cwd,
      )
      const items = JSON.parse(stdout) as unknown[]
      if (!Array.isArray(items) || items.length === 0) return null

      // Only accept PRs where headRefOid matches our HEAD exactly
      for (const item of items) {
        const data = item as Record<string, unknown>
        if (data.headRefOid === head) return parsePRResult(JSON.stringify(data))
      }
      return null
    } catch (err) {
      if (isTimeout(err)) timeouts?.push(err)
      return null
    }
  }

  protected async fetchPRForBranch(branch: string, cwd: string): Promise<PRResult | null> {
    // Strategy 1: `gh pr view <branch>` — the branch is known for every Agent Manager worktree, and
    // naming it keeps gh from resolving the current branch itself. The bare form has been observed
    // hanging indefinitely in a worktree while the explicit form answers immediately, so it is no
    // longer tried first.
    // Strategy 2: bare `gh pr view` — still needed for fork PRs checked out with `gh pr checkout`,
    // where the tracking ref (refs/pull/N/head) is what identifies the PR. Short budget: this is the
    // form that hangs.
    // Strategy 3: `gh pr list --search "<sha>"` — last resort, finds PRs by HEAD commit SHA.
    //
    // A timeout in any strategy is remembered rather than swallowed. Falling through to the next
    // strategy is right — a hang is not proof the PR is missing — but so is refusing to answer once
    // they have all fallen through: `null` here reaches `empty()`, which clears the quarantine and
    // reports "no PR", so a wedged `gh` would render as a clean, PR-less worktree.
    const timeouts: unknown[] = []
    const found =
      (await this.ghPRView(cwd, branch, BUDGET.gh, timeouts)) ??
      (await this.ghPRView(cwd, undefined, BUDGET.probe, timeouts)) ??
      (await this.ghPRListBySHA(cwd, timeouts))
    if (found) return found
    const timeout = timeouts.at(0)
    if (timeout !== undefined) throw timeout
    return null
  }

  /** Return a cached PR lookup if still fresh, otherwise fetch and cache.
   *  Keyed by branch name so multiple worktrees on the same branch share
   *  the cache, and a branch switch in a worktree naturally misses. */
  protected async cachedFetchPR(branch: string, cwd: string): Promise<PRResult | null> {
    const key = this.key(branch, cwd)
    const cached = this.prCache.get(key)
    if (cached && Date.now() < cached.expires) return cached.result
    const result = await this.fetchPRForBranch(branch, cwd)
    this.prCache.set(key, { result, expires: Date.now() + PR_LOOKUP_TTL })
    return result
  }

  protected async fetchRepoInfo(cwd: string, root: string): Promise<RepoInfo> {
    const fields = "owner,name,mergeCommitAllowed,squashMergeAllowed,rebaseMergeAllowed,viewerPermission"
    const stdout = await this.gh(["repo", "view", "--json", fields], { cwd, timeout: 10_000 }).then(
      (result) => result.stdout,
      (err) => {
        const msg = err instanceof Error ? err.message : String(err)
        if (!/unknown.*field|does(?:n't| not) exist|not accessible/i.test(msg)) throw err
        return this.gh(["repo", "view", "--json", "owner,name,viewerPermission"], { cwd, timeout: 10_000 }).then(
          (result) => result.stdout,
          (fallback) => {
            const reason = fallback instanceof Error ? fallback.message : String(fallback)
            if (!/unknown.*field|does(?:n't| not) exist|not accessible/i.test(reason)) throw fallback
            return this.gh(["repo", "view", "--json", "owner,name"], { cwd, timeout: 10_000 }).then(
              (result) => result.stdout,
            )
          },
        )
      },
    )
    const data = JSON.parse(stdout) as Record<string, unknown>
    const owner = typeof data.owner === "string" ? data.owner : (data.owner as { login?: string } | undefined)?.login
    const name = typeof data.name === "string" ? data.name : undefined
    if (!owner || !name) throw new Error("GitHub repository identity is missing")
    const settings = await this.gh(["api", `repos/${owner}/${name}`], { cwd, timeout: 10_000 }).then(
      (result) => JSON.parse(result.stdout) as { allow_auto_merge?: boolean },
      (err) => {
        this.options.log("Failed to read GitHub auto-merge settings:", err)
        return { allow_auto_merge: undefined }
      },
    )
    const methods = [
      ...(data.squashMergeAllowed !== false ? (["squash"] as const) : []),
      ...(data.mergeCommitAllowed !== false ? (["merge"] as const) : []),
      ...(data.rebaseMergeAllowed !== false ? (["rebase"] as const) : []),
    ]
    return {
      owner,
      name,
      root,
      methods: methods.length > 0 ? [...methods] : ["squash"],
      autoAllowed: settings.allow_auto_merge === true,
      canWrite:
        data.viewerPermission === "WRITE" || data.viewerPermission === "MAINTAIN" || data.viewerPermission === "ADMIN",
    }
  }

  /** Drop a merged or closed PR that a recreated branch name inherited from its old branch. */
  protected async claimed(pr: PRResult | null, cwd: string): Promise<PRResult | null> {
    if (!pr) return null
    const git = (args: string[]) => this.shell("git", args, { cwd, timeout: 5_000 }).then((r) => r.stdout)
    return (await related(pr, git)) ? pr : null
  }}
