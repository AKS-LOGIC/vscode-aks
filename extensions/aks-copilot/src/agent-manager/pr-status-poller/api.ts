import type { ExecFileOptionsWithStringEncoding } from "child_process"
import { execWithShellEnv } from "../shell-env"
import { execGhRead } from "../gh"
import { BUDGET, isTimeout } from "../command-budget"
import type { PRResult, GhThread } from "../pr/am-pr-types"
import { parsePRResult, parseComments, related } from "../pr/am-pr-utils"
import { PR_LOOKUP_TTL, BASE_JSON_FIELDS, PR_JSON_FIELDS } from "./types"
import type { PRStatusPollerOptions, RepoInfo } from "./types"
import type { PRStatus, PRTimelineItem } from "../types"
import { TIMELINE_QUERY } from "../pr/timeline"
import { advance, threads, parseConversationPayload } from "./helpers"
import { withContext } from "../pr/pr-comment-context"
import type { Semaphore } from "../semaphore"
import { PollerHttp } from "./http"


export abstract class PollerApi extends PollerHttp {
  protected cachedRepo: RepoInfo | undefined
  protected repoRequest: { root: string; promise: Promise<RepoInfo> } | undefined
  protected constructor(options: PRStatusPollerOptions) { super(options);}

  protected async getRepoInfo(cwd: string): Promise<RepoInfo> {
    const root = this.options.getWorkspaceRoot() ?? cwd
    if (this.cachedRepo?.root === root) return this.cachedRepo
    if (this.repoRequest?.root === root) return this.repoRequest.promise
    const promise = this.fetchRepoInfo(cwd, root)
      .then((info) => {
        this.cachedRepo = info
        return info
      })
      .catch((err) => {
        if (this.repoRequest?.promise === promise) this.repoRequest = undefined
        throw err
      })
    this.repoRequest = { root, promise }
    return promise
  }

  protected async fetchThreads(
    prNumber: number,
    cwd: string,
    full: boolean,
  ): Promise<
    | Pick<
        PRStatus,
        | "comments"
        | "unresolvedThreads"
        | "conversation"
        | "conversationHasEarlier"
        | "baseRefOid"
        | "headRefOid"
        | "viewerDidAuthor"
      >
    | undefined
  > {
    let refs: { baseRefOid: string; headRefOid: string } | undefined
    try {
      const repo = await this.getRepoInfo(cwd)
      const fields = full
        ? `id
           isOutdated
           path
           diffSide
           line
           originalLine
           startLine
           originalStartLine
           startDiffSide
           latest: comments(last: 10) {
             nodes { id author { login avatarUrl } body viewerDidAuthor viewerCanUpdate viewerCanDelete }
           }
           comments(first: 10) {
             nodes {
               id
               author { login avatarUrl }
               body
               path
               line
               originalLine
               url
               createdAt
               diffHunk
                reactionGroups { content reactors { totalCount } viewerHasReacted }
                viewerDidAuthor viewerCanUpdate viewerCanDelete
             }
           }`
        : ""
      // Keep the timeline in the first review-thread request. This avoids a
      // second GitHub round trip while leaving non-active worktree polls cheap.
      let extra = full ? TIMELINE_QUERY : ""
      const nodes: GhThread[] = []
      const cursors = new Set<string>()
      const ids = new Set<string>()
      let total: number | undefined
      let cursor: string | undefined
      let conversation: PRTimelineItem[] | undefined
      let conversationHasEarlier: boolean | undefined
      while (true) {
        const query = `query($owner: String!, $repo: String!, $number: Int!, $cursor: String) {
          repository(owner: $owner, name: $repo) {
            pullRequest(number: $number) {
              baseRefOid
              headRefOid
              viewerDidAuthor
              reviewThreads(first: 100, after: $cursor) {
                totalCount
                pageInfo { hasNextPage endCursor }
                nodes { isResolved ${fields} }
              }
              ${extra}
            }
          }
        }`
        const { stdout } = await this.gh(
          [
            "api",
            "graphql",
            "-f",
            `query=${query}`,
            "-F",
            `owner=${repo.owner}`,
            "-F",
            `repo=${repo.name}`,
            "-F",
            `number=${prNumber}`,
            ...(cursor ? ["-f", `cursor=${cursor}`] : []),
          ],
          { cwd, timeout: 15_000 },
        )
        const page = threads(stdout)
        const previous = refs
        refs = { baseRefOid: page.baseRefOid, headRefOid: page.headRefOid }
        if (previous && (previous.baseRefOid !== refs.baseRefOid || previous.headRefOid !== refs.headRefOid)) {
          throw new Error("PR revision changed during review thread pagination")
        }
        if (total !== undefined && total !== page.totalCount) throw new Error("PR review thread count changed")
        total = page.totalCount
        if (full) {
          for (const node of page.nodes) {
            if (!node.id || ids.has(node.id)) throw new Error("Invalid PR review thread identity")
            ids.add(node.id)
          }
        }
        nodes.push(...page.nodes)
        if (extra) {
          const parsed = parseConversationPayload(stdout)
          conversation = parsed.items
          conversationHasEarlier = parsed.hasEarlier
          extra = ""
        }
        if (nodes.length > total) throw new Error("Incomplete PR review threads")
        if (!page.pageInfo.hasNextPage) {
          if (nodes.length !== total) throw new Error("Incomplete PR review threads")
          const unresolved = nodes.filter((node) => !node.isResolved).length
          if (!full) return { ...refs, unresolvedThreads: unresolved }
          const comments = await withContext(cwd, parseComments(nodes), {
            repo,
            base: refs.baseRefOid,
            head: refs.headRefOid,
            shell: (cmd, args, options) => this.shell(cmd, args, options),
            gh: (args, options) => this.gh(args, options),
          })
          return {
            ...refs,
            viewerDidAuthor: page.viewerDidAuthor,
            unresolvedThreads: unresolved,
            comments: { total, unresolved, comments },
            conversation,
            conversationHasEarlier,
          }
        }
        cursor = advance(page.pageInfo.endCursor, cursors)
      }
    } catch (err) {
      this.options.log("Failed to fetch PR review threads:", err)
      return refs
    }
  }}
