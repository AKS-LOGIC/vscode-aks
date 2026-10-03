import * as vscode from "vscode"

export interface MinimalDiff {
  prefixLines: number
  suffixLines: number
  diffStartLineInFile: number
  diffEndLineInFile: number
  trimmedLines: string[]
  trimmedReplacement: string
}

/** Trim a proposed replacement to the minimal diff against the current text. */
export function computeMinimalDiff(
  currentText: string,
  replacement: string,
  editableRegionStartLine: number,
): MinimalDiff {
  const currentLines = currentText.split("\n")
  const proposedLines = replacement.split("\n")
  let prefixLines = 0
  while (
    prefixLines < currentLines.length &&
    prefixLines < proposedLines.length &&
    currentLines[prefixLines] === proposedLines[prefixLines]
  )
    prefixLines++
  let suffixLines = 0
  while (
    suffixLines < currentLines.length - prefixLines &&
    suffixLines < proposedLines.length - prefixLines &&
    currentLines[currentLines.length - 1 - suffixLines] === proposedLines[proposedLines.length - 1 - suffixLines]
  )
    suffixLines++

  const diffStartLineInFile = editableRegionStartLine + prefixLines
  const diffEndLineInFile = editableRegionStartLine + currentLines.length - 1 - suffixLines
  const trimmedLines = proposedLines.slice(prefixLines, proposedLines.length - suffixLines)
  return {
    prefixLines,
    suffixLines,
    diffStartLineInFile,
    diffEndLineInFile,
    trimmedLines,
    trimmedReplacement: trimmedLines.join("\n"),
  }
}

/**
 * VSCode's inline ghost text silently fails to render when the completion's
 * range crosses a line boundary but the insert text has no newline (typical
 * when Mercury implicitly drops a trailing blank line as file-end
 * normalization). When that happens — and the lines past the cursor are
 * blank — cap the range at the cursor's line so the ghost renders cleanly.
 */
export function pickRenderEndLine(
  document: vscode.TextDocument,
  cursorLine: number,
  diffEndLine: number,
  insertText: string,
): number {
  if (diffEndLine <= cursorLine) return diffEndLine
  if (insertText.includes("\n")) return diffEndLine
  for (let l = cursorLine + 1; l <= diffEndLine; l++) {
    if (document.lineAt(l).text.trim() !== "") return diffEndLine
  }
  return cursorLine
}
