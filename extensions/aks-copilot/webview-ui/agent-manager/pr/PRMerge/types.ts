import type { PRStatus } from "../../../src/types/messages"

export interface Props {
  pr: PRStatus
  worktreeId: string
  projectId?: string
  sessionId?: string
  mode: "status" | "footer"
}
