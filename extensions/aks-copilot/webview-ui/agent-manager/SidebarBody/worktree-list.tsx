import { For, Show, createMemo, createSignal } from "solid-js"
import { Icon } from "@aks-copilot/ui/icon"
import {
  DragDropProvider,
  DragDropSensors,
  DragOverlay,
  SortableProvider,
  createSortable,
  type DragEvent,
} from "@thisbeyond/solid-dnd"
import type { WorktreeState } from "../../src/types/messages"
import { adjacentHint } from "../navigate"
import { applyTabOrder, reorderTabs } from "../tab-order"
import { buildTopLevelItems, isGroupEnd, isGroupStart, isGrouped } from "../section-helpers"
import { createWorktreeCompletion } from "../worktree-completion"
import { worktreeDropReference } from "../worktree-references"
import { beginPromptMentionDrop, endPromptMentionDrop } from "../../src/utils/prompt-mention-drop"
import { outsideSidebar, sectionAwareDetector } from "../section-dnd"
import { ConstrainDragXAxis } from "../constrain-drag-x"
import { useVSCode } from "../../src/context/vscode"
import SectionHeader from "../SectionHeader"
import { WorktreeItem, actionable } from "../WorktreeItem"
import { useBaseUpdate } from "../update-from-base"
import type { SidebarBodyProps } from "../SidebarBody"

