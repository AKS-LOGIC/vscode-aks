// Timeline item grouping: consecutive commits by the same author collapse into
// one expandable group.
import type { PRCommitItem, PRConversationComment, PREventItem, PRTimelineItem } from "../../../../src/webview-shared/pr-types.ts"

export interface Group {
  id: string
  comment?: PRConversationComment
  commits?: PRCommitItem[]
  event?: PREventItem
}

export function groupItems(items: PRTimelineItem[]): Group[] {
  const groups: Group[] = []
  for (const item of items) {
    if (item.kind === "commit") {
      const last = groups.at(-1)
      if (last?.commits && last.commits[0]!.author === item.author) {
        last.commits.push(item)
        continue
      }
      groups.push({ id: item.id, commits: [item] })
      continue
    }
    if (item.kind === "event") {
      groups.push({ id: item.id, event: item })
      continue
    }
    groups.push({ id: item.id, comment: item })
  }
  return groups
}
