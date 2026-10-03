import type { Location, Range, RangeInFile } from "./index-ranges"
import type { DocumentSymbol, SignatureHelp } from "./index-signature"

export type DiffType = "new" | "old" | "same"

export interface DiffObject {
  type: DiffType
}

export interface DiffLine extends DiffObject {
  line: string
}

export interface DiffChar extends DiffObject {
  char: string
  oldIndex?: number // Character index assuming a flattened line string.
  newIndex?: number
  oldCharIndexInLine?: number // Character index assuming new lines reset the character index to 0.
  newCharIndexInLine?: number
  oldLineIndex?: number
  newLineIndex?: number
}

export type IdeType = "vscode" | "jetbrains"

export interface IdeInfo {
  ideType: IdeType
}

export interface BranchAndDir {
  branch: string
  directory: string
}

export interface IndexTag extends BranchAndDir {
  artifactId: string
}

export interface FileStats {
  size: number
  lastModified: number
}

/** Map of file name to stats */
export type FileStatsMap = {
  [path: string]: FileStats
}

export interface Disposable {
  dispose(): void
}

export interface IDE {
  getIdeInfo(): Promise<IdeInfo>

  getClipboardContent(): Promise<{ text: string; copiedAt: string }>

  getUniqueId(): Promise<string>

  getWorkspaceDirs(): Promise<string[]>

  fileExists(fileUri: string): Promise<boolean>

  writeFile(path: string, contents: string): Promise<void>

  saveFile(fileUri: string): Promise<void>

  readFile(fileUri: string): Promise<string>

  readRangeInFile(fileUri: string, range: Range): Promise<string>

  getOpenFiles(): Promise<string[]>

  getCurrentFile(): Promise<
    | undefined
    | {
        isUntitled: boolean
        path: string
        contents: string
      }
  >

  getFileStats(files: string[]): Promise<FileStatsMap>

  // LSP
  gotoDefinition(location: Location): Promise<RangeInFile[]>
  gotoTypeDefinition(location: Location): Promise<RangeInFile[]> // TODO: add to jetbrains
  getSignatureHelp(location: Location): Promise<SignatureHelp | null> // TODO: add to jetbrains
  getReferences(location: Location): Promise<RangeInFile[]>
  getDocumentSymbols(textDocumentIdentifier: string): Promise<DocumentSymbol[]>

  // Callbacks
  onDidChangeActiveTextEditor(callback: (fileUri: string) => void): Disposable | void
}

export type ContextProviderName =
  | "diff"
  | "terminal"
  | "debugger"
  | "open"
  | "google"
  | "search"
  | "tree"
  | "http"
  | "codebase"
  | "problems"
  | "folder"
  | "jira"
  | "postgres"
  | "database"
  | "code"
  | "docs"
  | "gitlab-mr"
  | "os"
  | "currentFile"
  | "greptile"
  | "outline"
  | "continue-proxy"
  | "highlights"
  | "file"
  | "issue"
  | "repo-map"
  | "url"
  | "commit"
  | "web"
  | "discord"
  | "clipboard"
  | string
