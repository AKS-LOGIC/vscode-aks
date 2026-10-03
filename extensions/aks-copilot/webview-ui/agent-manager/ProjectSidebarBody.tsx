import { For, Show, type Component } from "solid-js"
import { Icon } from "@aks-copilot/ui/icon"
import {
  DragDropProvider,
  DragDropSensors,
  DragOverlay,
  SortableProvider,
  createSortable,
} from "@thisbeyond/solid-dnd"
import { WorktreeItem, actionable } from "./WorktreeItem"
import { WorktreeSkeleton } from "./Skeleton"
import SectionHeader from "./SectionHeader"
import { OrphanNotice } from "./orphans/OrphanNotice"
import { firstOrderedTitle } from "./tab-order"
import { isGroupEnd, isGroupStart, isGrouped } from "./section-helpers"
import { ConstrainDragXAxis } from "./constrain-drag-x"
import type { WorktreeState } from "../src/types/messages"
import { LocalItem } from "./ProjectSidebarBody/local-item"
import { useProjectSidebar } from "./ProjectSidebarBody/use-project-sidebar"
import type { Props } from "./ProjectSidebarBody/types"

/** Permanent real sidebar body for one expanded project. */
export const ProjectSidebarBody: Component<Props> = (props) => {
  const {
    store,
    post,
    state,
    sessions,
    active,
    runs,
    sections,
    completion,
    sorted,
    ungrouped,
    top,
    openOrphanDialog,
    localState,
    selectAfterDelete,
    row,
    scope,
    detector,
    dragIds,
    onDragStart,
    onDragOver,
    onDragEnd,
    pending,
    setPending,
    renaming,
    setName,
    setRenaming,
    name,
    dragging,
    commitRename,
    cancelRename,
    confirmDelete,
    updateBase,
    members,
  } = useProjectSidebar(props)

  const renderWorktree = (worktree: WorktreeState, idx: () => number, list: WorktreeState[]) => {
    const label = () => firstOrderedTitle(sessions(worktree.id), store.tabOrder()[worktree.id], worktree.branch)
    const subtitle = () => (label() !== worktree.branch ? worktree.branch : undefined)
    const values = () => row(worktree.id)
    const sortable = createSortable(scope("worktree", worktree.id))
    void sortable
    return (
      <div use:sortable class={`am-wt-sortable ${sortable.isActiveDraggable ? "am-wt-dragging" : ""}`}>
        <WorktreeItem
          completed={completion.completed(worktree.id)}
          onCompletionEnd={() => completion.release(worktree.id)}
          worktree={worktree}
          sidebarId={`${props.project.id}:${worktree.id}`}
          label={worktree.label || label()}
          subtitle={worktree.label ? (worktree.label !== worktree.branch ? worktree.branch : undefined) : subtitle()}
          active={active() && props.selection === worktree.id}
          pendingDelete={pending() === worktree.id}
          busy={props.busy(worktree.id)}
          activity={props.activityFor(worktree.id)}
          blocked={props.blocked(worktree.id)}
          stale={
            state()?.staleWorktreeIds?.includes(worktree.id) === true ||
            actionable(state()?.worktreeHealth?.[worktree.id])
          }
          health={state()?.worktreeHealth?.[worktree.id]}
          stats={props.stats?.[worktree.id]}
          shortcut={values().shortcut}
          navHint={values().navHint}
          sessions={sessions(worktree.id).length}
          grouped={isGrouped(worktree)}
          groupStart={isGroupStart(worktree, idx(), list)}
          groupEnd={isGroupEnd(worktree, idx(), list)}
          groupSize={worktree.groupId ? sorted().filter((item) => item.groupId === worktree.groupId).length : 0}
          renaming={renaming() === worktree.id}
          renameValue={name()}
          closeKeybind={values().closeKeybind}
          openKeybind={values().openKeybind}
          pr={props.prs?.[worktree.id] ?? undefined}
          runStatus={runs()[worktree.id]}
          sections={sections()}
          currentSectionId={worktree.sectionId}
          onMoveToSection={(sectionId) =>
            post({ type: "agentManager.moveToSection", worktreeIds: [worktree.id], sectionId })
          }
          onMoveToNewSection={() => props.onCreateSection([worktree.id])}
          onClick={() => props.onSelectWorktree(props.project.id, worktree.id)}
          onCancelDelete={() => setPending(undefined)}
          onDelete={(event) => {
            event.stopPropagation()
            confirmDelete(worktree.id)
          }}
          onStartRename={(value) => {
            setName(value)
            setRenaming(worktree.id)
          }}
          onRenameInput={setName}
          onCommitRename={() => commitRename(worktree.id)}
          onCancelRename={cancelRename}
          onRemoveStale={() => {
            post({ type: "agentManager.removeStaleWorktree", worktreeId: worktree.id })
            selectAfterDelete(worktree.id)
          }}
          onRemoveKeepSessions={() => {
            post({ type: "agentManager.removeStaleWorktree", worktreeId: worktree.id, keepSessions: true })
            selectAfterDelete(worktree.id)
          }}
          onRestore={() => post({ type: "agentManager.restoreWorktree", worktreeId: worktree.id })}
          onUpdateBase={() =>
            updateBase(
              worktree.id,
              props.project.id,
              state()?.sessions.find(
                (item) => item.worktreeId === worktree.id && item.id === props.currentSessionID?.(),
              )?.id,
            )
          }
          onCopyPath={() => navigator.clipboard.writeText(worktree.path)}
          onOpen={() => post({ type: "agentManager.openWorktree", worktreeId: worktree.id })}
          onOpenComments={() => props.onOpenComments?.(props.project.id, worktree.id)}
          onOpenPR={() => props.onOpenPR?.(props.project.id, worktree.id)}
        />
      </div>
    )
  }

  return (
    <div class="am-project-body" data-project-body={props.project.id}>
      <LocalItem
        projectId={props.project.id}
        active={active() && props.selection === "local"}
        local={props.local}
        activity={localState()}
        t={props.t}
        shortcut={props.shortcutMap?.().get(`${props.project.id}:local`)}
        onSelect={() => props.onSelectLocal(props.project.id)}
      />

      <div class="am-section">
        <div class="am-worktree-list">
          <OrphanNotice orphans={store.orphanDirectories()} onResolve={openOrphanDialog} />
          <Show when={state()} fallback={<WorktreeSkeleton />}>
            <DragDropProvider
              onDragStart={onDragStart}
              onDragOver={onDragOver}
              onDragEnd={onDragEnd}
              collisionDetector={detector}
            >
              <DragDropSensors />
              <ConstrainDragXAxis />
              <SortableProvider ids={dragIds()}>
                <For each={top()}>
                  {(item, index) => {
                    if (item.kind === "worktree") {
                      const list = ungrouped()
                      return renderWorktree(item.wt, () => list.indexOf(item.wt), list)
                    }
                    const section = item.section
                    const list = members(section.id)
                    return (
                      <SectionHeader
                        section={section}
                        dropId={scope("section", section.id)}
                        count={list.length}
                        autoRename={props.renamingSection() === section.id}
                        onRenameEnd={() => {
                          if (props.renamingSection() === section.id) props.onRenameEnd()
                        }}
                        onToggle={() => post({ type: "agentManager.toggleSectionCollapsed", sectionId: section.id })}
                        onRename={(value: string) =>
                          post({ type: "agentManager.renameSection", sectionId: section.id, name: value })
                        }
                        onDelete={() => post({ type: "agentManager.deleteSection", sectionId: section.id })}
                        onSetColor={(color: string | null) =>
                          post({ type: "agentManager.setSectionColor", sectionId: section.id, color })
                        }
                        isFirst={index() === 0}
                        isLast={index() === top().length - 1}
                        onMoveUp={() => post({ type: "agentManager.moveSection", sectionId: section.id, dir: -1 })}
                        onMoveDown={() => post({ type: "agentManager.moveSection", sectionId: section.id, dir: 1 })}
                      >
                        <Show when={!section.collapsed}>
                          <div class="am-section-group-body">
                            <For each={list}>{(wt, wtIndex) => renderWorktree(wt, wtIndex, list)}</For>
                          </div>
                        </Show>
                      </SectionHeader>
                    )
                  }}
                </For>
              </SortableProvider>
              <DragOverlay>
                {(() => {
                  const wt = sorted().find((item) => item.id === dragging())
                  if (!wt) return null
                  return (
                    <div class="am-wt-overlay">
                      <Icon name="branch" size="small" />
                      <span>{wt.label || firstOrderedTitle(sessions(wt.id), store.tabOrder()[wt.id], wt.branch)}</span>
                    </div>
                  )
                })()}
              </DragOverlay>
            </DragDropProvider>
          </Show>
        </div>
      </div>
    </div>
  )
}
