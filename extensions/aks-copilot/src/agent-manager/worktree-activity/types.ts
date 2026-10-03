import type { aks_copilot_connection_service } from "../../services/cli-backend"



export type Snapshot = {
  statuses: Record<string, { type: string }>
  permissions: Array<{ id: string; sessionID: string }>
  questions: Array<{ id: string; sessionID: string; blocking?: boolean }>
}

export type Change =
  | { kind: "status"; sessionID: string; type: string }
  | { kind: "permission.add"; id: string; sessionID: string }
  | { kind: "permission.remove"; id: string; sessionID: string }
  | { kind: "question.add"; id: string; sessionID: string }
  | { kind: "question.remove"; id: string; sessionID: string }
  | { kind: "clear"; sessionID: string }

export type State = {
  dir: string
  loaded: boolean
  statuses: Map<string, string>
  permissions: Map<string, string>
  questions: Map<string, string>
  request?: Request
}

export type Request = {
  readonly state: State
  readonly events: Change[]
  readonly promise: Promise<void>
}

export type Options = {
  paths: () => string[]
  load: (dir: string) => Promise<Snapshot>
  post: (active: string[]) => void
  log: (err: unknown) => void
}

export type FactoryOptions = {
  connection: aks_copilot_connection_service
  paths: () => string[]
  post: (active: string[]) => void
  status: (event: unknown) => void
  lifecycle: (event: unknown) => void
  log: (err: unknown) => void
}