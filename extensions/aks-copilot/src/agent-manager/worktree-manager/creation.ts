import type { StartPointResult, WorktreeProgressStep, CreateWorktreeResult } from "./types"
import { parsePRUrl, localBranchName, classifyPRError, validateGitRef, type PRInfo } from "../git-import"
import { BUDGET, isTimeout } from "../command-budget"
import * as path from "path"
import { directory } from "./shared"
import { WorktreeOpsBase } from "./ops"


export abstract class WorktreeCreationBase extends WorktreeOpsBase {




  async createFromPR(url: string): Promise<CreateWorktreeResult> {
    return this.withGitLock(() => this.createFromPRImpl(url))
  }

  protected async createFromPRImpl(url: string): Promise<CreateWorktreeResult> {
    await this.ensureGitAvailable()
    const parsed = parsePRUrl(url)
    if (!parsed) throw new Error("Invalid PR URL. Expected: https://github.com/owner/repo/pull/123")

    const info = await this.fetchPRInfo(parsed)
    const branch = localBranchName(info)
    const isFork = info.isCrossRepository
    const forkOwner = info.headRepositoryOwner?.login?.toLowerCase()

    const checkedOut = await this.checkedOutBranches()
    if (checkedOut.has(branch) || checkedOut.has(info.headRefName)) {
      throw new Error("This PR's branch is already checked out in another worktree")
    }

    const base = await this.resolvePRBase(info)
    await this.fetchPRBranch(info, parsed, isFork, forkOwner)

    if (isFork && forkOwner) {
      if (await this.branchExists(branch)) {
        await this.git.raw(["branch", "-D", branch])
      }
      await this.git.raw(["branch", branch, `${forkOwner}/${info.headRefName}`])
    }

    const result = await this.createWorktreeImpl({ existingBranch: branch })
    return { ...result, parentBranch: base.branch, remote: base.remote }
  }

  protected async resolvePRBase(info: PRInfo): Promise<{ branch: string; remote?: string }> {
    if (info.baseRefName === undefined) return this.resolveBaseBranch()
    validateGitRef(info.baseRefName, "base branch")
    const point = await this.resolveStartPoint(info.baseRefName, undefined, { allowFallback: false })
    return { branch: point.branch, remote: point.remote }
  }

