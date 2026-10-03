import { InspectorTabStrip } from "../../agent-manager/InspectorTabStrip"
import { SortableClosableTab } from "../../agent-manager/ClosableTab"
import { FileIcon } from "@aks-copilot/ui/file-icon"
import { getFilename } from "../../diff-viewer/review-comments"
import type { DocumentTab } from "../state"

interface DocumentTabsProps {
  t: (key: string, params?: Record<string, string | number>) => string
  tabs: DocumentTab[]
  active: () => string | undefined
  onSelect: (id: string) => void
  onReorder: (from: string, to: string) => void
  onCloseOthers: (id: string) => void
  close: (id: string, focus: { restore: () => void }) => void
}

export const DocumentTabs = (props: DocumentTabsProps) => (
  <InspectorTabStrip
    ids={() => props.tabs.map((tab) => tab.id)}
    active={props.active}
    label={props.t("agentManager.documents.tabs")}
    overlay={(id) => props.tabs.find((tab) => tab.id === id)?.file ?? ""}
    onSelect={props.onSelect}
    onReorder={props.onReorder}
    drag={(id) => {
      const tab = props.tabs.find((item) => item.id === id)
      return tab ? { kind: "file", path: tab.file } : undefined
    }}
    renderTab={(id, api) => {
      const tab = props.tabs.find((item) => item.id === id)!
      return (
        <SortableClosableTab
          id={id}
          class="am-document-tab"
          label={getFilename(tab.file)}
          tooltip={tab.file}
          icon="open-file"
          iconNode={<FileIcon node={{ path: tab.file, type: "file" }} class="am-document-tab-icon" />}
          showKeybind={false}
          active={props.active() === id}
          role="tab"
          selected={props.active() === id}
          tabIndex={props.active() === id ? 0 : -1}
          onKeyDown={(event) => api.focus.key(id, event)}
          onSelect={() => props.onSelect(id)}
          onMiddleClick={(event) => {
            if (event.button !== 1) return
            event.preventDefault()
            props.close(id, api.focus)
          }}
          onClose={() => props.close(id, api.focus)}
          onCloseOthers={() => props.onCloseOthers(id)}
        />
      )
    }}
  />
)
