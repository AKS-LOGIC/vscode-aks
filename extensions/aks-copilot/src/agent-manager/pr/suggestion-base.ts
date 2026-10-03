import type { PRReviewContext, PRReviewHost } from "./review-context"
import { anchor, clean, git, hash, lines, opened, require, target, text, limit, marked, query } from "./suggestion-support"
import { execGhRead } from "../gh"
import * as path from "node:path"
import * as fs from "node:fs"
import { createTwoFilesPatch, diffArrays } from "diff"


export abstract class SuggestionBase {

  protected constructor(protected readonly host: PRReviewHost) {}



  protected async source(context: PRReviewContext, comment: string, index: number) {
    const roots =
      context.pr.comments?.comments.filter(
        (root) => root.id === comment || root.replies?.some((reply) => reply.id === comment),
      ) ?? []
    require(roots.length === 1 && roots[0]?.threadId, "Suggestion comment is not in the current review")
    const thread = roots[0].threadId
    const response = await execGhRead(["api", "graphql", "-f", `query=${query}`, "-f", `thread=${thread}`], {
      cwd: context.directory,
      maxBuffer: 2 * limit,
      timeout: 30_000,
    })
    const result = JSON.parse(response.stdout)
    require(!result.errors?.length, "Could not verify the suggestion on GitHub")
    const node = result.data?.node
    require(node?.id === thread &&
      node.isOutdated === false &&
      node.diffSide === "RIGHT", "Suggestion requires a current right-side thread")
    require(node.pullRequest?.number === context.pr.number &&
      node.pullRequest.url === context.pr.url &&
      /^[a-f0-9]{40,64}$/.test(node.pullRequest.headRefOid), "Pull request identity could not be verified")
    const { start, end } = anchor(node)
    require(typeof node.path === "string" && Array.isArray(node.comments?.nodes), "Missing suggestion metadata")
    const comments = node.comments.nodes.filter((item: { id?: string }) => item?.id === comment)
    require(comments.length === 1 &&
      typeof comments[0].body === "string" &&
      Buffer.byteLength(comments[0].body) <= limit, "Suggestion comment could not be verified")
    const body: string = comments[0].body
    const blocks = marked
      .lexer(body)
      .filter((token) => token.type === "code" && /^suggestion(?::[-+]?\d+[-+]\d+)?$/.test(token.lang ?? ""))
    const block = blocks.at(index)
    require(block?.type === "code" &&
      block.lang === "suggestion" &&
      /^ {0,3}(?:`{3,}|~{3,})suggestion\s*\r?\n/.test(block.raw), "Only plain suggestion fences are supported")
    return { node, start, end, thread, body, block }
  }

  protected async snapshot(context: PRReviewContext, comment: string, index: number) {
    const { node, start, end, thread, body, block } = await this.source(context, comment, index)
    const directory = fs.realpathSync(context.directory)
    require(fs.realpathSync((await git(directory, ["rev-parse", "--show-toplevel"])).trim()) ===
      directory, "Worktree root changed")
    const head = (await git(directory, ["rev-parse", "HEAD"])).trim()
    const branch = (await git(directory, ["symbolic-ref", "--short", "HEAD"])).trim()
    require(branch === context.branch &&
      head === node.pullRequest.headRefOid, "Local branch and HEAD must match the current pull request")
    const file = target(directory, node.path)
    clean(this.host, file)
    const entry = await git(directory, ["ls-tree", "-z", head, "--", node.path])
    const match = /^(100644|100755) blob ([a-f0-9]+)\t([^\0]+)\0$/.exec(entry)
    require(match && match[3] === node.path, "Suggestion target is not a regular HEAD file")
    const original = text(Buffer.from(await git(directory, ["cat-file", "blob", match[2]!]), "utf8"))
    require(!original.includes("\ufffd"), "HEAD file encoding could not be verified")
    const expected = lines(original)
    require(end <= expected.length, "Suggestion range is outside the HEAD file")
    return opened(file, (_fd, stat, before) => {
      const local = lines(before)
      require(local.slice(start - 1, end).join("") ===
        expected.slice(start - 1, end).join(""), "Local suggestion range differs from HEAD")
      let position = 0
      let shift = 0
      const changes = diffArrays(expected, local, { timeout: 500, maxEditLength: 10_000 })
      require(changes, "Local changes are too large to verify safely")
      for (const change of changes) {
        if (change.added) {
          require(position < start - 1 || position >= end, "Local edits overlap the suggestion")
          if (position < start - 1) shift += change.count
          continue
        }
        if (change.removed) {
          require(position + change.count <= start - 1 || position >= end, "Local edits overlap the suggestion")
          if (position < start - 1) shift -= change.count
        }
        position += change.count
        if (position >= start) require(shift === 0, "Local edits shifted the suggestion range")
      }
      const eol = before.includes("\r\n") ? "\r\n" : "\n"
      const ending = local.at(end - 1)?.endsWith("\n") ? eol : ""
      const replacement = block.text.replace(/\r\n/g, "\n").replace(/\n/g, eol)
      const joined =
        local.slice(0, start - 1).join("") + (replacement ? replacement + ending : "") + local.slice(end).join("")
      const after = before.endsWith("\n") || !joined.endsWith("\n") ? joined : joined.slice(0, -eol.length)
      text(Buffer.from(after))
      const patch = createTwoFilesPatch(node.path, node.path, before, after, "", "", {
        context: 3,
        timeout: 500,
        maxEditLength: 10_000,
      })
      require(patch !== undefined, "Suggestion diff is too large to preview safely")
      require(Buffer.byteLength(patch) <= 64 * 1024, "Suggestion preview is too large")
      return {
        directory,
        branch,
        head,
        path: node.path as string,
        source: hash(
          JSON.stringify([
            thread,
            comment,
            body,
            node.path,
            start,
            end,
            node.diffSide,
            node.startDiffSide,
            node.pullRequest.headRefOid,
          ]),
        ),
        content: hash(before),
        dev: stat.dev,
        ino: stat.ino,
        mode: stat.mode,
        after,
        patch,
      }
    })
  }}
