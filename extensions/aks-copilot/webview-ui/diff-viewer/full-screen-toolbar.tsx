import { Show, type JSXElement } from "solid-js"
import { RadioGroup } from "@aks-copilot/ui/radio-group"
import { Icon } from "@aks-copilot/ui/icon"
import { Button } from "@aks-copilot/ui/button"
import { IconButton } from "@aks-copilot/ui/icon-button"
import { Spinner } from "@aks-copilot/ui/spinner"
import { SendAllButton } from "./SendAllButton"
import type { PRTarget } from "../../src/shared/pr-comment-actions"

export type DiffStyle = "unified" | "split"

export interface DiffTotals {
  files: number
  additions: number
  deletions: number
  large: number
  collapsed: number
}

interface FullScreenToolbarProps {
  t: (key: string, params?: Record<string, string | number>) => string
  lead?: JSXElement
  prTarget?: PRTarget
  prLoading?: boolean
  diffStyle: DiffStyle
  onDiffStyleChange: (style: DiffStyle) => void
  totals: DiffTotals
  allOpen: boolean
  onExpandAll: () => void
  commentCount: number
  githubCount: number
  githubNumber?: number
  githubAvailable: boolean
  sendAllPending: boolean
  sendAllError?: string
  sendAllKeybind: string
  canComment: boolean
  onSendChat: () => void
  onSendGithub: () => void
  onClose: () => void
}

export const FullScreenToolbar = (props: FullScreenToolbarProps): JSXElement => (
  <div class="am-review-toolbar">
    <div class="am-review-toolbar-left">
      <Show when={props.lead}>{props.lead}</Show>
      <Show when={props.prTarget}>
        {(target) => (
          <span class="am-review-pr-context" title={target().prUrl}>
            {props.t("diffViewer.comment.prContext", { number: target().prNumber })}
            <Show when={props.prLoading}>
              <Spinner />
            </Show>
          </span>
        )}
      </Show>
      <RadioGroup
        options={["unified", "split"] as const}
        current={props.diffStyle}
        size="small"
        value={(style) => style}
        label={(style) =>
          style === "unified"
            ? props.t("ui.sessionReview.diffStyle.unified")
            : props.t("ui.sessionReview.diffStyle.split")
        }
        onSelect={(style) => {
          if (style) props.onDiffStyleChange(style)
        }}
      />
      <span class="am-review-toolbar-stats">
        <span>{props.t("session.review.filesChanged", { count: props.totals.files })}</span>
        <span class="am-review-toolbar-adds">+{props.totals.additions}</span>
        <span class="am-review-toolbar-dels">-{props.totals.deletions}</span>
        <Show when={props.totals.collapsed > 0}>
          <span class="am-review-toolbar-collapsed">
            {props.totals.large > 0
              ? props.t("agentManager.review.collapsedWithLarge", {
                  collapsed: props.totals.collapsed,
                  large: props.totals.large,
                })
              : props.t("agentManager.review.collapsedOnly", { count: props.totals.collapsed })}
          </span>
        </Show>
      </span>
    </div>
    <div class="am-review-toolbar-right">
      <Button size="small" variant="ghost" onClick={props.onExpandAll}>
        <Icon name="chevron-grabber-vertical" size="small" />
        {props.allOpen ? props.t("ui.sessionReview.collapseAll") : props.t("ui.sessionReview.expandAll")}
      </Button>
      <Show when={props.commentCount > 0 && props.canComment}>
        <SendAllButton
          count={props.commentCount}
          githubCount={props.githubCount}
          githubNumber={props.githubAvailable ? props.githubNumber : undefined}
          pending={props.sendAllPending}
          onSendChat={props.onSendChat}
          onSendGithub={props.onSendGithub}
          keybind={props.sendAllKeybind}
          placement="bottom"
        />
      </Show>
      <Show when={props.sendAllError}>
        <span class="am-review-send-error" role="alert">
          {props.sendAllError}
        </span>
      </Show>
      <IconButton
        icon="close"
        size="small"
        variant="ghost"
        label={props.t("common.close")}
        onClick={props.onClose}
      />
    </div>
  </div>
)
