/** @jsxImportSource solid-js */
import { Show } from "solid-js"
import { Button } from "@aks-copilot/ui/button"
import { Icon } from "@aks-copilot/ui/icon"
import { IconButton } from "@aks-copilot/ui/icon-button"
import { Tooltip } from "@aks-copilot/ui/tooltip"
import { useLanguage } from "../../../src/context/language"
import { PRCommentBody } from "../PRCommentBody"
import { CopyButton } from "../CopyButton"
import { PRCommentTime } from "../PRCommentTime"
import { PRReactions } from "../PRReactions"
import { githubUrl, prConversationMarkdown, preview } from "../pr-comment-payload"
import type { PRConversationComment, PRReaction, PRReactionContent } from "../../../../src/webview-shared/pr-types.ts"
import { REVIEWER_ICON, REVIEWER_LABEL } from "./constants"

interface CardProps {
  projectId?: string
  worktreeId: string
  prNumber: number
  prUrl: string
  comment: PRConversationComment
  open: boolean
  sent: boolean
  dismissed: boolean
  activeTerminalId?: string
  onToggleOpen: () => void
  onSend: () => void
  onDismiss: () => void
  onOpenUrl?: () => void
  reactionError?: string
  reactions?: PRReaction[]
  reactionPending?: (content: PRReactionContent) => boolean
  onReaction?: (content: PRReactionContent, add: boolean) => void
}

export function PRConversationCard(props: CardProps) {
  const { t } = useLanguage()

  return (
    <div class="am-pr-comment" classList={{ "am-pr-comment-open": props.open }} data-thread-id={props.comment.id}>
      <button
        type="button"
        class="am-pr-comment-head am-pr-row"
        aria-expanded={props.open}
        onClick={props.onToggleOpen}
      >
        <Icon name={props.open ? "chevron-down" : "chevron-right"} size="small" class="am-pr-comment-chevron" />
        <Show when={props.comment.state}>
          {(state) => (
            <Icon
              name={REVIEWER_ICON[state()]}
              size="small"
              class="am-pr-comment-check"
              classList={{
                "am-pr-comment-tag-approved": state() === "approved",
                "am-pr-comment-tag-changes": state() === "changes_requested",
              }}
            />
          )}
        </Show>
        <span class="am-pr-comment-author">{props.comment.author}</span>
        <Show when={!props.open}>
          <span class="am-pr-comment-preview">{preview(props.comment.body)}</span>
        </Show>
        <div class="am-pr-comment-tags">
          <Show when={props.comment.state}>
            {(state) => (
              <span
                class="am-pr-comment-tag"
                classList={{
                  "am-pr-comment-tag-approved": state() === "approved",
                  "am-pr-comment-tag-changes": state() === "changes_requested",
                }}
              >
                {REVIEWER_LABEL[state()]}
              </span>
            )}
          </Show>
          <Show when={props.comment.isBot}>
            <span class="am-pr-comment-tag">bot</span>
          </Show>
          <Show when={props.dismissed}>
            <span class="am-pr-comment-tag">{t("agentManager.pr.conversation.dismiss")}</span>
          </Show>
          <Show when={props.sent}>
            <span class="am-pr-comment-tag am-pr-comment-tag-sent">{t("agentManager.pr.comment.sent")}</span>
          </Show>
          <PRCommentTime time={props.comment.createdAt} />
        </div>
      </button>

      <Show when={props.open}>
        <PRCommentBody comment={props.comment} target={props.comment.kind === "issue" ? props : undefined} />
        <Show when={props.reactionError}>{(err) => <div class="am-pr-comment-error">{err()}</div>}</Show>
        <div class="am-pr-comment-actions am-pr-row">
          <Button variant="primary" size="small" disabled={props.sent} onClick={props.onSend}>
            {props.sent
              ? t("agentManager.pr.comment.sent")
              : t(props.activeTerminalId ? "agentManager.pr.comment.sendToTerminal" : "agentManager.pr.fixWithKilo")}
          </Button>
          <Button variant="secondary" size="small" class="am-pr-comment-btn" onClick={props.onDismiss}>
            {props.dismissed ? t("agentManager.pr.conversation.restore") : t("agentManager.pr.conversation.dismiss")}
          </Button>
          <Show when={props.onReaction}>
            <PRReactions
              reactions={props.reactions ?? props.comment.reactions}
              pending={props.reactionPending}
              onToggle={(content, add) => props.onReaction?.(content, add)}
            />
          </Show>
          <span class="am-pr-comment-actions-gap" />
          <CopyButton text={prConversationMarkdown(props.comment)} label={t("agentManager.pr.comment.copy")} />
          <Show when={githubUrl(props.comment.url)}>
            {(url) => (
              <Tooltip value={t("agentManager.pr.comment.copyLink")} placement="top">
                <CopyButton text={url()} icon="link" label={t("agentManager.pr.comment.copyLink")} />
              </Tooltip>
            )}
          </Show>
          <Show when={props.onOpenUrl}>
            <Tooltip value={t("agentManager.pr.comment.openOnGitHub")} placement="top">
              <IconButton
                icon="square-arrow-top-right"
                size="small"
                variant="ghost"
                label={t("agentManager.pr.comment.openOnGitHub")}
                onClick={() => props.onOpenUrl?.()}
              />
            </Tooltip>
          </Show>
        </div>
      </Show>
      <div class="am-pr-comment-footer">
        <Button
          data-action="toggle-thread"
          variant="ghost"
          size="small"
          aria-expanded={props.open}
          onClick={props.onToggleOpen}
        >
          <Icon name={props.open ? "chevron-down" : "chevron-right"} size="small" />
          {t(props.open ? "agentManager.pr.comment.collapseThread" : "agentManager.pr.comment.expandThread")}
        </Button>
      </div>
    </div>
  )
}
