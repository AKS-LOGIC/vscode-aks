/** @jsxImportSource solid-js */
import { For, Show } from "solid-js"
import { isMac } from "./types"
import { PromptImages, PromptMentions, PromptSlash } from "./prompt-menus"
import { PromptHint } from "./prompt-hint"
import type { NewWorktreeContext } from "./context"

export function PromptPanel(props: { ctx: NewWorktreeContext }) {
  const ctx = props.ctx
  const imageAttach = ctx.imageAttach
  return (
    <div
      ref={(el: HTMLDivElement) => (ctx.containerRef = el)}
      class="prompt-input-container am-prompt-input-container"
      classList={{ "prompt-input-container--dragging": imageAttach.dragging() }}
      onDragOver={imageAttach.handleDragOver}
      onDragLeave={imageAttach.handleDragLeave}
      onDrop={imageAttach.handleDrop}
    >
      <PromptMentions ctx={ctx} />
      <PromptSlash ctx={ctx} />
      <PromptImages ctx={ctx} />
      <div class="prompt-input-wrapper am-prompt-input-wrapper">
        <div class="prompt-input-ghost-wrapper am-prompt-input-ghost-wrapper">
          <div
            class="prompt-input-highlight-overlay"
            ref={(el: HTMLDivElement) => (ctx.highlightRef = el)}
            aria-hidden="true"
            dir="auto"
          >
            <For each={ctx.mentionSegments()}>
              {(seg: any) => (
                <Show when={seg.mention} fallback={<span>{seg.text}</span>}>
                  <span class="prompt-input-file-mention">{seg.text}</span>
                </Show>
              )}
            </For>
            <Show when={ctx.prompt().endsWith("\n")}>
              <br />
            </Show>
          </div>
          <textarea
            ref={(el: HTMLTextAreaElement) => (ctx.textareaRef = el)}
            class="prompt-input am-prompt-input"
            placeholder={ctx.t(
              isMac ? "agentManager.dialog.promptPlaceholder.mac" : "agentManager.dialog.promptPlaceholder.other",
            )}
            value={ctx.prompt()}
            onInput={(e) => {
              const val = e.currentTarget.value
              ctx.cancel()
              ctx.setPrompt(val)
              ctx.persistPrompt(val)
              ctx.adjustHeight()
              if (ctx.goalMode()) ctx.slash.close()
              else ctx.slash.onInput(val, e.currentTarget.selectionStart ?? val.length)
              ctx.mention.onInput(val, e.currentTarget.selectionStart ?? val.length)
            }}
            onKeyDown={ctx.onKey}
            onKeyUp={ctx.speechUp}
            onPaste={(e) => imageAttach.handlePaste(e)}
            onScroll={ctx.syncHighlight}
            rows={3}
            dir="auto"
          />
        </div>
      </div>
      <PromptHint ctx={ctx} />
    </div>
  )
}
