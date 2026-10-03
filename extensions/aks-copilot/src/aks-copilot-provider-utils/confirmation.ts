/**
 * Tracks whether the server accepted a message before a transport error
 * surfaces, so callers can ignore the error when it did.
 */
import { getErrorMessage } from "./errors"

export class MessageConfirmation {
  private readonly ids = new Map<string, { confirmed: boolean; waits: Set<() => void> }>()

  track(id?: string): () => void {
    if (!id) return () => {}
    const entry = this.ids.get(id) ?? { confirmed: false, waits: new Set<() => void>() }
    this.ids.set(id, entry)
    return () => {
      this.ids.delete(id)
    }
  }

  confirm(id: string): void {
    const entry = this.ids.get(id)
    if (!entry) return
    entry.confirmed = true
    for (const done of [...entry.waits]) {
      done()
    }
  }

  has(id?: string): boolean {
    if (!id) return false
    return this.ids.get(id)?.confirmed ?? false
  }

  wait(id?: string, timeout = 1_500): Promise<boolean> {
    if (!id) return Promise.resolve(false)
    const entry = this.ids.get(id)
    if (!entry) return Promise.resolve(false)
    if (entry.confirmed) return Promise.resolve(true)

    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        cleanup()
        resolve(entry.confirmed)
      }, timeout)

      const cleanup = () => {
        clearTimeout(timer)
        entry.waits.delete(done)
      }

      const done = () => {
        cleanup()
        resolve(true)
      }

      entry.waits.add(done)
    })
  }
}

export async function runWithMessageConfirmation<T>(
  state: MessageConfirmation,
  id: string | undefined,
  label: string,
  run: () => Promise<T>,
): Promise<T | undefined> {
  const release = state.track(id)
  try {
    return await run()
  } catch (error) {
    if (await state.wait(id)) {
      console.warn(`[aks-copilot New] ${label} ended after server accepted it; ignoring transport error`, {
        error: getErrorMessage(error),
      })
      return undefined
    }
    throw error
  } finally {
    release()
  }
}
