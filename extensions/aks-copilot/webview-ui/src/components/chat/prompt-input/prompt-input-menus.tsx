import { skill as isSkill } from "../../../hooks/useSlashCommand"
import { SessionMentionPicker } from "../SessionMentionPicker"
import { WorktreeMentionPicker } from "../WorktreeMentionPicker"
import { PromptInputContext } from "./context"
import { MentionItemContent } from "./mention-item-content"
import { PromptInputProps } from "./types"
import { For, Show } from "solid-js"

export function PromptInputMenus($props: { input: PromptInputContext; props: PromptInputProps }) {
  const { input, props } = $props
  return (
      <>
      <Show when={input.mention.showMention()}>
              <div class="file-mention-dropdown" ref={input.dropdownRef}>
                <Show
                  when={!input.mention.sessionPicker()}
                  fallback={
                    <SessionMentionPicker
                      sessions={input.mention.sessionCandidates()}
                      onSelect={(picked) => {
                        if (input.textareaRef) input.mention.selectSession(picked, input.textareaRef, input.setText, input.adjustHeight)
                      }}
                      onClose={() => {
                        input.mention.closeMention()
                        input.textareaRef?.focus()
                      }}
                    />
                  }
                >
                  <Show
                    when={!input.mention.worktreePicker() && input.mention.mentionResults().length > 0}
                    fallback={
                      <Show
                        when={input.mention.worktreePicker()}
                        fallback={<div class="file-mention-empty">No files or folders found</div>}
                      >
                        <WorktreeMentionPicker
                          worktrees={input.mention.worktreeCandidates()}
                          onSelect={(picked) => {
                            if (input.textareaRef) input.mention.selectWorktree(picked, input.textareaRef, input.setText, input.adjustHeight)
                          }}
                          onClose={() => {
                            input.mention.closeMention()
                            input.textareaRef?.focus()
                          }}
                        />
                      </Show>
                    }
                  >
                    <For each={input.mention.mentionResults()}>
                      {(item, index) => (
                        <>
                          <div
                            class="file-mention-item"
                            data-type={item.type}
                            classList={{ "file-mention-item--active": index() === input.mention.mentionIndex() }}
                            onMouseDown={(e) => {
                              e.preventDefault()
                              if (input.textareaRef) input.mention.selectMention(item, input.textareaRef, input.setText, input.adjustHeight)
                            }}
                            onMouseEnter={() => input.mention.setMentionIndex(index())}
                          >
                            <MentionItemContent item={item} />
                          </div>
                          <Show when={input.divides(index())}>
                            <div class="file-mention-separator" />
                          </Show>
                        </>
                      )}
                    </For>
                  </Show>
                </Show>
              </div>
            </Show>
      <Show when={input.slash.show()}>
              <div class="slash-command-dropdown" ref={input.slashDropdownRef}>
                <Show when={input.slash.results().length > 0} fallback={<div class="slash-command-empty">No commands found</div>}>
                  {(() => {
                    const all = input.slash.results()
                    const actions = all.filter((c) => c.action)
                    const commands = all.filter((c) => !c.action && !isSkill(c))
                    const skills = all.filter(isSkill)
                    // results() is ordered actions, commands, skills; keyboard indexes follow that order.
                    const groups = [
                      { label: "Actions", items: actions, offset: 0 },
                      { label: "Commands", items: commands, offset: actions.length },
                      { label: "Skills", items: skills, offset: actions.length + commands.length },
                    ].filter((group) => group.items.length > 0)
                    return (
                      <For each={groups}>
                        {(group, g) => (
                          <>
                            <Show when={g() > 0}>
                              <div class="slash-command-separator" />
                            </Show>
                            <div class="slash-command-group-label">{group.label}</div>
                            <For each={group.items}>
                              {(cmd, idx) => (
                                <div
                                  class="slash-command-item"
                                  classList={{ "slash-command-item--active": idx() + group.offset === input.slash.index() }}
                                  onMouseDown={(e) => {
                                    e.preventDefault()
                                    if (input.textareaRef) input.slash.select(cmd, input.textareaRef, input.setText, input.adjustHeight)
                                  }}
                                  onMouseEnter={() => input.slash.setIndex(idx() + group.offset)}
                                >
                                  <span class="slash-command-name">/{cmd.name}</span>
                                  <Show when={cmd.description}>
                                    <span class="slash-command-desc">{cmd.description}</span>
                                  </Show>
                                </div>
                              )}
                            </For>
                          </>
                        )}
                      </For>
                    )
                  })()}
                </Show>
              </div>
            </Show>
      </>
  )
}
