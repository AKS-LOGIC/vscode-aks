import type { PRTarget } from "../../../../src/shared/pr-comment-actions"

export interface Draft {
  body: string
  open: boolean
  pending?: string
  error?: string
  preview?: boolean
  destination?: "local" | "github"
  sent?: "reply" | "create" | "edit" | "delete" | "line" | "review"
  event?: "APPROVE" | "REQUEST_CHANGES" | "COMMENT"
}

export type ReviewEvent = NonNullable<Draft["event"]>

export type Props = {
  projectId?: string
  worktreeId: string
  inline?: boolean
} & (
  | { action: "reply"; threadId: string }
  | { action: "create"; prNumber: number; prUrl: string }
  | {
      action: "diff"
      worktreeId: string
      projectId?: string
      file: string
      side: "LEFT" | "RIGHT"
      startLine: number
      endLine: number
      selectedText: string
      destination: "local" | "github"
      github?: {
        prNumber: number
        prUrl: string
        snapshotId: string
        closed: boolean
      }
      initialBody?: string
      onBodyChange?: (body: string) => void
      onDestinationChange?: (value: "local" | "github") => void
      onSave: (body: string, selectedText: string) => void
      onSendKilo: (body: string, selectedText: string) => void
      onGithubSuccess: () => void
      onCancel: () => void
    }
  | (PRTarget & {
      action: "line"
      snapshotId: string
      path: string
      side: "LEFT" | "RIGHT"
      startLine: number
      endLine: number
      initialBody?: string
      onBodyChange?: (body: string) => void
      source?: string
      closed?: boolean
      onCancel: () => void
      onSuccess: () => void
    })
  | (PRTarget & {
      action: "review"
      snapshotId: string
      head: string
      own?: boolean
      closed?: boolean
      blocked?: boolean
      onSuccess: () => void
    })
  | {
      action: "edit"
      prNumber: number
      prUrl: string
      commentId: string
      body: string
      canEdit?: boolean
      canDelete?: boolean
      suggestion?: boolean
      published?: PRTarget
    }
)
