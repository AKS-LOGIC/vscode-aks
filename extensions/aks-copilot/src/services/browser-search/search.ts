import {
  DEFAULT_DEBUG_PORT,
  detectVivaldi,
  findDebugPort,
  findPortlessDailyBrowser,
  realDeps,
} from "../browser-automation/detect"
import { launch, waitForCdp } from "../browser-automation/launch"
import { connect, type CdpConnection, type CdpTab } from "./cdp"
import { buildSearchUrl, type SearchEngine } from "./engines"
import { extractSerp, looksDecoy, type SerpResult } from "./extract"
import { planConnection } from "./ladder"
import { closeScratch, createLock, openScratch, sleep, type PageLike } from "./scratch"

export const DEFAULT_COUNT = 8
export const MAX_COUNT = 25
export const POLL_ATTEMPTS = 18
export const POLL_INTERVAL_MS = 500

export interface SearchInput {
  query: string
  engine: SearchEngine
  count?: number
  customUrl?: string
}

export interface SearchResponse {
  query: string
  engine: SearchEngine
  count: number
  results: SerpResult[]
  degraded?: boolean
  note?: string
}

const DEGRADED_NOTE =
  "no results — the SERP rendered nothing usable (soft-block or no-answer page). " +
  "Wait and retry, try engine='brave' or 'bing', or narrow the query."

let connection: CdpConnection | undefined
const lock = createLock()

/** Minimal consent handler: accept a "Before you continue" wall if present. */
export function acceptConsent(): boolean {
  const pattern = /before you continue|accept all|i agree|agree to all|accept the use of cookies/i
  const candidates = Array.from(document.querySelectorAll("button, input[type=submit], a"))
  const target = candidates.find((element) =>
    pattern.test((element as HTMLElement).innerText || element.textContent || ""),
  )
  if (!target) return false
  ;(target as HTMLElement).click()
  return true
}

async function ensureConnection(): Promise<CdpConnection> {
  if (connection) return connection
  const deps = realDeps()
  const lines = await deps.processList()
  const plan = await planConnection({
    isAttached: () => connection !== undefined,
    probeDebugPort: async () => {
      const port = findDebugPort(lines)
      if (!port) return null
      return (await deps.probe(port)) ? port : null
    },
    findPortless: async () => findPortlessDailyBrowser(lines),
    detect: () => detectVivaldi(deps),
  })
  if (plan.kind === "error") throw new Error(plan.message)
  if (plan.kind === "launch") {
    launch(plan.location, plan.port)
    await waitForCdp(deps.probe, plan.port)
  }
  const port = plan.kind === "attach" ? plan.port : plan.kind === "launch" ? plan.port : DEFAULT_DEBUG_PORT
  connection = await connect(port)
  return connection
}

async function pollResults(page: CdpTab, engine: SearchEngine, count: number): Promise<SerpResult[]> {
  for (let attempt = 0; attempt < POLL_ATTEMPTS; attempt++) {
    await sleep(POLL_INTERVAL_MS)
    const data = await page.evaluate(extractSerp, { engine, count }).catch(() => undefined)
    if (Array.isArray(data) && data.length > 0) return data
  }
  return []
}

export async function search(input: SearchInput): Promise<SearchResponse> {
  const query = (input.query ?? "").trim()
  if (!query) throw new Error("empty query")
  const count = Math.max(1, Math.min(Math.trunc(input.count ?? DEFAULT_COUNT), MAX_COUNT))
  const url = buildSearchUrl(input.engine, query, input.customUrl)
  const target = await ensureConnection()
  let opened: PageLike
  try {
    opened = await openScratch({ newPage: () => target.openTab() }, lock)
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error)
    return {
      query,
      engine: input.engine,
      count: 0,
      results: [],
      degraded: true,
      note: `could not open a scratch tab: ${detail}`,
    }
  }
  const page = opened as CdpTab
  try {
    let failure: string | undefined
    try {
      await page.navigate(url)
      await page.evaluate(acceptConsent).catch(() => undefined)
    } catch (error) {
      failure = error instanceof Error ? error.message : String(error)
    }
    const results = failure ? [] : await pollResults(page, input.engine, count)
    const decoy = results.length > 0 && looksDecoy(query, results)
    if (decoy) {
      return { query, engine: input.engine, count: 0, results: [], degraded: true, note: DEGRADED_NOTE }
    }
    if (!results.length) {
      return {
        query,
        engine: input.engine,
        count: 0,
        results: [],
        degraded: true,
        note: failure ? `${DEGRADED_NOTE} (${failure})` : DEGRADED_NOTE,
      }
    }
    return { query, engine: input.engine, count: results.length, results }
  } finally {
    await closeScratch(page)
  }
}
