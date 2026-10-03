/** @jsxImportSource solid-js */
import { For, Show } from "solid-js"
import { ModelSelectorBase } from "../../src/components/shared/ModelSelector"
import { SessionMentionPicker } from "../../src/components/chat/SessionMentionPicker"
import { WorktreeMentionPicker } from "../../src/components/chat/WorktreeMentionPicker"
import { GoalHeader } from "../../src/components/chat/goal/GoalHeader"
import { useLanguage } from "../../src/context/language"
import { WORKTREE_MENTION_MODEL_TRIGGER } from "./types"
import { MentionRow } from "./mention-row"
import type { NewWorktreeContext } from "./context"

export function PromptMentions(props: { ctx: NewWorktreeContext }) {
  const ctx = props.ctx
  const mention = ctx.mention
  return (
    <>
      <div class="mention-model-anchor" aria-hidden="true">
        <ModelSelectorBase
          value={null}
          trigger={WORKTREE_MENTION_MODEL_TRIGGER}
          collapsed
          placement="top-start"
          portal={false}
          deferDismiss
          onSelect={(providerID: string, modelID: string) => {
            if (providerID && modelID) mention.selectModelReference(providerID, modelID)
          }}
          onCancel={() => {
            mention.closeMention()
            ctx.restorePrompt()
          }}
        />
      </div>
      <Show when={mention.showMention()}>
        <div class="file-mention-dropdown am-mention-dropdown" data-component="popover-content">
          <Show
            when={!mention.sessionPicker()}
            fallback={
              <SessionMentionPicker
                sessions={mention.sessionCandidates()}
                onSelect={(picked: any) => {
                  if (ctx.textareaRef) mention.selectSession(picked, ctx.textareaRef, ctx.setPromptValue, ctx.restorePrompt)
                }}
                onClose={() => {
                  mention.closeMention()
                  ctx.restorePrompt()
                }}
              />
            }
          >
            <Show
              when={!mention.worktreePicker()}
              fallback={
                <WorktreeMentionPicker
                  worktrees={mention.worktreeCandidates()}
                  onSelect={(picked: any) => {
                    if (ctx.textareaRef)
                      mention.selectWorktree(picked, ctx.textareaRef, ctx.setPromptValue, ctx.restorePrompt)
                  }}
                  onClose={() => {
                    mention.closeMention()
                    ctx.restorePrompt()
                  }}
                />
              }
            >
              <Show
                when={mention.mentionResults().length > 0}
                fallback={<div class="file-mention-empty">No mentions found</div>}
              >
                <For each={mention.mentionResults()}>
                  {(item: any, index: () => number) => (
                    <div
                      class="file-mention-item"
                      data-type={item.type}
                      classList={{ "file-mention-item--active": index() === mention.mentionIndex() }}
                      onMouseDown={(e) => {
                        e.preventDefault()
                        if (ctx.textareaRef)
                          mention.selectMention(item, ctx.textareaRef, ctx.setPromptValue, ctx.restorePrompt)
                      }}
                      onMouseEnter={() => mention.setMentionIndex(index())}
                    >
                      <MentionRow item={item} />
                    </div>
                  )}
                </For>
              </Show>
            </Show>
          </Show>
        </div>
      </Show>
    </>
  )
}

export function PromptSlash(props: { ctx: NewWorktreeContext }) {
  const ctx = props.ctx
  const slash = ctx.slash
  return (
    <>
      <Show when={ctx.goalMode()}>
        <GoalHeader onCancel={() => ctx.setGoalMode(false)} />
      </Show>
      <Show when={slash.show()}>
        <div class="slash-command-dropdown am-slash-command-dropdown" data-component="popover-content">
          <Show
            when={slash.results().length > 0}
            fallback={<div class="slash-command-empty">No commands found</div>}
          >
            <For each={slash.results()}>
              {(cmd: any, index: () => number) => (
                <div
                  class="slash-command-item"
                  classList={{ "slash-command-item--active": index() === slash.index() }}
                  onMouseDown={(e) => {
                    e.preventDefault()
                    if (ctx.textareaRef) slash.select(cmd, ctx.textareaRef, ctx.setPromptValue, ctx.restorePrompt)
                  }}
                  onMouseEnter={() => slash.setIndex(index())}
                >
                  <span class="slash-command-name">/{cmd.name}</span>
                  <Show when={cmd.description}>
                    <span class="slash-command-desc">{cmd.description}</span>
                  </Show>
                </div>
              )}
            </For>
          </Show>
        </div>
      </Show>
    </>
  )
}

export function PromptImages(props: { ctx: NewWorktreeContext }) {
  const { t } = useLanguage()
  const ctx = props.ctx
  const imageAttach = ctx.imageAttach
  return (
    <Show when={imageAttach.images().length > 0}>
      <div class="image-attachments">
        <For each={imageAttach.images()}>
          {(img: any) => (
            <div class="image-attachment">
              <img
                src={img.dataUrl}
                alt={img.filename}
                title={img.filename}
                onClick={() =>
                  ctx.vscode.postMessage({ type: "previewImage", dataUrl: img.dataUrl, filename: img.filename })
                }
              />
              <button
                type="button"
                class="image-attachment-remove"
                onClick={() => imageAttach.remove(img.id)}
                aria-label={t("agentManager.dialog.removeImage")}
              >
                ×
              </button>
            </div>
          )}
        </For>
      </div>
    </Show>
  )
}
