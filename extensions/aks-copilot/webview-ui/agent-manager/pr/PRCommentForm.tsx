import { Show } from "solid-js"
import { useLanguage } from "../../src/context/language"
import { CommentActions, DiffActions } from "./PRCommentForm/actions"
import { CommentEditorBody, CompactTrigger, EditSummary } from "./PRCommentForm/editor"
import { useCommentForm } from "./PRCommentForm/use-comment-form"
import type { Props } from "./PRCommentForm/types"

// The form supports diff, inline, reply, edit, and review actions in one shared UI.
// eslint-disable-next-line complexity
export function PRCommentForm(props: Props) {
  const { t } = useLanguage()
  const api = useCommentForm(props)

  return (
    <div class="am-pr-comment-composer" data-action={props.action} data-inline={props.inline || undefined}>
      <Show when={!api.compact() || api.expanded()} fallback={<CompactTrigger api={api} />}>
        <Show when={props.action !== "edit" || api.state().open} fallback={<EditSummary api={api} />}>
          <div data-slot="comment-editor">
            <CommentEditorBody api={api} />
            <Show when={props.action === "diff"}>
              <DiffActions api={api} />
            </Show>
            <Show when={props.action !== "diff"}>
              <CommentActions api={api} />
            </Show>
          </div>
        </Show>
      </Show>
      <Show when={props.inline && props.action === "line" && props.closed}>
        <div class="am-pr-comment-error" role="status">
          {t("diffViewer.comment.unavailable")}
        </div>
      </Show>
      <Show when={(!api.compact() || api.expanded()) && api.state().error}>
        {(error) => (
          <div class="am-pr-comment-error" role="alert">
            {t(
              props.action === "reply" ? "agentManager.pr.comment.replyFailed" : "agentManager.pr.comment.actionFailed",
              { error: error() },
            )}
          </div>
        )}
      </Show>
      <Show when={api.state().sent}>
        <span role="status">
          {t(
            api.state().sent === "review"
              ? "agentManager.pr.review.submitted"
              : api.state().sent === "reply"
                ? "agentManager.pr.comment.replySent"
                : api.state().sent === "create" || api.state().sent === "line"
                  ? "agentManager.pr.comment.added"
                  : api.state().sent === "delete"
                    ? "agentManager.pr.comment.deleted"
                    : "agentManager.pr.comment.updated",
          )}
        </span>
      </Show>
    </div>
  )
}
