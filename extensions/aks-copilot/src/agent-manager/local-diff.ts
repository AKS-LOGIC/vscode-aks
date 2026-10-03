import * as fs from "fs/promises"
import { classifyGenerated, generatedLike, gitGeneratedFiles } from "../diff/shared/git-attributes"
import { imageMime, loadImage, readImageFile } from "../diff/shared/image"
import { resolveInside } from "../diff/shared/path"
import type { GitOps } from "./GitOps"
import { measure } from "./git-stats-snapshot"
import { check, collect, fileSize, MAX_DETAIL_BYTES, readAfter, summarize, type Meta } from "./local-diff-batch"
import { createDiffCache } from "./local-diff-cache"
import type { WorktreeDiffEntry } from "./types"
import type { Status, Log } from "./local-diff/core"
import { detailReads, sizes, detailMeta, blobSize, readBlob, readFile, readBefore, unifiedPatch, linesOf, diffFile, materialize, buildUntrackedPatch } from "./local-diff/detail"
export { detailReads, sizes, detailMeta, blobSize, readBlob, readFile, readBefore, unifiedPatch, linesOf, diffFile, materialize, buildUntrackedPatch } from "./local-diff/detail"
export type { Status, Log } from "./local-diff/core"
import { resolveBase, ancestor, counts, numstat, statStamp, statusFromCode, list } from "./local-diff/core"
export { resolveBase, ancestor, counts, numstat, statStamp, statusFromCode, list } from "./local-diff/core"

/** Cap per-side reads in the detail view. Opening very large tracked files
 *  used to spike `kilo serve`; now that the detail path runs in the
 *  extension host, the same file would spike VS Code's RSS. Over this
 *  threshold we return a summarized entry (empty `before`/`after`/`patch`,
 *  metadata preserved) so the webview can render counts without
 *  materializing the content. */
export { MAX_DETAIL_BYTES } from "./local-diff-batch"

/**
 * Local, Node.js-side replacement for the server's `WorktreeDiff.summary()` and
 * `WorktreeDiff.detail()` routes. Keeps Agent Manager polling out of the Bun
 * `kilo serve` process, which leaks native memory on every `Bun.spawn` on
 * Windows (oven-sh/bun#18265).
 *
 * All git calls go through `GitOps.execGit()` → `child_process.spawn` with
 * `windowsHide: true` and the shared semaphore. No Bun involvement.
 */

/** Ported from `packages/opencode/src/file/ignore.ts` — identical patterns,
 *  no runtime dependency on minimatch/picomatch. */
export { generatedLike } from "../diff/shared/git-attributes"

/**
 * Hot polling path. Returns one summarized entry per changed file (tracked or
 * untracked) relative to `merge-base HEAD base`. No file contents are read —
 * `before`/`after`/`patch` are empty strings. Matches the shape the server's
 * `WorktreeDiff.summary` emits.
 */
export async function diffSummary(git: GitOps, dir: string, base: string, log?: Log): Promise<WorktreeDiffEntry[]> {
  const anc = await ancestor(git, dir, base, log)
  if (!anc) return []
  const items = await list(git, dir, anc, log)
  return items.map(summarize)
}

export function createLocalDiff(git: GitOps, log?: Log) {
  return createDiffCache({
    summary: async (dir, base) => {
      const anc = await ancestor(git, dir, base, log)
      if (!anc) return undefined
      const metas = await list(git, dir, anc, log)
      return { anc, metas, entries: metas.map(summarize) }
    },
    file: (dir, base, path, signal) => diffFile(git, dir, base, path, log, signal),
    detail: (dir, anc, meta, signal) => materialize(git, dir, anc, meta, log, signal),
    batch: (dir, anc, metas) => collect(git, dir, anc, metas, log),
    log,
  })
}
