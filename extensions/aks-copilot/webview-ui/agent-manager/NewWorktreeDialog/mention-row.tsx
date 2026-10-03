/** @jsxImportSource solid-js */
import { Icon } from "@aks-copilot/ui/icon"
import { useLanguage } from "../../src/context/language"
import type { MentionResult } from "../../src/hooks/file-mention-utils"
import { formatRelativeDate } from "../../src/utils/date"

/**
 * One row of the dialog's `@` menu. Only the three worktree-independent
 * references plus past-chat matches can appear here.
 */
export function MentionRow(props: { item: MentionResult }) {
  const { t } = useLanguage()
  const item = props.item
  if (item.type === "model")
    return (
      <>
        <Icon name="models" class="file-mention-icon" />
        <span class="file-mention-name">{item.label}</span>
        <span class="file-mention-dir">{item.description}</span>
      </>
    )
  if (item.type === "past-chats")
    return (
      <>
        <Icon name="history" class="file-mention-icon" />
        <span class="file-mention-name">{item.label}</span>
        <span class="file-mention-dir">{item.description}</span>
      </>
    )
  if (item.type === "worktrees")
    return (
      <>
        <Icon name="branch" class="file-mention-icon" />
        <span class="file-mention-name">{t("prompt.worktrees.title")}</span>
        <span class="file-mention-dir">{t("prompt.worktrees.search")}</span>
      </>
    )
  if (item.type === "session")
    return (
      <>
        <Icon name="history" class="file-mention-icon" />
        <span class="file-mention-name">{item.session.title}</span>
        <span class="file-mention-dir">
          {item.session.worktreeName ?? formatRelativeDate(new Date(item.session.updated).toISOString())}
        </span>
      </>
    )
  return null
}
