import { Show, type JSX } from "solid-js"

export interface ProgressEntry {
  item: string
  status: "pending" | "migrating" | "success" | "warning" | "error"
  message?: string
}

export const CheckmarkSvg = (): JSX.Element => (
  <svg viewBox="0 0 12 12" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <polyline points="2.5 6 5 8.5 9.5 3.5" />
  </svg>
)

const SuccessCheckSvg = (): JSX.Element => (
  <svg
    viewBox="0 0 12 12"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    <polyline points="2.5 6 5 8.5 9.5 3.5" />
  </svg>
)

const ErrorXSvg = (): JSX.Element => (
  <svg
    viewBox="0 0 12 12"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    <line x1="3" y1="3" x2="9" y2="9" />
    <line x1="9" y1="3" x2="3" y2="9" />
  </svg>
)

const WarningSvg = (): JSX.Element => (
  <svg
    viewBox="0 0 12 12"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    <line x1="6" y1="4" x2="6" y2="7" />
    <line x1="6" y1="9" x2="6" y2="9.01" />
  </svg>
)

interface MigrationStatusIconProps {
  status: ProgressEntry["status"]
  running: boolean
}

export const MigrationStatusIcon = (props: MigrationStatusIconProps): JSX.Element => (
  <>
    <Show when={props.status === "pending" && !props.running}>
      <div class="migration-wizard__status-icon migration-wizard__status-icon--pending" />
    </Show>
    <Show when={props.running}>
      <div class="migration-wizard__status-icon">
        <div class="migration-wizard__spinner" />
      </div>
    </Show>
    <Show when={props.status === "success" && !props.running}>
      <div class="migration-wizard__status-icon migration-wizard__status-icon--success">
        <SuccessCheckSvg />
      </div>
    </Show>
    <Show when={props.status === "warning"}>
      <div class="migration-wizard__status-icon migration-wizard__status-icon--warning">
        <WarningSvg />
      </div>
    </Show>
    <Show when={props.status === "error"}>
      <div class="migration-wizard__status-icon migration-wizard__status-icon--error">
        <ErrorXSvg />
      </div>
    </Show>
  </>
)