/** Sortable worktree/section list for the legacy single-project sidebar. */
export function WorktreeList(props: SidebarBodyProps) {
  const completion = createWorktreeCompletion(props.sortedWorktrees, () => props.projectId, props.worktreeLabel)
  const sorted = completion.rows
  const ungrouped = createMemo(() => sorted().filter((wt) => !wt.sectionId))
  const top = createMemo(() => buildTopLevelItems(props.sections(), ungrouped(), sorted(), props.sidebarWorktreeOrder()))
  const vscode = useVSCode()
  const updateBase = useBaseUpdate()
  // Captured at worktree drag start so a release outside the sidebar, or a drop
  // on the prompt, can undo a reorder applied while passing over sibling rows.
  let origin: string[] | undefined
  const post = vscode.postMessage.bind(vscode)

  return (
    <>
      <Show when={!props.isGitRepo()}>
        <div class="am-not-git-notice">
          <Icon name="warning" size="small" />
          <span>{props.t("agentManager.notGitRepo")}</span>
        </div>
      </Show>
      <Show when={props.isGitRepo()}>
        {(() => {
          const [renamingWt, setRenamingWt] = createSignal<string | null>(null)
          const [renameValue, setRenameValue] = createSignal("")

          const startRename = (wtId: string, current: string) => {
            setRenamingWt(wtId)
            setRenameValue(current)
          }

          let cancelled = false

          const commitRename = (wtId: string) => {
            if (cancelled) {
              cancelled = false
              return
            }
            const value = renameValue().trim()
            setRenamingWt(null)
            if (!value) return
            vscode.postMessage({ type: "agentManager.renameWorktree", worktreeId: wtId, label: value })
          }

          const cancelRename = () => {
            cancelled = true
            setRenamingWt(null)
          }

          const hasSections = createMemo(() => props.sections().length > 0)
          const wtIds = createMemo(() => sorted().map((wt) => wt.id))
          const secIds = createMemo(() => new Set(props.sections().map((s) => s.id)))
          const home = () => new Map(sorted().map((w) => [w.id, w.sectionId] as const))
          const sectionAware = sectionAwareDetector(secIds, home)

          const onWtDragStart = (event: DragEvent) => {
            const id = event.draggable?.id
            if (typeof id === "string") {
              props.setDraggingWorktree(id)
              origin = props.sidebarWorktreeOrder()
              const wt = sorted().find((item) => item.id === id)
              if (wt) {
                beginPromptMentionDrop({
                  kind: "worktree",
                  worktree: worktreeDropReference(
                    wt,
                    props.worktreeLabel(wt),
                    props
                      .managedSessions()
                      .filter((session) => session.worktreeId === wt.id)
                      .map((session) => ({ id: session.id })),
                    wt.id === props.selection() || props.isStaleWorktree(wt.id) || props.busy(wt.id),
                  ),
                })
              }
            }
            document.body.classList.add("am-wt-dragging-active")
          }
          const onWtDragOver = (event: DragEvent) => {
            // Once the card leaves the sidebar it is on its way to the
            // prompt, so stop reordering the list under it.
            if (outsideSidebar(event.draggable)) return
            const from = event.draggable?.id
            const to = event.droppable?.id
            if (typeof from !== "string" || typeof to !== "string") return
            if (secIds().has(to)) return
            props.setSidebarWorktreeOrder((prev) => {
              const cur = applyTabOrder(
                sorted().map((w) => ({ id: w.id })),
                prev,
              ).map((item: { id: string }) => item.id)
              return reorderTabs(cur, from, to) ?? prev
            })
          }
          const onWtDragEnd = (event: DragEvent) => {
            const handled = endPromptMentionDrop()
            const from = event.draggable?.id
            const to = event.droppable?.id
            props.setDraggingWorktree(undefined)
            document.body.classList.remove("am-wt-dragging-active")
            // A drop on the prompt inserts a mention. Do not also move the
            // worktree to whatever section happens to be under the pointer.
            // Both this path and an outside release undo the pass-over
            // reorder so the sidebar matches the persisted order.
            if (handled || outsideSidebar(event.draggable)) {
              if (origin) props.setSidebarWorktreeOrder(() => origin!)
              origin = undefined
              return
            }
            origin = undefined
            if (typeof from === "string" && typeof to === "string" && secIds().has(to)) {
              props.moveToSection([from], to)
              return
            }
            vscode.postMessage({ type: "agentManager.setWorktreeOrder", order: props.sidebarWorktreeOrder() })
          }

          const renderWt = (wt: WorktreeState, idx: () => number, list?: WorktreeState[]) => {
            const wtSessions = createMemo(() => props.managedSessions().filter((ms) => ms.worktreeId === wt.id))
            const navHint = () =>
              adjacentHint(
                wt.id,
                props.selection() ?? props.currentSessionID() ?? "",
                props.sidebarOrder().map((f) => f.id),
                props.bindings().previousSession ?? "",
                props.bindings().nextSession ?? "",
              )
            const groupSize = () => (!wt.groupId ? 0 : sorted().filter((w) => w.groupId === wt.groupId).length)
            const sortable = createSortable(wt.id)
            void sortable
            return (
              <div use:sortable class={`am-wt-sortable ${sortable.isActiveDraggable ? "am-wt-dragging" : ""}`}>
                <WorktreeItem
                  completed={completion.completed(wt.id)}
                  onCompletionEnd={() => completion.release(wt.id)}
                  worktree={wt}
                  label={props.worktreeLabel(wt)}
                  subtitle={props.worktreeSubtitle(wt)}
                  active={props.selection() === wt.id}
                  pendingDelete={props.pendingDelete() === wt.id}
                  busy={props.busy(wt.id)}
                  activity={props.activityFor(wt.id)}
                  blocked={props.blocked(wt.id)}
                  stale={props.isStaleWorktree(wt.id) || actionable(props.worktreeHealth?.(wt.id))}
                  health={props.worktreeHealth?.(wt.id)}
                  shortcut={props.shortcutMap().get(wt.id)}
                  stats={props.worktreeStats()[wt.id]}
                  navHint={navHint()}
                  sessions={wtSessions().length}
                  grouped={isGrouped(wt)}
                  groupStart={isGroupStart(wt, idx(), list ?? sorted())}
                  groupEnd={isGroupEnd(wt, idx(), list ?? sorted())}
                  groupSize={groupSize()}
                  renaming={renamingWt() === wt.id}
                  renameValue={renameValue()}
                  closeKeybind={props.bindings().closeWorktree ?? ""}
                  openKeybind={props.bindings().openWorktree ?? ""}
                  pr={
                    props.prStatuses()[wt.id] !== undefined ? (props.prStatuses()[wt.id] ?? undefined) : undefined
                  }
                  runStatus={props.runStatuses()[wt.id]}
                  onOpenComments={() => props.onOpenComments?.(wt.id)}
                  onOpenPR={props.track("open_pull_request", "worktree_menu", () => props.onOpenPR?.(wt.id))}
                  sections={props.sections()}
                  currentSectionId={wt.sectionId}
                  onMoveToSection={(secId) => props.moveToSection([wt.id], secId)}
                  onMoveToNewSection={props.track("new_section", "worktree_menu", () => props.onNewSection())}
                  onClick={() => props.selectWorktree(wt.id)}
                  onCancelDelete={props.cancelPendingDelete}
                  onDelete={(e) => props.handleDeleteWorktree(wt.id, e)}
                  onStartRename={(current) => startRename(wt.id, current)}
                  onRenameInput={(v) => setRenameValue(v)}
                  onCommitRename={() => commitRename(wt.id)}
                  onCancelRename={cancelRename}
                  onRemoveStale={() => props.confirmRemoveStaleWorktree(wt.id)}
                  onRestore={props.onRestoreWorktree ? () => props.onRestoreWorktree?.(wt.id) : undefined}
                  onRemoveKeepSessions={
                    props.onRemoveStaleKeepSessions ? () => props.onRemoveStaleKeepSessions?.(wt.id) : undefined
                  }
                  onUpdateBase={() =>
                    updateBase(
                      wt.id,
                      props.projectId,
                      wtSessions().find((item) => item.id === props.currentSessionID())?.id,
                    )
                  }
                  onCopyPath={() => navigator.clipboard.writeText(wt.path)}
                  onOpen={props.track("open_worktree_window", "worktree_menu", () =>
                    vscode.postMessage({ type: "agentManager.openWorktree", worktreeId: wt.id }),
                  )}
                />
              </div>
            )
          }

          return (
            <DragDropProvider
              onDragStart={onWtDragStart}
              onDragEnd={onWtDragEnd}
              onDragOver={onWtDragOver}
              collisionDetector={sectionAware}
            >
              <DragDropSensors />
              <ConstrainDragXAxis />
              <SortableProvider ids={wtIds()}>
                <Show
                  when={hasSections()}
                  fallback={<For each={sorted()}>{(wt, idx) => renderWt(wt, idx)}</For>}
                >
                  <For each={top()}>
                    {(item, idx) => {
                      if (item.kind === "section") {
                        const sec = item.section
                        const members = createMemo(() => sorted().filter((wt) => wt.sectionId === sec.id))
                        return (
                          <SectionHeader
                            section={sec}
                            count={members().length}
                            autoRename={props.renamingSection() === sec.id}
                            onRenameEnd={() => props.setRenamingSection(null)}
                            onToggle={() => post({ type: "agentManager.toggleSectionCollapsed", sectionId: sec.id })}
                            onRename={(name) => post({ type: "agentManager.renameSection", sectionId: sec.id, name })}
                            onDelete={() => post({ type: "agentManager.deleteSection", sectionId: sec.id })}
                            onSetColor={(color) => post({ type: "agentManager.setSectionColor", sectionId: sec.id, color })}
                            isFirst={idx() === 0}
                            isLast={idx() === top().length - 1}
                            onMoveUp={() => props.moveSection(sec.id, -1)}
                            onMoveDown={() => props.moveSection(sec.id, 1)}
                          >
                            <Show when={!sec.collapsed}>
                              <div class="am-section-group-body">
                                <For each={members()}>{(wt, wtIdx) => renderWt(wt, wtIdx, members())}</For>
                              </div>
                            </Show>
                          </SectionHeader>
                        )
                      }
                      const ug = ungrouped()
                      const wtIdx = () => ug.indexOf(item.wt)
                      return renderWt(item.wt, wtIdx, ug)
                    }}
                  </For>
                </Show>
              </SortableProvider>
              <DragOverlay>
                {(() => {
                  const wt = sorted().find((w) => w.id === props.draggingWorktree())
                  if (!wt) return null
                  return (
                    <div class="am-wt-overlay">
                      <Icon name="branch" size="small" />
                      <span>{props.worktreeLabel(wt)}</span>
                    </div>
                  )
                })()}
              </DragOverlay>
            </DragDropProvider>
          )
        })()}
      </Show>
      <Show when={sorted().length === 0}>
        <button class="am-worktree-create" onClick={props.onNewWorktree}>
          <Icon name="plus" size="small" />
          <span>{props.t("agentManager.worktree.new")}</span>
        </button>
      </Show>
    </>
  )
}
