import { isPathMention } from "../prompt-input-utils"
import { PromptInputContext } from "./context"
import { PromptInputProps } from "./types"
import { Index, Show } from "solid-js"

export function PromptInputEditor($props: { input: PromptInputContext; props: PromptInputProps }) {
  const { input, props } = $props
  return (
      <div class="prompt-input-wrapper">
              <div class="prompt-input-ghost-wrapper">
                <div class="prompt-input-highlight-overlay" ref={input.highlightRef} aria-hidden="true" dir="auto">
                  <Index each={input.paste.segments(input.text(), input.highlightMentions())}>
                    {(seg) => (
                      <Show
                        when={seg().kind !== "paste"}
                        fallback={
                          <span
                            class="prompt-input-paste"
                            title={input.language.t("prompt.paste.expand")}
                            onClick={(e) => {
                              if (input.readonly()) return
                              if (!input.textareaRef) return
                              e.preventDefault()
                              e.stopPropagation()
                              input.paste.expand(seg().paste!, input.textareaRef, input.setText, () => {
                                // A large expansion writes the textarea value directly
                                // and skips the input handler. Reset the enhance and
                                // history state a manual edit would reset, but leave
                                // mention, slash, and ghost alone: restored paste
                                // content is not new input, so it should not rerun
                                // autocomplete or request a suggestion.
                                input.preEnhanceText = null
                                input.preEnhancePastes = null
                                input.history.reset()
                                input.adjustHeight()
                                input.syncHighlightScroll()
                              })
                            }}
                          >
                            {seg().text}
                          </span>
                        }
                      >
                        <Show when={seg().kind === "mention"} fallback={<span>{seg().text}</span>}>
                          <span
                            class="prompt-input-file-mention"
                            classList={{
                              "prompt-input-file-mention--file": isPathMention(seg().text) && !input.isModelMention(seg().text),
                            }}
                            onClick={(e) => {
                              if (!isPathMention(seg().text)) return
                              if (input.isModelMention(seg().text)) return
                              if (input.mention.mentionedSessions().has(seg().text.replace(/^@/, ""))) return
                              e.preventDefault()
                              e.stopPropagation()
                              input.vscode.postMessage({ type: "openFile", filePath: seg().text.replace(/^@/, "") })
                            }}
                          >
                            {seg().text}
                          </span>
                        </Show>
                      </Show>
                    )}
                  </Index>
                  <Show when={input.ghost.text()}>
                    <span class="prompt-input-ghost-text">{input.ghost.text()}</span>
                  </Show>
                  {/* A <div> with white-space: pre-wrap collapses a trailing newline,
                      but a <textarea> renders it as a real empty line. This <br> is
                      added in that case so the overlay and textarea heights match. */}
                  <Show when={input.text().endsWith("\n")}>
                    <br />
                  </Show>
                </div>
                <textarea
                  ref={input.textareaRef}
                  class="prompt-input"
                  classList={{ "prompt-input--disabled": !input.server.isConnected() || input.readonly() }}
                  placeholder={input.placeholder()}
                  value={input.text()}
                  onBeforeInput={(e) => input.paste.beforeInput(e, input.textareaRef)}
                  onInput={input.handleInput}
                  onKeyDown={(e) => {
                    if (input.speechDown(e)) return
                    if (input.undo(e)) return
                    input.handleKeyDown(e)
                  }}
                  onKeyUp={(e) => {
                    if (input.speechUp(e)) return
                    input.syncGhost()
                  }}
                  onPaste={input.handlePaste}
                  onCopy={(e) => {
                    if (input.paste.clipboard(e, input.textareaRef, input.setText)) input.syncGhost()
                  }}
                  onCut={(e) => {
                    if (!input.paste.clipboard(e, input.textareaRef, input.setText, true)) return
                    input.adjustHeight()
                    input.syncHighlightScroll()
                    input.syncGhost()
                  }}
                  onClick={input.syncGhost}
                  onFocus={() => {
                    input.hold.claim()
                    input.syncGhost()
                    props.onFocusChange?.(true)
                  }}
                  onBlur={() => {
                    input.hold.release()
                    input.syncGhost()
                    props.onFocusChange?.(false)
                  }}
                  onSelect={() => {
                    input.syncGhost()
                    if (input.textareaRef) input.mention.snapSelection(input.textareaRef)
                  }}
                  onScroll={input.syncHighlightScroll}
                  aria-disabled={!input.server.isConnected() || input.readonly()}
                  readOnly={input.readonly()}
                  rows={1}
                  dir="auto"
                />
              </div>
            </div>
  )
}
