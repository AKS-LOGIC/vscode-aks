import type { CheckStatus, PRCheck, PRStatus, ReviewerState } from "../types"



export function checks(items: unknown[]): PRStatus["checks"] {
  const latest = new Map<string, { item: unknown; index: number; started: number }>()
  items.forEach((item, index) => {
    const check = item as {
      name?: string
      context?: string
      workflowName?: string
      event?: string
      startedAt?: string
      state?: string
      status?: string
      conclusion?: string | null
    }
    const key = check.context
      ? `status:${check.context}`
      : `run:${check.name ?? "Unknown check"}:${check.workflowName ?? ""}:${check.event ?? ""}`
    const state = check.conclusion ?? check.state ?? check.status
    const active = ["PENDING", "QUEUED", "IN_PROGRESS", "REQUESTED", "WAITING", "EXPECTED"].includes(state ?? "")
    const date = check.startedAt ? new Date(check.startedAt).getTime() : Number.NaN
    const started = Number.isFinite(date) ? date : active ? Number.POSITIVE_INFINITY : Number.NEGATIVE_INFINITY
    const current = latest.get(key)
    if (!current || started >= current.started) latest.set(key, { item, index, started })
  })
  const values = [...latest.values()]
    .sort((a, b) => a.index - b.index)
    .map(({ item }) => {
      const check = item as {
        name?: string
        context?: string
        state?: string
        status?: string
        conclusion?: string | null
        link?: string
        detailsUrl?: string
        targetUrl?: string
        startedAt?: string
        completedAt?: string
      }
      return {
        name: check.name ?? check.context ?? "Unknown check",
        status: checkStatus(check.conclusion ?? check.state ?? check.status ?? "PENDING"),
        url: check.detailsUrl ?? check.targetUrl ?? check.link,
        duration: formatCheckDuration(check.startedAt, check.completedAt),
      }
    })
  return summarize(values)
}

export function summarize(checks: PRCheck[]): PRStatus["checks"] {
  const total = checks.filter((item) => item.status !== "skipped").length
  const passed = checks.filter((item) => item.status === "success").length
  const failed = checks.filter((item) => item.status === "failure" || item.status === "cancelled").length
  const pending = checks.filter((item) => item.status === "pending").length
  const broken = checks.some((item) => item.status === "failure")
  const status =
    total === 0 ? "none" : broken ? "failure" : pending > 0 ? "pending" : failed > 0 ? "failure" : "success"
  return { status, total, passed, failed, pending, checks }
}

export function checkStatus(state: string): CheckStatus {
  switch (state.toUpperCase()) {
    case "SUCCESS":
    case "NEUTRAL":
      return "success"
    case "FAILURE":
    case "ERROR":
    case "ACTION_REQUIRED":
    case "TIMED_OUT":
    case "STARTUP_FAILURE":
      return "failure"
    case "PENDING":
    case "QUEUED":
    case "IN_PROGRESS":
    case "REQUESTED":
    case "WAITING":
    case "EXPECTED":
      return "pending"
    case "SKIPPED":
      return "skipped"
    case "CANCELLED":
    case "STALE":
      return "cancelled"
    default:
      return "pending"
  }
}

export function formatCheckDuration(startedAt?: string, completedAt?: string): string | undefined {
  if (!startedAt || !completedAt) return undefined
  const start = new Date(startedAt).getTime()
  const end = new Date(completedAt).getTime()
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return undefined
  const secs = Math.round((end - start) / 1000)
  return secs < 60 ? `${secs}s` : `${Math.floor(secs / 60)}m ${secs % 60}s`
}

export const REVIEWER_STATE: Record<string, ReviewerState> = {
  APPROVED: "approved",
  CHANGES_REQUESTED: "changes_requested",
  COMMENTED: "commented",
}