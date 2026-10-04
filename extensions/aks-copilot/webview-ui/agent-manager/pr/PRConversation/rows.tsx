/** @jsxImportSource solid-js */
import { useLanguage } from "../../../src/context/language"
import { PRTimelineRow } from "../PRTimelineRow"
import type { PRConversationComment, PREventItem } from "../../../../src/webview-shared/pr-types.ts"
import { EVENT_ICON, REVIEWER_ICON } from "./constants"

export function EventRow(props: { item: PREventItem }) {
  const { t } = useLanguage()
  const label = () => {
    const item = props.item
    switch (item.event) {
      case "merged":
        return t("agentManager.pr.timeline.merged", { actor: item.actor, branch: item.detail ?? "" })
      case "closed":
        return t("agentManager.pr.timeline.closed", { actor: item.actor })
      case "reopened":
        return t("agentManager.pr.timeline.reopened", { actor: item.actor })
      case "force_pushed":
        return t("agentManager.pr.timeline.forcePushed", { actor: item.actor, detail: item.detail ?? "" })
    }
  }
  return <PRTimelineRow icon={EVENT_ICON[props.item.event]} label={label()} time={props.item.createdAt} />
}

export function ReviewRow(props: { comment: PRConversationComment }) {
  const { t } = useLanguage()
  const key = () =>
    props.comment.state === "approved"
      ? "agentManager.pr.timeline.approved"
      : props.comment.state === "changes_requested"
        ? "agentManager.pr.timeline.changesRequested"
        : "agentManager.pr.timeline.commented"
  return (
    <PRTimelineRow
      icon={REVIEWER_ICON[props.comment.state ?? "commented"]}
      label={t(key(), { author: props.comment.author })}
      time={props.comment.createdAt}
    />
  )
}
