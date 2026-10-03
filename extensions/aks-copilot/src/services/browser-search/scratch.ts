export const SCRATCH_MAX = 6
export const OPEN_TIMEOUT_MS = 20_000
export const CLOSE_TIMEOUT_MS = 8_000

export interface PageLike {
  close(): Promise<void>
}

export interface ContextLike {
  newPage(): Promise<PageLike>
}

export interface Lock {
  run<T>(task: () => Promise<T>): Promise<T>
}

/**
 * Scratch tabs THIS service currently has open. The budget must count our own
 * tabs, never the human's: a user with 30 tabs open must still be able to run a
 * search in one more tab.
 */
let active = 0

/**
 * Serialize the scratch-tab OPEN phase. CDP target creation races when two
 * searches open tabs at once and mismatches the returned pages; the per-tab
 * work after opening is safely concurrent.
 */
export function createLock(): Lock {
  let chain: Promise<unknown> = Promise.resolve()
  return {
    run(task) {
      const next = chain.then(task, task)
      chain = next.then(
        () => undefined,
        () => undefined,
      )
      return next
    },
  }
}

export function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  const deferred = Promise.withResolvers<T>()
  const timer = setTimeout(() => deferred.reject(new Error(message)), ms)
  promise.then(
    (value) => {
      clearTimeout(timer)
      deferred.resolve(value)
    },
    (error) => {
      clearTimeout(timer)
      deferred.reject(error)
    },
  )
  return deferred.promise
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

/**
 * How many scratch tabs may be opened right now: headroom under the cap,
 * counting only our own active scratch tabs. Floor of 1 keeps a single search
 * possible even in a busy window.
 */
export function scratchBudget(): number {
  return Math.max(1, SCRATCH_MAX - active)
}

async function closePage(page: PageLike, timeoutMs: number): Promise<void> {
  try {
    await withTimeout(page.close(), timeoutMs, "scratch tab close timed out")
  } catch {
    // Best-effort: the search result stands even when the tab cannot be closed.
  }
}

/**
 * Open a NEW scratch tab. The budget is re-checked INSIDE the lock: a caller
 * that sampled headroom before another search opened a tab could otherwise
 * jointly exceed the cap. When full this throws and the caller degrades its
 * branch instead of flooding the window.
 */
export async function openScratch(context: ContextLike, lock: Lock, url = "about:blank"): Promise<PageLike> {
  return lock.run(async () => {
    if (active >= SCRATCH_MAX) {
      throw new Error("scratch tab budget exhausted — concurrent searches exceeded the tab cap")
    }
    const page = await withTimeout(context.newPage(), OPEN_TIMEOUT_MS, "scratch tab open timed out")
    active += 1
    if (url !== "about:blank" && "goto" in page && typeof page.goto === "function") {
      try {
        await (page as PageLike & { goto: (url: string) => Promise<unknown> }).goto(url)
      } catch (error) {
        active = Math.max(0, active - 1)
        await closePage(page, CLOSE_TIMEOUT_MS)
        throw error
      }
    }
    return page
  })
}

/**
 * Close a scratch tab best-effort. A failed close must never fail the result
 * the tab already produced, and the active count is released even then.
 */
export async function closeScratch(page: PageLike | undefined, timeoutMs = CLOSE_TIMEOUT_MS): Promise<void> {
  if (!page) return
  try {
    await closePage(page, timeoutMs)
  } finally {
    active = Math.max(0, active - 1)
  }
}
