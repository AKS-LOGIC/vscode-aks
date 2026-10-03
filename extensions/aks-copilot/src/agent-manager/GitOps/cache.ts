const CACHE_TTL_MS = 60000
const MAX_CACHE_SIZE = 100

/** Bounded TTL cache shared by the git query helpers in `GitOpsRuntime`. */
export abstract class GitOpsCache {
  protected readonly resolutionCache = new Map<string, { value: string; expires: number }>()
  protected constructor() {}

  protected getCached(key: string): string | undefined {
    const entry = this.resolutionCache.get(key)
    if (entry && entry.expires > Date.now()) {
      return entry.value
    }
    return undefined
  }

  protected setCached(key: string, value: string, ttl = CACHE_TTL_MS): void {
    if (this.resolutionCache.size >= MAX_CACHE_SIZE) {
      let oldestKey: string | undefined
      let oldestExpiry = Infinity
      for (const [k, v] of this.resolutionCache) {
        if (v.expires < oldestExpiry) {
          oldestExpiry = v.expires
          oldestKey = k
        }
      }
      if (oldestKey) this.resolutionCache.delete(oldestKey)
    }
    this.resolutionCache.set(key, { value, expires: Date.now() + ttl })
  }
}
