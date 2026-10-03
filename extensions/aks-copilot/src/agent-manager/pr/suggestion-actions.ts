import { randomUUID } from "node:crypto"
import * as fs from "node:fs"
import * as path from "node:path"
import { createTwoFilesPatch, diffArrays } from "diff"
import { Marked } from "marked"
import type { PRReviewResult } from "../../shared/pr-comment-actions"
import { execGhRead } from "../gh"
import type { PRReviewContext, PRReviewHost } from "./review-context"
import { anchor, clean, git, hash, identity, lines, opened, require, route, target, text, limit, lifetime, marked, query } from "./suggestion-support"
import { SuggestionBase } from "./suggestion-base"

type Snapshot = Awaited<ReturnType<PRSuggestionActions["snapshot"]>>
type Preview = {
  route: string
  comment: string
  suggestion: number
  expires: number
  snapshot: Snapshot
}

export class PRSuggestionActions extends SuggestionBase {
  private tokens = new Map<string, Preview>()
  private queue = Promise.resolve()
  private disposed = false

  constructor(host: PRReviewHost) { super(host);}

  dispose() {
    this.disposed = true
    this.tokens.clear()
  }

  handle(message: Record<string, unknown>): boolean {
    if (message.type !== "agentManager.previewPRSuggestion" && message.type !== "agentManager.applyPRSuggestion")
      return false
    const apply = message.type === "agentManager.applyPRSuggestion"
    const saved = typeof message.token === "string" ? this.tokens.get(message.token) : undefined
    if (apply && typeof message.token === "string") this.tokens.delete(message.token)
    this.queue = this.queue.then(async () => {
      const type = apply ? "agentManager.applyPRSuggestionResult" : "agentManager.previewPRSuggestionResult"
      try {
        const request = route(message)
        require(!this.disposed, "Suggestion actions have been disposed")
        const context = this.host.context(message)
        if (apply) {
          require(saved && saved.expires > Date.now(), "Suggestion preview expired or was already used")
          require(saved.route === identity(request), "Suggestion preview belongs to another route")
          await this.apply(saved, message, context)
          this.host.post({ type, ...request, success: true })
          return
        }
        require(typeof message.commentId === "string" &&
          Number.isSafeInteger(message.suggestion) &&
          (message.suggestion as number) >= 0, "Invalid suggestion")
        const snapshot = await this.snapshot(context, message.commentId, message.suggestion as number)
        this.host.context(message)
        require(!this.disposed, "Suggestion actions have been disposed")
        for (const [key, value] of this.tokens) if (value.expires <= Date.now()) this.tokens.delete(key)
        require(this.tokens.size < 32, "Too many pending suggestion previews")
        const token = randomUUID()
        this.tokens.set(token, {
          route: identity(request),
          comment: message.commentId,
          suggestion: message.suggestion as number,
          expires: Date.now() + lifetime,
          snapshot,
        })
        this.host.post({
          type: "agentManager.previewPRSuggestionResult",
          ...request,
          success: true,
          preview: { token, path: snapshot.path, patch: snapshot.patch },
        })
      } catch (error) {
        this.host.post({
          type,
          projectId: message.projectId,
          worktreeId: message.worktreeId,
          prNumber: message.prNumber,
          prUrl: message.prUrl,
          requestId: message.requestId,
          success: false,
          error: error instanceof Error ? error.message : "Suggestion failed",
        } as PRReviewResult)
      }
    })
    return true
  }

  private async apply(saved: Preview, message: Record<string, unknown>, context: PRReviewContext) {
    const snapshot = saved.snapshot
    const file = target(snapshot.directory, snapshot.path)
    clean(this.host, file)
    const parent = path.dirname(file)
    const directory = fs.lstatSync(parent)
    const check = () => {
      const stat = fs.lstatSync(parent)
      require(stat.dev === directory.dev &&
        stat.ino === directory.ino &&
        fs.realpathSync(parent) === parent, "Suggestion parent directory changed")
    }
    const temp = path.join(parent, `.aks-copilot-suggestion-${randomUUID()}.tmp`)
    const fd = fs.openSync(
      temp,
      fs.constants.O_WRONLY | fs.constants.O_CREAT | fs.constants.O_EXCL | fs.constants.O_NOFOLLOW,
      0o600,
    )
    let installed = false
    try {
      const prepared = (() => {
        try {
          check()
          const buffer = Buffer.from(snapshot.after)
          let offset = 0
          while (offset < buffer.length) {
            const written = fs.writeSync(fd, buffer, offset, buffer.length - offset, offset)
            require(written > 0, "Could not complete suggestion file")
            offset += written
          }
          fs.fchmodSync(fd, snapshot.mode & 0o7777)
          fs.fsyncSync(fd)
          return fs.fstatSync(fd)
        } finally {
          fs.closeSync(fd)
        }
      })()
      // Prepare first, then repeat every remote and local guard before replacing the original.
      const current = await this.snapshot(context, saved.comment, saved.suggestion)
      require(JSON.stringify(current) ===
        JSON.stringify(snapshot), "Suggestion changed since preview; preview it again")
      require((await git(current.directory, ["rev-parse", "HEAD"])).trim() === current.head &&
        (await git(current.directory, ["symbolic-ref", "--short", "HEAD"])).trim() ===
          current.branch, "Local HEAD or branch changed")
      const latest = this.host.context(message)
      require(fs.realpathSync(latest.directory) === current.directory &&
        latest.branch === current.branch, "Worktree route changed")
      require(!this.disposed && saved.expires > Date.now(), "Suggestion preview expired or was disposed")
      opened(
        target(snapshot.directory, path.relative(snapshot.directory, temp).split(path.sep).join("/")),
        (_fd, stat, value) => {
          require(stat.dev === prepared.dev &&
            stat.ino === prepared.ino &&
            stat.mode === prepared.mode &&
            value === snapshot.after, "Prepared suggestion file changed")
        },
      )
      opened(
        file,
        (_fd, stat, value) => {
          require(hash(value) === current.content &&
            stat.dev === current.dev &&
            stat.ino === current.ino &&
            stat.mode === current.mode, "File changed since preview")
          const latest = fs.lstatSync(target(current.directory, current.path))
          require(latest.dev === stat.dev && latest.ino === stat.ino, "File was replaced")
        },
        fs.constants.O_RDWR,
      )
      check()
      clean(this.host, file)
      // Same-directory rename exposes only a complete file and notifies normal editor file watchers.
      fs.renameSync(temp, file)
      installed = true
    } finally {
      if (!installed) {
        check()
        fs.rmSync(temp, { force: true })
      }
    }
  }
}
