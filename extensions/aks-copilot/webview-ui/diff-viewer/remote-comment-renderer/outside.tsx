import { For, Show, type Component } from "solid-js"
import { useLanguage } from "../../src/context/language"
import type { RemoteCommentController } from "./types"

interface OutsideProps {
  controller: RemoteCommentController
}

export const RemoteCommentsOutside: Component<OutsideProps> = (props) => {
  const { t } = useLanguage()
  return (
    <Show when={props.controller.outside().length > 0}>
      <section class="am-remote-comments-outside" data-remote-outside="true">
        <div class="am-remote-comments-outside-title">{t("agentManager.pr.comment.unplaced")}</div>
        <div class="am-remote-comments-outside-hint">{t("agentManager.pr.comment.unplacedHint")}</div>
        <div class="am-remote-comments-outside-list">
          <For each={props.controller.outside()}>
            {(id) => (
              <div class="am-remote-comment-outside" data-remote-thread-id={id}>
                {props.controller.card(id, false)}
              </div>
            )}
          </For>
        </div>
      </section>
    </Show>
  )
}
