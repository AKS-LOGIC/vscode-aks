/** @jsxImportSource solid-js */
import { Show } from "solid-js"
import { Icon } from "@aks-copilot/ui/icon"
import type { RunStatus } from "../../src/types/messages"

export function runAccent(status: RunStatus | undefined): "running" | "stopping" | "success" | "error" | undefined {
  if (status?.state === "running") return "running"
  if (status?.state === "stopping") return "stopping"
  if (status?.exitCode === undefined && !status?.error) return undefined
  if (status.exitCode === 0 && !status.error) return "success"
  return "error"
}

export function RunBadge(props: { status?: RunStatus }) {
  const kind = () => runAccent(props.status)
  return (
    <Show when={kind()}>
      <span class="am-run-badge" data-run-state={kind()}>
        <Icon name={kind() === "success" ? "check-small" : kind() === "error" ? "warning" : "play"} size="small" />
        <Show when={props.status?.state === "running" || props.status?.state === "stopping"}>
          <span class="am-run-badge-label">{props.status?.state === "stopping" ? "Stopping" : "Running"}</span>
        </Show>
      </span>
    </Show>
  )
}
