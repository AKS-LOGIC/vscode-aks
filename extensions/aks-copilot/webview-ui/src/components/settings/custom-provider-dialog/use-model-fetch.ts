import { createEffect, createMemo, createSignal, onCleanup } from "solid-js"
import type { ExtensionMessage } from "../../../types/messages"
import type { ModelEntry } from "../CustomProviderModelCard"
import type { HeaderRow } from "../CustomProviderValidation"
import { DEBOUNCE_MS, SEARCH_DEBOUNCE_MS, fuzzy, type FetchedModel } from "./helpers"

interface Options {
  models: () => ModelEntry[]
  headers: () => HeaderRow[]
  providerID: () => string | undefined
  initialPackage: string
  initialURL: string
  t: (key: string, options?: Record<string, string>) => string
  postMessage: (msg: unknown) => void
  onMessage: (handler: (msg: ExtensionMessage) => void) => () => void
  applyModels: (models: ModelEntry[]) => void
}

/** Fetch-and-select logic for a custom provider's models. */
export function useModelFetch(options: Options) {
  const [fetching, setFetching] = createSignal(false)
  const [fetchError, setFetchError] = createSignal<string>()
  const [fetchedModels, setFetchedModels] = createSignal<FetchedModel[]>()
  const [selected, setSelected] = createSignal<Set<string>>(new Set())
  const [fetchStatus, setFetchStatus] = createSignal<string>()

  // Search within fetched models
  const [search, setSearch] = createSignal("")
  const [debouncedSearch, setDebouncedSearch] = createSignal("")

  createEffect(() => {
    const q = search()
    const timer = setTimeout(() => setDebouncedSearch(q), SEARCH_DEBOUNCE_MS)
    onCleanup(() => clearTimeout(timer))
  })

  const filtered = createMemo(() => {
    const models = fetchedModels()
    if (!models) return []
    const q = debouncedSearch()
    if (!q) return models
    return models.filter((m) => fuzzy(q, m.id) || fuzzy(q, m.name))
  })

  // ── Auto-fetch on debounce ──────────────────────────────────────────

  // Dedicated signals for the URL and API key drive the auto-fetch effect.
  // We avoid reading form.baseURL / form.apiKey inside createEffect because
  // SolidJS store proxies track at the property level — any store write
  // (including setForm("models", ...)) invalidates effects that read from
  // the same store, causing unwanted re-runs that wipe the model picker.
  const [fetchPackage, setFetchPackage] = createSignal(options.initialPackage)
  const [fetchURL, setFetchURL] = createSignal(options.initialURL)
  const [fetchKey, setFetchKey] = createSignal("")
  let fetchVersion = 0

  createEffect(() => {
    const npm = fetchPackage()
    const url = fetchURL()
    const key = fetchKey()
    void key // subscribe to key changes without using the value here

    // Clear previous results whenever URL or key changes
    setFetchedModels(undefined)
    setFetchError(undefined)
    setFetchStatus(undefined)
    setSearch("")

    if (npm === "@ai-sdk/anthropic" || !/^https?:\/\//.test(url.trim())) return

    fetchVersion++
    const version = fetchVersion
    const timer = setTimeout(() => {
      if (version === fetchVersion) doFetch()
    }, DEBOUNCE_MS)
    onCleanup(() => clearTimeout(timer))
  })

  // ── Core fetch logic ────────────────────────────────────────────────

  function doFetch() {
    // Snapshot all values from signals/store before entering async.
    // This avoids reading the store proxy inside callbacks, which could
    // subscribe to unrelated store properties and cause re-render loops.
    const url = fetchURL().trim()
    const raw = fetchKey().trim()
    const env = raw.match(/^\{env:([^}]+)\}$/)?.[1]?.trim()
    const apiKey = raw && !env ? raw : undefined
    // When editing an existing provider with the key field untouched, the
    // webview has no key to send — keys are stripped before provider data
    // reaches it. Send the providerID so the extension can authenticate the
    // fetch with the stored key (#10139). Anything typed into the field
    // (a key or {env:VAR} syntax) takes precedence.
    const providerID = !raw ? options.providerID() : undefined
    const existing = new Set(options.models().map((m) => m.id.trim().toLowerCase()).filter(Boolean))

    const hdrs = options
      .headers()
      .map((h) => ({ key: h.key.trim(), value: h.value.trim() }))
      .filter((h) => !!h.key && !!h.value)
    const headers = hdrs.length > 0 ? Object.fromEntries(hdrs.map((h) => [h.key, h.value])) : undefined

    // Bump version so any in-flight response from a previous fetch is ignored
    fetchVersion++
    const version = fetchVersion

    setFetching(true)
    setFetchError(undefined)
    setFetchedModels(undefined)
    setFetchStatus(undefined)
    setSearch("")

    const rid = crypto.randomUUID()

    const unsub = options.onMessage((msg: ExtensionMessage) => {
      if (msg.type !== "customProviderModelsFetched") return
      if (!("requestId" in msg) || msg.requestId !== rid) return
      unsub()

      // Stale response — a newer fetch was triggered while this one was in-flight
      if (version !== fetchVersion) return

      setFetching(false)

      if (msg.error) {
        setFetchError(msg.auth ? options.t("provider.custom.models.fetch.authError") : msg.error)
        return
      }

      const models = msg.models ?? []
      if (models.length === 0) {
        setFetchError(options.t("provider.custom.models.fetch.empty"))
        return
      }

      // Filter using the snapshot taken at fetch time (trimmed, case-insensitive)
      const fresh = models.filter((m) => !existing.has(m.id.trim().toLowerCase()))

      if (fresh.length === 0) {
        setFetchStatus(options.t("provider.custom.models.fetch.allExist"))
        return
      }

      // Pre-select all and show the picker
      setSelected(new Set(fresh.map((m) => m.id)))
      setFetchedModels(fresh)
    })

    options.postMessage({
      type: "fetchCustomProviderModels",
      requestId: rid,
      baseURL: url,
      apiKey,
      providerID,
      headers,
    })
  }

  // ── Model picker actions ────────────────────────────────────────────

  function toggleModel(id: string) {
    const next = new Set(selected())
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setSelected(next)
  }

  function selectAll() {
    const next = new Set(selected())
    for (const m of filtered()) next.add(m.id)
    setSelected(next)
  }

  function deselectAll() {
    const next = new Set(selected())
    for (const m of filtered()) next.delete(m.id)
    setSelected(next)
  }

  function count() {
    return selected().size
  }

  function addSelected() {
    const models = fetchedModels()
    if (!models) return
    const sel = selected()
    const picked = models.filter((m) => sel.has(m.id))
    if (picked.length === 0) return

    // Replace the single empty row or append
    const current = options.models()
    const row = current[0]
    const empty = current.length === 1 && !!row && !row.id.trim() && !row.name.trim()
    // Dedup against models already in the form (trimmed, case-insensitive). The
    // picker is built from a fetch-time snapshot, so a model the user typed
    // manually after fetching hasn't been filtered out yet.
    const existing = new Set(current.map((m) => m.id.trim().toLowerCase()).filter(Boolean))
    const toAdd = picked.filter((m) => {
      const key = m.id.trim().toLowerCase()
      if (!key || existing.has(key)) {
        return false
      }
      existing.add(key)
      return true
    })

    const defaults = (m: FetchedModel): ModelEntry => ({
      ...m,
      reasoning: false,
      supportsImages: false,
      modalities: {},
      variants: [],
    })
    const merged = empty ? toAdd.map(defaults) : [...current, ...toAdd.map(defaults)]

    if (toAdd.length > 0) {
      options.applyModels(merged)
    }

    // Keep the picker open with the un-picked models so the user can keep adding.
    // Remove every selected model, including ones skipped as duplicates, so the
    // user isn't re-prompted to add them. Only close when nothing is left.
    const pickedIds = new Set(picked.map((m) => m.id))
    const remaining = models.filter((m) => !pickedIds.has(m.id))

    if (toAdd.length > 0) {
      // Count only models actually added, not duplicates that were skipped.
      setFetchStatus(options.t("provider.custom.models.fetch.added", { count: String(toAdd.length) }))
    } else if (remaining.length === 0) {
      // Nothing added and nothing left in the picker; every fetched model exists.
      setFetchStatus(options.t("provider.custom.models.fetch.allExist"))
    } else {
      // The selected models already existed but other fetched models remain;
      // avoid implying everything was added. Dropping them from the picker is
      // the feedback. Clear any stale status from a prior add.
      setFetchStatus(undefined)
    }

    if (remaining.length === 0) {
      setFetchedModels(undefined)
      setSearch("")
    } else {
      setFetchedModels(remaining)
      setSelected(new Set<string>())
    }
  }

  function cancelFetch() {
    setFetchedModels(undefined)
    setSearch("")
  }

  return {
    fetching,
    fetchError,
    fetchStatus,
    fetchedModels,
    search,
    setSearch,
    debouncedSearch,
    filtered,
    selected,
    toggleModel,
    selectAll,
    deselectAll,
    count,
    addSelected,
    cancelFetch,
    setFetchPackage,
    setFetchURL,
    setFetchKey,
  }
}

export type ModelFetchContext = ReturnType<typeof useModelFetch>
