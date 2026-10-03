/** @jsxImportSource solid-js */
import { For, Show } from "solid-js"
import { Button } from "@aks-copilot/ui/button"
import { IconButton } from "@aks-copilot/ui/icon-button"
import { Spinner } from "@aks-copilot/ui/spinner"
import { TextField } from "@aks-copilot/ui/text-field"
import { Tooltip } from "@aks-copilot/ui/tooltip"
import { useLanguage } from "../../../src/context/language"
import { PRCommentMarkdown } from "../PRCommentMarkdown"
import { decisions } from "./store"
import type { CommentFormApi } from "./use-comment-form"

export function CompactTrigger(props: { api: CommentFormApi }) {
  const api = props.api
  return (
    <Button
      data-action="expand"
      class="am-pr-comment-input"
      variant="secondary"
      aria-label={api.label()}
      aria-expanded={false}
      onFocus={() => api.open()}
      onClick={() => api.open()}
    >
      {api.state().body || api.placeholder()}
    </Button>
  )
}

export function EditSummary(props: { api: CommentFormApi }) {
  const { t } = useLanguage()
  const api = props.api
  return (
    <Show when={api.state().sent !== "delete"}>
      <Show when={api.props.action === "edit"}>
        <div class="am-pr-comment-body">
          <PRCommentMarkdown text={api.props.action === "edit" ? api.props.body : ""} published={api.published()} />
        </div>
      </Show>
      <div class="am-pr-row am-pr-comment-form-buttons">
        <Show when={api.props.action !== "edit" || api.props.canEdit}>
          <Button
            data-action="edit"
            variant="secondary"
            size="small"
            disabled={!!api.state().pending}
            onClick={() => api.open()}
          >
            {api.label()}
          </Button>
        </Show>
        <Show when={api.props.action === "edit" && api.props.canDelete}>
          <Button
            data-action="delete"
            variant="secondary"
            size="small"
            disabled={!!api.state().pending}
            onClick={() => api.submit(true)}
          >
            <Show when={api.state().pending}>
              <Spinner class="am-pr-comment-spinner" />
            </Show>
            {t("common.delete")}
          </Button>
        </Show>
      </div>
    </Show>
  )
}

export function ReviewDecisions(props: { api: CommentFormApi }) {
  const { t } = useLanguage()
  const api = props.api
  return (
    <Show when={api.props.action === "review"}>
      <div class="am-pr-row am-pr-comment-form-buttons" role="group" aria-label={t("agentManager.pr.review.title")}>
        <For each={decisions}>
          {(item) => (
            <Button
              size="small"
              variant="secondary"
              data-action={item.action}
              aria-pressed={(api.state().event ?? "COMMENT") === item.event}
              disabled={!!api.state().pending || (item.event !== "COMMENT" && api.own())}
              onClick={() => api.patch({ event: item.event, sent: undefined })}
            >
              {t(item.label)}
            </Button>
          )}
        </For>
      </div>
      <Show when={api.own()}>
        <p>{t("agentManager.pr.review.own")}</p>
      </Show>
    </Show>
  )
}

function CommentToolbar(props: { api: CommentFormApi }) {
  const { t } = useLanguage()
  const api = props.api
  return (
    <div data-slot="comment-toolbar">
      <Button
        data-action="write"
        variant="ghost"
        size="small"
        aria-pressed={!api.state().preview}
        onClick={() => api.patch({ preview: false })}
      >
        {t("agentManager.pr.comment.write")}
      </Button>
      <Button
        data-action="preview"
        variant="ghost"
        size="small"
        aria-pressed={!!api.state().preview}
        onClick={() => api.patch({ preview: true })}
      >
        {t("agentManager.pr.comment.preview")}
      </Button>
      <Show when={api.suggestion()}>
        <span data-slot="comment-suggestion">
          <Tooltip value={t("agentManager.pr.comment.suggestion")} placement="top">
            <IconButton
              data-action="suggestion"
              icon="code"
              variant="ghost"
              size="small"
              aria-label={t("agentManager.pr.comment.suggestion")}
              disabled={!!api.state().pending || !!api.state().preview}
              onClick={api.suggest}
            />
          </Tooltip>
        </span>
      </Show>
    </div>
  )
}

function CommentInput(props: { api: CommentFormApi }) {
  const api = props.api
  return (
    <div hidden={!!api.state().preview}>
      <TextField
        ref={(node: HTMLInputElement) => api.setEditor(node)}
        multiline
        autoResize={!api.props.inline}
        label={api.label()}
        hideLabel
        placeholder={api.placeholder()}
        value={api.state().body}
        disabled={!!api.state().pending}
        onChange={(body: string) => {
          api.patch({ body, sent: undefined })
          if (api.props.action === "line" || api.props.action === "diff") api.props.onBodyChange?.(body)
        }}
        onKeyDown={(event: KeyboardEvent) => {
          if (event.isComposing || event.keyCode === 229) return
          if (api.props.action === "diff") {
            if (event.key !== "Enter" || event.shiftKey) return
            // Cmd/Ctrl+Enter saves the comment. Plain Enter sends it to aks_copilot,
            // and GitHub is never published from the keyboard.
            if (event.ctrlKey || event.metaKey) {
              event.preventDefault()
              api.saveLocal()
              return
            }
            if (api.destination() === "github") return
            event.preventDefault()
            api.sendKilo()
            return
          }
          if (event.key !== "Enter") return
          if (event.ctrlKey || event.metaKey) {
            event.preventDefault()
            api.submit()
            return
          }
        }}
      />
    </div>
  )
}

export function CommentEditorBody(props: { api: CommentFormApi }) {
  const { t } = useLanguage()
  const api = props.api
  return (
    <>
      <ReviewDecisions api={api} />
      <Show when={!api.props.inline}>
        <CommentToolbar api={api} />
      </Show>
      <CommentInput api={api} />
      <Show when={api.state().preview}>
        <div data-slot="comment-preview">
          <Show when={api.state().body.trim()} fallback={t("agentManager.pr.comment.previewEmpty")}>
            <PRCommentMarkdown text={api.state().body} />
          </Show>
        </div>
      </Show>
    </>
  )
}
