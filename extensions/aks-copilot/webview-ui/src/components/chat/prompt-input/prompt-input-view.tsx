import { promptMentionOver } from "../../../utils/prompt-mention-drop"
import { ModelSelectorBase } from "../../shared/ModelSelector"
import { BrowserReferences } from "../BrowserReferences"
import { CodeContextChips } from "../CodeContextChips"
import { ReviewComments } from "../ReviewComments"
import { GoalHeader } from "../goal/GoalHeader"
import { MENTION_MODEL_TRIGGER } from "./constants"
import { PromptInputContext } from "./context"
import { PromptInputEditor } from "./prompt-input-editor"
import { PromptInputHint } from "./prompt-input-hint"
import { PromptInputImages } from "./prompt-input-images"
import { PromptInputMenus } from "./prompt-input-menus"
import { PromptInputProps } from "./types"
import { Show } from "solid-js"

export function PromptInputView($props: { input: PromptInputContext; props: PromptInputProps }) {
  const { input, props } = $props
  return (
      <div
      ref={input.containerRef}
      class="prompt-input-container"
      classList={{
        "prompt-input-container--dragging": input.imageAttach.dragging(),
        "prompt-input-container--mention-drop": promptMentionOver(),
      }}
      onDragOver={input.imageAttach.handleDragOver}
      onDragLeave={input.imageAttach.handleDragLeave}
      onDrop={(event) => {
        if (input.readonly()) {
          event.preventDefault()
          return
        }
        input.imageAttach.handleDrop(event)
      }}
    >
      <Show when={input.goal.active()}>
              <GoalHeader
                onCancel={() => {
                  input.goal.cancel()
                  input.textareaRef?.focus()
                }}
              />
            </Show>
      <Show when={input.contexts().length > 0}>
              <CodeContextChips
                contexts={input.contexts()}
                sessionID={input.sid()}
                onRemove={input.removeContext}
                onClear={() => {
                  if (!input.readonly()) input.clearContexts()
                }}
              />
            </Show>
      <Show when={input.reviewComments().length > 0}>
              <ReviewComments
                comments={input.reviewComments()}
                sessionID={input.sid()}
                onRemove={input.removeReviewComment}
                onClear={(ids) => {
                  if (!input.readonly()) input.replaceReviewComments(input.reviewComments().filter((item) => !ids.includes(item.id)))
                }}
              />
            </Show>
      <Show when={input.browsers().length > 0}>
              <div data-component="browser-references">
                <BrowserReferences
                  references={input.browsers()}
                  onRemove={input.remove}
                  onClear={() => {
                    if (!input.readonly()) input.clear()
                  }}
                />
              </div>
            </Show>
      <div class="mention-model-anchor" aria-hidden="true">
              <ModelSelectorBase
                value={null}
                trigger={MENTION_MODEL_TRIGGER}
                collapsed
                onSelect={(providerID, modelID) => {
                  if (providerID && modelID) input.mention.selectModelReference(providerID, modelID, input.adjustHeight)
                }}
                onCancel={() => {
                  input.mention.closeMention()
                  input.textareaRef?.focus()
                }}
              />
            </div>
      <PromptInputMenus input={input} props={props} />
      <PromptInputImages input={input} props={props} />
      <PromptInputEditor input={input} props={props} />
      <PromptInputHint input={input} props={props} />
    </div>
  )
}
