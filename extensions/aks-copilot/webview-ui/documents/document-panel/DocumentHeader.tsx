import { Show } from "solid-js"
import { Icon } from "@aks-copilot/ui/icon"
import { IconButton } from "@aks-copilot/ui/icon-button"
import { Tooltip } from "@aks-copilot/ui/tooltip"
import type { DocumentTab } from "../state"

interface DocumentHeaderProps {
  t: (key: string, params?: Record<string, string | number>) => string
  source: boolean
  selected: DocumentTab | undefined
  count: number
  file: string
  onToggleSource: () => void
  onOpenFile: (file: string, line?: number, column?: number) => void
  onClosePanel: () => void
}

export const DocumentHeader = (props: DocumentHeaderProps) => (
  <header class="am-document-header">
    <div class="am-document-heading">
      <Icon name="book-open-check" size="small" />
      <span>{props.t("agentManager.documents.title")}</span>
      <span class="am-document-count">{props.count}</span>
    </div>
    <div class="am-document-actions">
      <Show when={props.selected}>
        <Tooltip
          value={props.source ? props.t("agentManager.documents.preview") : props.t("agentManager.documents.source")}
          placement="top"
        >
          <IconButton
            icon={props.source ? "eye" : "code"}
            size="small"
            variant="ghost"
            label={props.source ? props.t("agentManager.documents.preview") : props.t("agentManager.documents.source")}
            onClick={props.onToggleSource}
          />
        </Tooltip>
        <Tooltip value={props.t("agentManager.diff.openFile")} placement="top">
          <IconButton
            icon="go-to-file"
            size="small"
            variant="ghost"
            label={props.t("agentManager.diff.openFile")}
            onClick={() => props.onOpenFile(props.file, props.selected?.line, props.selected?.column)}
          />
        </Tooltip>
      </Show>
      <IconButton
        icon="close"
        size="small"
        variant="ghost"
        label={props.t("common.close")}
        onClick={props.onClosePanel}
      />
    </div>
  </header>
)
