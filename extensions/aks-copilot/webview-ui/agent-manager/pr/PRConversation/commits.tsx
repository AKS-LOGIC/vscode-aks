/** @jsxImportSource solid-js */
import { For, Show } from "solid-js"
import { Icon } from "@aks-copilot/ui/icon"
import { useLanguage } from "../../../src/context/language"
import { PRCommentTime } from "../PRCommentTime"
import { githubUrl } from "../pr-comment-payload"
import type { PRCommitItem } from "../../../../src/webview-shared/pr-types.ts"

export function CommitRow(props: { commit: PRCommitItem; onOpenUrl?: (url: string) => void }) {
  const href = () => githubUrl(props.commit.url)
  const open = () => {
    const url = href()
    if (url) props.onOpenUrl?.(url)
  }
  return (
    <div class="am-pr-timeline-row am-pr-row" data-timeline-row>
      <Icon name="git-commit" size="small" class="am-pr-timeline-icon" />
      <Show when={href() && props.onOpenUrl} fallback={<span class="am-pr-timeline-sha">{props.commit.short}</span>}>
        <button type="button" class="am-pr-timeline-sha am-pr-timeline-link" onClick={open}>
          {props.commit.short}
        </button>
      </Show>
      <span class="am-pr-timeline-label" title={props.commit.message}>
        {props.commit.message}
      </span>
      <PRCommentTime time={props.commit.createdAt} />
    </div>
  )
}

export function CommitGroup(props: {
  commits: PRCommitItem[]
  open: boolean
  onToggle: () => void
  onOpenUrl?: (url: string) => void
}) {
  const { t } = useLanguage()
  const count = () => props.commits.length
  const latest = () => props.commits.at(-1)
  return (
    <Show when={count() > 1} fallback={<CommitRow commit={props.commits[0]!} onOpenUrl={props.onOpenUrl} />}>
      <div class="am-pr-timeline-group">
        <button
          type="button"
          class="am-pr-timeline-row am-pr-row am-pr-timeline-toggle"
          data-timeline-row
          aria-expanded={props.open}
          onClick={props.onToggle}
        >
          <Icon name={props.open ? "chevron-down" : "chevron-right"} size="small" class="am-pr-timeline-chevron" />
          <Icon name="git-commit" size="small" class="am-pr-timeline-icon" />
          <span class="am-pr-timeline-label">
            {t("agentManager.pr.timeline.commits", { author: props.commits[0]!.author, count: count() })}
          </span>
          <PRCommentTime time={latest()?.createdAt} />
        </button>
        <Show when={props.open}>
          <div class="am-pr-timeline-children">
            <For each={props.commits}>{(commit) => <CommitRow commit={commit} onOpenUrl={props.onOpenUrl} />}</For>
          </div>
        </Show>
      </div>
    </Show>
  )
}
