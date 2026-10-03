import type { DiffLineAnnotation } from "@pierre/diffs"
import type { ReviewComment } from "../review-comments"
import type { AnnotationMeta, ReviewDraft } from "./shared"

export function buildFileAnnotations(
  file: string,
  fileComments: ReviewComment[],
  edit: string | null,
  draft: ReviewDraft | null,
  draftMeta: AnnotationMeta | null,
  editMeta: AnnotationMeta | null,
): {
  annotations: DiffLineAnnotation<AnnotationMeta>[]
  draftMeta: AnnotationMeta | null
  editMeta: AnnotationMeta | null
} {
  if (!edit) editMeta = null
  const result: DiffLineAnnotation<AnnotationMeta>[] = fileComments.map((c) => {
    if (c.id !== edit) {
      return {
        side: c.side,
        lineNumber: c.line,
        metadata: {
          type: "comment" as const,
          comment: c,
          file: c.file,
          side: c.side,
          line: c.line,
        },
      }
    }
    if (
      !editMeta ||
      editMeta.comment?.id !== c.id ||
      editMeta.file !== c.file ||
      editMeta.side !== c.side ||
      editMeta.line !== c.line
    ) {
      editMeta = {
        type: "comment",
        comment: c,
        file: c.file,
        side: c.side,
        line: c.line,
        editing: true,
      }
    }
    editMeta.comment = c
    return { side: c.side, lineNumber: c.line, metadata: editMeta }
  })

  if (draft && draft.file === file) {
    if (
      !draftMeta ||
      draftMeta.file !== draft.file ||
      draftMeta.side !== draft.side ||
      draftMeta.line !== draft.line ||
      draftMeta.endLine !== draft.endLine
    ) {
      draftMeta = {
        type: "draft",
        comment: null,
        file: draft.file,
        side: draft.side,
        line: draft.line,
        endLine: draft.endLine,
      }
    }
    result.push({ side: draft.side, lineNumber: draft.line, metadata: draftMeta })
  }
  return { annotations: result, draftMeta, editMeta }
}
