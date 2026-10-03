/**
 * MentionItemContent
 * Renders one file/mention entry inside the `@` autocomplete dropdown.
 */

import { FileIcon } from "@aks-copilot/ui/file-icon"
import { Icon } from "@aks-copilot/ui/icon"
import { useLanguage } from "../../../context/language"
import { formatRelativeDate } from "../../../utils/date"
import type { MentionResult } from "../../../hooks/file-mention-utils"
import { dirName, fileName } from "../prompt-input-utils"

export function MentionItemContent(props: { item: MentionResult }) {
  const item = props.item
  const language = useLanguage()
  if (item.type === "terminal")
    return (
      <>
        <Icon name="console" class="file-mention-icon" />
        <span class="file-mention-name">{item.label}</span>
        <span class="file-mention-dir">{item.description}</span>
      </>
    )
  if (item.type === "git-changes" || item.type === "worktrees")
    return (
      <>
        <Icon name="branch" class="file-mention-icon" />
        <span class="file-mention-name">
          {item.type === "worktrees" ? language.t("prompt.worktrees.title") : item.label}
        </span>
        <span class="file-mention-dir">
          {item.type === "worktrees" ? language.t("prompt.worktrees.search") : item.description}
        </span>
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
  if (item.type === "model")
    return (
      <>
        <Icon name="models" class="file-mention-icon" />
        <span class="file-mention-name">{item.label}</span>
        <span class="file-mention-dir">{item.description}</span>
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
  if (item.type === "file-picker")
    return (
      <>
        <Icon name="folder" class="file-mention-icon" />
        <span class="file-mention-name">{item.label}</span>
        <span class="file-mention-dir">{item.description}</span>
      </>
    )
  return (
    <>
      <FileIcon
        node={{ path: item.value, type: item.type === "folder" ? "directory" : "file" }}
        class="file-mention-icon"
      />
      <span class="file-mention-name">
        {item.type === "folder" ? `${fileName(item.value)}/` : fileName(item.value)}
      </span>
      <span class="file-mention-dir">{dirName(item.value)}</span>
    </>
  )
}
