import { For, Show, type Component, type JSX } from "solid-js"
import { DragDropProvider, DragDropSensors, DragOverlay, SortableProvider, closestCenter, type DragEvent } from "@thisbeyond/solid-dnd"
import type { LocalGitStats, RunStatus, WorktreeGitStats, PRStatus } from "../src/types/messages"
import type { LanguageContextValue } from "../src/context/language"
import { ConstrainDragYAxis } from "../src/components/chat/TabDnd"
import type { tracker } from "./telemetry"
import { SidebarToggleButton } from "./SidebarToggleButton"
import type { DiffScope } from "./diff-scope-state"
import type { TerminalDestination } from "../../src/webview-shared/agent-manager.ts"
import { TabActions } from "./TabBar/tab-actions"

/** Everything the tab bar reads from the app. */
export interface TabBarProps {
  t: LanguageContextValue["t"]
  bindings: () => Record<string, string>
  selection: () => string | null
  empty: () => boolean
  collapsed: boolean
  onToggleSidebar: () => void
  scroll: { setRef: (el: HTMLDivElement) => void; showLeft: () => boolean; showRight: () => boolean }
  ids: () => string[]
  renderTab: (id: string) => JSX.Element
  newTab: () => JSX.Element
  onDragStart: (event: DragEvent) => void
  onDragEnd: (event: DragEvent) => void
  onDragOver: (event: DragEvent) => void
  onRelease: () => void
  overlay: () => { title?: string } | undefined
  localStats: () => LocalGitStats | undefined
  worktreeStats: () => Record<string, WorktreeGitStats>
  applyState: () => { status: string } | undefined
  /** Active diff scope; applying to local is only possible from the branch scope. */
  reviewScope: () => DiffScope
  onApply: () => void
  onOpen: () => void
  runStatuses: () => Record<string, RunStatus>
  runConfigured: () => boolean
  onRun: (id: string) => void
  onConfigureRun: () => void
  diffOpen: () => boolean
  browserOpen: () => boolean
  browserAutomation: () => boolean
  onToggleBrowser: () => void
  reviewActive: () => boolean
  onToggleDiff: () => void
  prStatus: () => PRStatus | undefined
  prOpen: () => boolean
  onTogglePR: () => void
  documentsOpen: () => boolean
  documentsAvailable: () => boolean
  onToggleDocuments: () => void
  subagentsAvailable: () => boolean
  subagentsOpen: () => boolean
  onToggleSubagents: () => void
  terminalDestination: () => TerminalDestination
  terminalDestinationActive: () => boolean
  terminalKeybind: () => string
  onTerminalDestinationOpen: () => void
  onTerminalDestinationChoose: (destination: TerminalDestination) => void
  track: ReturnType<typeof tracker>["click"]
}

/** Tab bar with sortable session/terminal/review tabs and the run/diff/apply actions. */
export const TabBar: Component<TabBarProps> = (props) => (
  <Show
    when={props.selection() !== null && !props.empty()}
    fallback={
      <div class="am-tab-bar am-tab-bar-empty">
        <div class="am-tab-leading">
          <SidebarToggleButton collapsed={props.collapsed} onClick={props.onToggleSidebar} />
        </div>
      </div>
    }
  >
    <DragDropProvider
      onDragStart={props.onDragStart}
      onDragEnd={props.onDragEnd}
      onDragOver={props.onDragOver}
      collisionDetector={closestCenter}
    >
      <DragDropSensors />
      <ConstrainDragYAxis />
      <div class="am-tab-bar" onPointerLeave={props.onRelease}>
        <div class="am-tab-leading">
          <SidebarToggleButton collapsed={props.collapsed} onClick={props.onToggleSidebar} />
        </div>
        <div class="am-tab-scroll-area">
          <div class={`am-tab-fade am-tab-fade-left ${props.scroll.showLeft() ? "am-tab-fade-visible" : ""}`} />
          <div class="am-tab-list-wrap">
            <div
              class="am-tab-list"
              ref={props.scroll.setRef}
              role="tablist"
              aria-label={props.t("agentManager.shortcuts.category.tabs")}
              style={{ "--tab-count": `${props.ids().length}` } as JSX.CSSProperties}
            >
              <SortableProvider ids={props.ids()}>
                <For each={props.ids()}>{(id) => props.renderTab(id)}</For>
              </SortableProvider>
            </div>
          </div>
          <div class={`am-tab-fade am-tab-fade-right ${props.scroll.showRight() ? "am-tab-fade-visible" : ""}`} />
        </div>
        <Show when={props.selection() !== null}>
          <div class="am-tab-add-wrap">
            <div class="am-tab-add-separator" />
            {props.newTab()}
          </div>
        </Show>
        <TabActions {...props} />
      </div>
      <DragOverlay>
        <Show when={props.overlay()}>
          {(tab) => (
            <div class="am-tab am-tab-overlay">
              <span class="am-tab-label">{tab().title || props.t("agentManager.session.untitled")}</span>
            </div>
          )}
        </Show>
      </DragOverlay>
    </DragDropProvider>
  </Show>
)
