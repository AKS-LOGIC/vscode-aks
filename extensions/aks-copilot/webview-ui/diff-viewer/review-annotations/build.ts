import type { DiffLineAnnotation } from "@pierre/diffs"
import { buildDraftAnnotation } from "./build-draft"
import { buildSavedAnnotation } from "./build-saved"
import type { AnnotationHandlers, AnnotationMeta } from "./shared"

export function buildReviewAnnotation(
  annotation: DiffLineAnnotation<AnnotationMeta>,
  handlers: AnnotationHandlers,
): HTMLElement | undefined {
  const meta = annotation.metadata
  if (!meta) return undefined
  if (meta.type === "draft") return buildDraftAnnotation(meta, handlers)
  return buildSavedAnnotation(meta, handlers)
}
