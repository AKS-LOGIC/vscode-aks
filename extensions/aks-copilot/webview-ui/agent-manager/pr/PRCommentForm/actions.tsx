/** @jsxImportSource solid-js */
import { Show } from "solid-js"
import { Button } from "@aks-copilot/ui/button"
import { DropdownMenu } from "@aks-copilot/ui/dropdown-menu"
import { Icon } from "@aks-copilot/ui/icon"
import { Spinner } from "@aks-copilot/ui/spinner"
import { useLanguage } from "../../../src/context/language"
import type { CommentFormApi } from "./use-comment-form"

export function DiffActions(props: { api: CommentFormApi }) {
  const { t } = useLanguage()
  const api = props.api
  return (
    <>
      <div class="am-pr-comment-actions am-pr-row" data-slot="comment-actions">
        <Button data-action="save" variant="secondary" size="small" disabled={!api.ready()} onClick={api.saveLocal}>
          {t("common.save")}
        </Button>
        <Button
          data-action="cancel"
          variant="secondary"
          size="small"
          disabled={!!api.state().pending}
          onClick={api.cancel}
        >
          {t("common.cancel")}
        </Button>
        <span data-slot="comment-actions-gap" />
        <Button
          data-action={api.state().preview ? "write" : "preview"}
          variant="ghost"
          size="small"
          aria-pressed={!!api.state().preview}
          onClick={() => {
            api.patch({ preview: !api.state().preview })
            if (!api.state().preview) api.focusEditor()
          }}
        >
          {t(api.state().preview ? "agentManager.pr.comment.write" : "agentManager.pr.comment.preview")}
        </Button>
        <Show
          when={api.github()}
          fallback={
            <Button
              data-action="send-kilo"
              variant="primary"
              size="small"
              disabled={!api.ready()}
              onClick={api.sendKilo}
            >
              {t("diffViewer.comment.sendToKilo")}
            </Button>
          }
        >
          {(pr) => (
            <div class="am-split-button" data-variant="primary" data-disabled={!api.ready() ? "" : undefined}>
              <Button
                data-action="send-primary"
                data-destination={api.destination()}
                variant="primary"
                size="small"
                disabled={!api.ready() || (api.destination() === "github" && pr().closed)}
                aria-busy={!!api.state().pending}
                onClick={api.sendPrimary}
              >
                <Show when={api.state().pending}>
                  <Spinner class="am-pr-comment-spinner" />
                </Show>
                {api.destination() === "github"
                  ? t("diffViewer.comment.sendToGithub", { number: pr().prNumber })
                  : t("diffViewer.comment.sendToKilo")}
              </Button>
              <DropdownMenu gutter={4} placement="bottom-end">
                <DropdownMenu.Trigger
                  class="am-split-arrow"
                  disabled={!!api.state().pending}
                  aria-label={t("diffViewer.comment.chooseDestination")}
                >
                  <Icon name="chevron-down" size="small" />
                </DropdownMenu.Trigger>
                <DropdownMenu.Portal>
                  <DropdownMenu.Content class="am-split-menu">
                    <DropdownMenu.Item
                      onSelect={() => {
                        if (api.props.action !== "diff") return
                        api.patch({ destination: "local" })
                        api.props.onDestinationChange?.("local")
                      }}
                    >
                      <span class="am-menu-check" aria-hidden="true">
                        <Show when={api.destination() !== "github"}>
                          <Icon name="check" size="small" />
                        </Show>
                      </span>
                      <DropdownMenu.ItemLabel>{t("diffViewer.comment.sendToKilo")}</DropdownMenu.ItemLabel>
                    </DropdownMenu.Item>
                    <DropdownMenu.Item
                      disabled={pr().closed}
                      onSelect={() => {
                        if (api.props.action !== "diff") return
                        api.patch({ destination: "github" })
                        api.props.onDestinationChange?.("github")
                      }}
                    >
                      <span class="am-menu-check" aria-hidden="true">
                        <Show when={api.destination() === "github"}>
                          <Icon name="check" size="small" />
                        </Show>
                      </span>
                      <DropdownMenu.ItemLabel>
                        {t("diffViewer.comment.sendToGithub", { number: pr().prNumber })}
                      </DropdownMenu.ItemLabel>
                    </DropdownMenu.Item>
                  </DropdownMenu.Content>
                </DropdownMenu.Portal>
              </DropdownMenu>
            </div>
          )}
        </Show>
      </div>
      <Show when={api.destination() === "github" && api.github()?.closed}>
        <div class="am-pr-comment-error" role="status">
          {t("diffViewer.comment.unavailable")}
        </div>
      </Show>
    </>
  )
}

export function CommentActions(props: { api: CommentFormApi }) {
  const { t } = useLanguage()
  const api = props.api
  return (
    <div class="am-pr-comment-actions am-pr-row">
      <Show when={api.props.inline}>
        <Button
          data-action={api.state().preview ? "write" : "preview"}
          variant="ghost"
          size="small"
          aria-pressed={!!api.state().preview}
          onClick={() => {
            api.patch({ preview: !api.state().preview })
            if (!api.state().preview) api.focusEditor()
          }}
        >
          {t(api.state().preview ? "agentManager.pr.comment.write" : "agentManager.pr.comment.preview")}
        </Button>
        <span data-slot="comment-actions-gap" />
      </Show>
      <Button data-action="submit" variant="primary" size="small" disabled={!api.ready()} onClick={() => api.submit()}>
        <Show when={api.state().pending}>
          <Spinner class="am-pr-comment-spinner" />
        </Show>
        {api.state().pending
          ? t("agentManager.pr.comment.replySending")
          : api.props.inline && api.props.action === "line"
            ? t("diffViewer.comment.postToGithub")
            : api.props.action === "reply"
              ? t("agentManager.pr.comment.reply")
              : api.props.action === "review"
                ? t("agentManager.pr.review.title")
                : api.props.action === "create" || api.props.action === "line"
                  ? t("agentManager.pr.comment.addSubmit")
                  : t("common.save")}
      </Button>
      <Show when={api.cancellable()}>
        <Button
          data-action="cancel"
          variant="secondary"
          size="small"
          disabled={!!api.state().pending}
          onClick={api.cancel}
        >
          {t("common.cancel")}
        </Button>
      </Show>
      <Show when={api.props.action === "line"}>
        <Button
          data-action="discard"
          variant="secondary"
          size="small"
          disabled={!!api.state().pending}
          onClick={() => {
            api.patch({ body: "", error: undefined, preview: false, sent: undefined })
            if (api.props.action === "line") api.props.onCancel()
          }}
        >
          {t(api.props.inline ? "common.cancel" : "agentManager.pr.review.discard")}
        </Button>
      </Show>
    </div>
  )
}
