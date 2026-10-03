import type { PRResult, GhThread, GhTimelineItem } from "../pr/am-pr-types"
import { oid } from "../../shared/pr-comment-preview"
import type { PRMergeMethod, PRStatus, PRTimelineItem } from "../types"
import { parseTimeline } from "../pr/timeline"
import type { RepoInfo } from "./types"



export function advance(value: unknown, cursors: Set<string>): string {
  if (typeof value !== "string" || !value || cursors.has(value)) throw new Error("Invalid PR review thread cursor")
  cursors.add(value)
  return value
}

export function threads(json: string) {
  const result = JSON.parse(json) as {
    errors?: unknown[]
    data?: {
      repository?: {
        pullRequest?: {
          baseRefOid?: string
          headRefOid?: string
          viewerDidAuthor?: boolean
          reviewThreads?: {
            totalCount: number
            pageInfo: { hasNextPage: boolean; endCursor?: string | null }
            nodes: GhThread[]
          }
        }
      }
    }
  }
  const pr = result.data?.repository?.pullRequest
  const page = pr?.reviewThreads
  if (!oid(pr?.baseRefOid) || !oid(pr?.headRefOid)) throw new Error("Missing PR revision")
  if (result.errors?.length || !page || !Array.isArray(page.nodes) || !Number.isInteger(page.totalCount)) {
    throw new Error("Invalid PR review threads response")
  }
  if (
    typeof page.pageInfo?.hasNextPage !== "boolean" ||
    page.nodes.some((node) => typeof node?.isResolved !== "boolean")
  ) {
    throw new Error("Incomplete PR review threads response")
  }
  return { ...page, baseRefOid: pr.baseRefOid, headRefOid: pr.headRefOid, viewerDidAuthor: pr.viewerDidAuthor }
}

/** Run async thunks with bounded concurrency, returning settled results. */
export async function settled<T>(thunks: (() => Promise<T>)[], concurrency: number): Promise<PromiseSettledResult<T>[]> {
  const results: PromiseSettledResult<T>[] = new Array(thunks.length)
  let idx = 0
  async function run(): Promise<void> {
    while (idx < thunks.length) {
      const i = idx++
      const fn = thunks[i]!
      try {
        results[i] = { status: "fulfilled", value: await fn() }
      } catch (reason) {
        results[i] = { status: "rejected", reason }
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, thunks.length) }, () => run()))
  return results
}

export function parseConversationPayload(stdout: string): { items?: PRTimelineItem[]; hasEarlier: boolean } {
  const page = JSON.parse(stdout)?.data?.repository?.pullRequest?.timelineItems
  if (!page || !Array.isArray(page.nodes)) return { hasEarlier: false }
  return {
    items: parseTimeline(page.nodes as Array<GhTimelineItem | null>),
    hasEarlier: page.pageInfo?.hasPreviousPage === true,
  }
}

export function mergeStatus(merge: PRResult["merge"], repo: RepoInfo, saved: PRMergeMethod | undefined): PRStatus["merge"] {
  if (!merge) return undefined
  const method =
    saved && repo.methods.includes(saved)
      ? saved
      : (repo.methods.find((item) => item === "squash") ?? repo.methods[0] ?? "squash")
  return {
    ...merge,
    methods: repo.methods,
    method,
    autoAllowed: repo.autoAllowed,
    canWrite: repo.canWrite,
  }
}