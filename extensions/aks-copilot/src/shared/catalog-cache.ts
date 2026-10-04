/**
 * In-memory cache for the model catalog, with an optional persistent layer so a
 * cold start shows the last known catalog instead of an empty picker.
 *
 * Two calls are expensive enough to cache:
 *
 * - the engine's `provider.list`, which returns every provider with every model
 *   (6+ MB of JSON for the gateway), and
 * - the template providers' `/models` discovery fetch, which is a network round
 *   trip to a remote API.
 *
 * Both are re-run on every connection-state change and on every
 * `provideLanguageModelChatInformation`, so without a cache a single editor
 * session repeats them dozens of times.
 *
 * The shape mirrors how github-copilot's BYOK provider keeps `knownModels` and
 * merges new discoveries into it (`updateKnownModels`) rather than refetching:
 * a resolved catalog stays resolved, and a later fetch updates it in place.
 *
 * Freshness model: within `TTL_MS` the cached value is served without a fetch.
 * Past that, the cache is stale but still *usable* — it is returned immediately
 * while a refresh runs in the background, so the picker never flickers empty
 * waiting on the network. `stale-while-revalidate` is the right policy here
 * because the catalog changes rarely and a wrong-but-recent list is far better
 * than a blank picker.
 */

const TTL_MS = 10 * 60 * 1000

interface Entry<T> {
	readonly value: T
	readonly fetchedAt: number
	/** In-flight refresh, so concurrent callers share one request. */
	pending?: Promise<T>
}

/** A per-key time-to-live cache with stale-while-revalidate semantics. */
export class aks_copilot_catalog_cache<T> {
	private readonly entries = new Map<string, Entry<T>>()

	constructor(private readonly ttl_ms: number = TTL_MS) {}

	/** Last cached value for `key`, whether or not it is stale. */
	peek(key: string): T | undefined {
		return this.entries.get(key)?.value
	}

	/** True when a value exists and is younger than the TTL. */
	is_fresh(key: string, now = Date.now()): boolean {
		const entry = this.entries.get(key)
		return !!entry && now - entry.fetchedAt < this.ttl_ms
	}

	/**
	 * Value for `key`, fetching through `load` only when needed.
	 *
	 * - No entry: fetch and wait.
	 * - Fresh entry: return it, no fetch.
	 * - Stale entry: return it now, refresh in the background. The refresh's
	 *   result replaces the cache but is not awaited by this caller.
	 */
	async get(key: string, load: () => Promise<T>, now = Date.now()): Promise<T> {
		const entry = this.entries.get(key)
		if (entry && now - entry.fetchedAt < this.ttl_ms) {
			return entry.value
		}
		if (entry) {
			// Stale but present: serve it, and revalidate without blocking.
			void this.refresh(key, load).catch(() => undefined)
			return entry.value
		}
		return this.refresh(key, load)
	}

	/** Force a fetch for `key`, coalescing concurrent callers. */
	async refresh(key: string, load: () => Promise<T>): Promise<T> {
		const existing = this.entries.get(key)
		if (existing?.pending) {
			return existing.pending
		}
		const pending = (async () => {
			const value = await load()
			this.entries.set(key, { value, fetchedAt: Date.now() })
			return value
		})()
		// Record the in-flight promise without losing a previous value.
		if (existing) {
			existing.pending = pending
		} else {
			this.entries.set(key, { value: undefined as unknown as T, fetchedAt: 0, pending })
		}
		try {
			return await pending
		} finally {
			const current = this.entries.get(key)
			if (current) {
				current.pending = undefined
			}
		}
	}

	/** Drop one key, or everything. */
	clear(key?: string): void {
		if (key === undefined) {
			this.entries.clear()
		} else {
			this.entries.delete(key)
		}
	}
}

/**
 * Read-through wrapper: serves a cached value from `read` on a cold start,
 * writes through to `write` after each successful fetch.
 *
 * This is the part that keeps the catalog out of the "refetched every app start"
 * path. The persisted copy is only a seed — it is replaced as soon as a live
 * fetch lands, so it never pins stale data.
 */
export async function aks_copilot_seeded<T>(
	cache: aks_copilot_catalog_cache<T>,
	key: string,
	load: () => Promise<T>,
	read: () => Promise<T | undefined>,
	write: (value: T) => Promise<void>,
): Promise<T> {
	if (cache.peek(key) === undefined) {
		try {
			const seeded = await read()
			if (seeded !== undefined) {
				await cache.refresh(key, async () => seeded)
			}
		} catch {
			// A missing or unreadable seed is not an error; just fetch.
		}
	}
	const value = await cache.get(key, load)
	void write(value).catch(() => undefined)
	return value
}
