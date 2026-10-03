import type { FactoryOptions } from "./types"
import { record } from "./shared"
import { WorktreeActivity } from "../worktree-activity"



export function createWorktreeActivity(opts: FactoryOptions) {
  const activity = new WorktreeActivity({
    paths: opts.paths,
    load: async (dir) => {
      const client = opts.connection.getClient()
      const [status, permission, question] = await Promise.all([
        client.session.status({ directory: dir }, { throwOnError: true }),
        client.permission.list({ directory: dir }, { throwOnError: true }),
        client.question.list({ directory: dir }, { throwOnError: true }),
      ])
      return {
        statuses: status.data ?? {},
        permissions: permission.data ?? [],
        questions: question.data ?? [],
      }
    },
    post: opts.post,
    log: opts.log,
  })
  const filter = (event: unknown) => {
    const type = record(event)?.type
    return WorktreeActivity.accepts(event) || type === "session.created" || type === "session.updated"
  }
  const unsubEvent = opts.connection.onEventFiltered(filter, (event, directory) => {
    activity.event(event, directory)
    const type = record(event)?.type
    if (type === "session.status") opts.status(event)
    if (
      type === "session.created" ||
      type === "session.updated" ||
      type === "session.deleted" ||
      type === "session.error"
    )
      opts.lifecycle(event)
  })
  const sync = (force = false) => {
    if (force) activity.replay()
    if (opts.connection.getConnectionState() !== "connected") return Promise.resolve()
    return activity.sync(force)
  }
  const unsubState = opts.connection.onStateChange((state) => {
    if (state === "connecting") return activity.pause()
    if (state !== "connected") return activity.clear()
    void sync(true)
  })
  return {
    sync,
    dispose: () => {
      unsubEvent()
      unsubState()
      activity.dispose()
    },
  }
}