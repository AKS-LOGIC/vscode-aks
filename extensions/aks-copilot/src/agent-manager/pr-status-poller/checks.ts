import type { PRResult, GhReviewRequest, GhReview } from "../pr/am-pr-types"
import type { PRStatus, PRCheck, PRReviewer } from "../types"
import { checkStatus, formatCheckDuration, parseReviewers, summarize } from "../pr/am-pr-utils"
import type { PRStatusPollerOptions } from "./types"
import { PollerApi } from "./api"


export abstract class PollerChecks extends PollerApi {

  protected readonly resolvedAvatars = new Set<string>()
  /** Reviewer avatars are stable, so look them up once per login and reuse them. */
  protected readonly avatars = new Map<string, string>()
  protected constructor(options: PRStatusPollerOptions) { super(options) }



  protected extras(pr: PRResult, cwd: string) {
    return [pr.checks ?? this.fetchChecks(pr.number, cwd), this.reviewers(pr, cwd)] as const
  }

  protected async fetchChecks(prNumber: number, cwd: string): Promise<PRStatus["checks"]> {
    try {
      const { stdout } = await this.gh(
        ["pr", "checks", String(prNumber), "--json", "name,state,link,startedAt,completedAt"],
        { cwd, timeout: 15_000 },
      )
      const data = JSON.parse(stdout) as Array<{
        name: string
        state: string
        link?: string
        startedAt?: string
        completedAt?: string
      }>

      const checks: PRCheck[] = data.map((c) => ({
        name: c.name,
        status: checkStatus(c.state),
        url: c.link,
        duration: formatCheckDuration(c.startedAt, c.completedAt),
      }))

      return summarize(checks)
    } catch {
      return { status: "none", total: 0, passed: 0, failed: 0, pending: 0, checks: [] }
    }
  }

  /**
   * `gh pr view --json reviews` returns reviewer logins without avatars, so
   * merge avatar URLs from the GraphQL query and cache them per login. States
   * from `gh pr view` stay authoritative.
   */
  protected async reviewers(pr: PRResult, cwd: string): Promise<PRReviewer[]> {
    if (pr.reviewers === undefined) return (await this.fetchReviewers(pr.number, cwd)).items
    const list = pr.reviewers
    if (list.length === 0 || list.every((item) => item.avatar || this.resolvedAvatars.has(item.login)))
      return list.map((item) => (item.avatar ? item : { ...item, avatar: this.avatars.get(item.login) }))
    const fetched = await this.fetchReviewers(pr.number, cwd)
    if (fetched.ok) {
      for (const item of list) this.resolvedAvatars.add(item.login)
      for (const item of fetched.items) {
        this.resolvedAvatars.add(item.login)
        if (item.avatar) this.avatars.set(item.login, item.avatar)
      }
    }
    return list.map((item) => (item.avatar ? item : { ...item, avatar: this.avatars.get(item.login) }))
  }

  protected async fetchReviewers(prNumber: number, cwd: string): Promise<{ items: PRReviewer[]; ok: boolean }> {
    try {
      const repo = await this.getRepoInfo(cwd)
      const query = `query($owner: String!, $repo: String!, $number: Int!) {
        repository(owner: $owner, name: $repo) {
          pullRequest(number: $number) {
            reviewRequests(first: 20) {
              nodes { requestedReviewer { ... on User { login avatarUrl } } }
            }
            reviews(last: 20, states: [APPROVED, CHANGES_REQUESTED, COMMENTED]) {
              nodes { author { login avatarUrl } state }
            }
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
        ],
        { cwd, timeout: 15_000 },
      )
      const pr = JSON.parse(stdout)?.data?.repository?.pullRequest
      return {
        items: parseReviewers(
          (pr?.reviewRequests?.nodes ?? []) as GhReviewRequest[],
          (pr?.reviews?.nodes ?? []) as GhReview[],
        ),
        ok: true,
      }
    } catch (err) {
      this.options.log("Failed to fetch PR reviewers:", err)
      return { items: [], ok: false }
    }
  }}