  protected async fetchPRInfo(parsed: { owner: string; repo: string; number: number }): Promise<PRInfo> {
    try {
      const json = await this.gh(
        [
          "pr",
          "view",
          String(parsed.number),
          "--repo",
          `${parsed.owner}/${parsed.repo}`,
          "--json",
          "headRefName,baseRefName,headRepositoryOwner,isCrossRepository,title",
        ],
        BUDGET.gh,
      )
      return JSON.parse(json) as PRInfo
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error)
      // A killed process flushes no message classifyPRError can read, so without this a `gh` that
      // hung is reported as an unexplained import failure — the same defect the poller's ladder was
      // fixed for, on the path a user hits by pasting a PR url.
      if (isTimeout(error)) throw new Error("GitHub CLI (gh) did not respond in time. Try again.")
      const kind = classifyPRError(msg)
      if (kind === "not_found") throw new Error(`PR #${parsed.number} not found in ${parsed.owner}/${parsed.repo}`)
      if (kind === "gh_missing")
        throw new Error("GitHub CLI (gh) is not installed. Install it from https://cli.github.com/")
      if (kind === "gh_auth") throw new Error("Not authenticated with GitHub CLI. Run 'gh auth login' first.")
      throw new Error(`Failed to fetch PR info: ${msg}`)
    }
  }

  protected async fetchPRBranch(
    info: PRInfo,
    parsed: { owner: string; repo: string; number: number },
    isFork: boolean,
    forkOwner: string | undefined,
  ): Promise<void> {
    if (isFork && forkOwner) {
      validateGitRef(forkOwner, "fork owner")
      validateGitRef(info.headRefName, "branch name")
      const remotes = await this.git.getRemotes()
      if (!remotes.some((r) => r.name === forkOwner)) {
        await this.git.addRemote(forkOwner, `https://github.com/${forkOwner}/${parsed.repo}.git`)
      }
      await this.gitExec([
        "fetch",
        "--quiet",
        "--no-tags",
        forkOwner,
        `+refs/heads/${info.headRefName}:refs/remotes/${forkOwner}/${info.headRefName}`,
      ])
    } else {
      validateGitRef(info.headRefName, "branch name")
      const ref = `+refs/heads/${info.headRefName}:refs/remotes/origin/${info.headRefName}`
      const ok = await this.gitTry(["fetch", "--quiet", "--no-tags", "origin", ref])
      if (!ok) {
        await this.gitExec([
          "fetch",
          "origin",
          `+refs/pull/${parsed.number}/head:refs/remotes/origin/${info.headRefName}`,
        ])
      }
      if (!(await this.gitTry(["show-ref", "--verify", "--quiet", `refs/heads/${info.headRefName}`]))) {
        const start = `refs/remotes/origin/${info.headRefName}`
        await this.gitExec(["branch", info.headRefName, start])
        if (ok) {
          await this.gitExec(["config", `branch.${info.headRefName}.remote`, "origin"])
          await this.gitExec(["config", `branch.${info.headRefName}.merge`, `refs/heads/${info.headRefName}`])
        }
      }
    }
  }

  protected async createWorktreeImpl(params: {
    prompt?: string
    existingBranch?: string
    baseBranch?: string
    baseRef?: string
    branchName?: string
    onProgress?: (step: WorktreeProgressStep, message: string, detail?: string) => void
  }): Promise<CreateWorktreeResult> {
    await this.ensureGitAvailable()
    const repo = await this.git.checkIsRepo()
    if (!repo)
      throw new Error(
        "This folder is not a git repository. Initialize a repository or open a git project to use worktrees.",
      )

    const requested = params.existingBranch ?? params.branchName
    const { resolvedRemote } = await this.preflight(params, requested)
    await this.ensureGitExclude()
    await this.ensureDir()

    // Resolve start point (parent branch + remote)
    let parent: string
    let parentRemote: string | undefined
    let startPoint: StartPointResult | undefined

    if (params.existingBranch) {
      // Existing branch provided directly — only attach remote when the
      // remote tracking ref actually exists (the branch may be local-only).
      const hasRemoteRef = resolvedRemote && (await this.refExistsLocally(`${resolvedRemote}/${params.existingBranch}`))
      parent = params.existingBranch
      parentRemote = hasRemoteRef ? resolvedRemote : undefined
      startPoint = {
        ref: params.existingBranch,
        branch: params.existingBranch,
        remote: hasRemoteRef ? resolvedRemote : undefined,
        source: "local-branch",
      }
    } else {
      // Resolve best start point for new branch
      const requestedBase = params.baseBranch || (await this.defaultBranch())
      params.onProgress?.("verifying", `Resolving start point: ${requestedBase}`)

      startPoint = await this.resolveStartPoint(requestedBase, params.onProgress, {
        allowFallback: !params.baseBranch, // Only fallback if user didn't explicitly request a specific base
      })
      if (params.baseRef && !(await this.refExistsLocally(params.baseRef))) {
        throw new Error(`Could not resolve start point for ref "${params.baseRef}"`)
      }
      parent = startPoint.branch
      parentRemote = startPoint.remote
    }

    // Dereference to commit SHA to prevent upstream tracking for new branches
    const startRef = params.existingBranch ? undefined : `${params.baseRef ?? startPoint.ref}^{commit}`

    // Resolve the pool base commit alongside the branch name; both are read-only.
    const [resolved, oid] = await Promise.all([
      this.resolveBranch(params),
      startRef && this.pool.has() ? this.git.raw(["rev-parse", "--verify", startRef]).then((s) => s.trim()) : undefined,
    ])
    let branch = resolved

    const slot = oid
      ? await this.tryClaimPool(branch, oid, params.branchName === undefined, params.baseBranch)
      : undefined
    if (slot) {
      return {
        branch: slot.branch,
        path: slot.path,
        parentBranch: parent,
        remote: parentRemote,
        startPointSource: startPoint.source,
        startPointWarning: startPoint.warning,
      }
    }

    const dirName = directory(branch)
    let worktreePath = path.join(this.dir, dirName)

    worktreePath = await this.prepareWorktreePath(worktreePath, params.existingBranch)

    params.onProgress?.("creating", `Creating worktree for ${branch}...`)

    try {
      const args = params.existingBranch
        ? ["worktree", "add", worktreePath, branch]
        : ["worktree", "add", "-b", branch, worktreePath, startRef!]
      await this.runWorktreeAdd(args, worktreePath)
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error)
      if (msg.includes("already checked out")) {
        // Extract worktree path from error like "fatal: 'branch' is already checked out at '/path'"
        const match = msg.match(/already checked out at '([^']+)'/)
        const loc = match ? match[1] : "another worktree"
        throw new Error(`Branch "${branch}" is already checked out in worktree at: ${loc}`)
      }
      if (!msg.includes("already exists") || params.existingBranch) {
        throw new Error(`Failed to create worktree: ${msg}`)
      }
      // Another process may create the branch after resolveBranch checks it.
      branch = await this.resolveBranch(params)
      const retryDir = directory(branch)
      worktreePath = path.join(this.dir, retryDir)
      const retryArgs = params.existingBranch
        ? ["worktree", "add", worktreePath, branch]
        : ["worktree", "add", "-b", branch, worktreePath, startRef!]
      await this.runWorktreeAdd(retryArgs, worktreePath)
    }

    this.log(
      `Created worktree: ${worktreePath} (branch: ${branch}, base: ${parentRemote ? `${parentRemote}/` : ""}${parent})`,
    )
    return {
      branch,
      path: worktreePath,
      parentBranch: parent,
      remote: parentRemote,
      startPointSource: startPoint.source,
      startPointWarning: startPoint.warning,
    }
  }

  protected async renameBranchImpl(worktreePath: string, current: string, requested: string): Promise<string> {
    if (!this.isManagedPath(worktreePath)) throw new Error("Worktree is not managed by Agent Manager")

    const git = this.client(worktreePath)
    const actual = (await git.revparse(["--abbrev-ref", "HEAD"])).trim()
    if (actual === "HEAD" || actual !== current) throw new Error("Branch changed before automatic naming")

    const upstream = (
      await this.git.raw(["for-each-ref", "--format=%(upstream:short)", `refs/heads/${current}`])
    ).trim()
    if (upstream) throw new Error("Branch already has an upstream")

    const remotes = (await this.git.raw(["for-each-ref", "--format=%(refname:short)", "refs/remotes"])).split("\n")
    if (remotes.some((ref) => ref.endsWith(`/${current}`))) throw new Error("Branch already exists on a remote")

    const base = requested.trim()
    if (!base || base === current) throw new Error("Generated branch name is unchanged")
    await this.git.raw(["check-ref-format", "--branch", base])

    const locals = new Set((await this.git.branch()).all)
    const remoteNames = new Set(remotes.filter(Boolean).map((ref) => ref.replace(/^[^/]+\//, "")))
    const available = (name: string) => !locals.has(name) && !remoteNames.has(name)
    const branch = available(base)
      ? base
      : Array.from({ length: 10_000 }, (_, index) => `${base}-${index + 2}`).find(available)
    if (!branch) throw new Error("No available generated branch name")

    await git.raw(["branch", "-m", current, branch])
    this.log(`Renamed branch: ${current} -> ${branch}`)
    return branch
  }}
