import type { JSXElement } from "solid-js"
import type { AnnotationSide, DiffLineAnnotation } from "@pierre/diffs"
import type { ReactionController } from "../../agent-manager/pr/pr-comment-state"
import type { PRComment } from "../../../src/webview-shared/pr-types.ts"
import type { PRTarget } from "../../../src/shared/pr-comment-actions"
import type { WorktreeFileDiff } from "../../src/types/messages"
import type { RemoteCommentMap } from "../remote-comments"
import type { AnnotationMeta } from "../review-annotations"

export interface RemoteAnnotationMeta {
  type: "remote"
  file: string
  side: AnnotationSide
  line: number
  comments: PRComment[]
}

export type DiffAnnotationMeta = AnnotationMeta | RemoteAnnotationMeta

export type Entry = {
  comment: () => PRComment
  setComment: (comment: PRComment) => void
  open: () => boolean
  setOpen: (open: boolean | ((prev: boolean) => boolean)) => void
  sent: () => boolean
  setSent: (sent: boolean) => void
  pending: () => { route: PRTarget; resolved: boolean } | undefined
  setPending: (pending: { route: PRTarget; resolved: boolean } | undefined) => void
  error: () => string | undefined
  setError: (error: string | undefined) => void
}

export type Mounted = {
  key: string
  host: HTMLElement
  setIds: (ids: string[]) => void
  dispose: () => void
  frame?: number
}

export interface RemoteCommentController {
  map: () => RemoteCommentMap
  annotations: (file: string) => () => DiffLineAnnotation<RemoteAnnotationMeta>[]
  outside: () => string[]
  fileCount: (file: string) => number
  location: (file: string, id: string) => "inline" | "outside" | "pending"
  open: (id: string) => void
  render: (meta: RemoteAnnotationMeta) => HTMLElement | undefined
  card: (id: string, inline: boolean) => JSXElement | undefined
  cleanup: () => void
}

export interface Options {
  key: () => string | undefined
  comments: () => PRComment[] | undefined
  target?: (comment: PRComment) => PRTarget | undefined
  applySuggestions?: () => boolean
  diffs: () => WorktreeFileDiff[]
  active: () => boolean
  activeTerminalId: () => string | undefined
  onSendClick?: () => void
  onOpenFile?: (file: string, line?: number) => void
  onOpenUrl?: (url: string) => void
  reactions?: ReactionController
}
