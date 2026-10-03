import { getUriFileExtension } from "../../util/uri"

type LineStream = AsyncGenerator<string>
type LineFilter = (args: { lines: LineStream; fullStop: () => void }) => LineStream
type CharacterFilter = (args: {
  chars: AsyncGenerator<string>
  prefix: string
  suffix: string
  filepath: string
  multiline: boolean
}) => AsyncGenerator<string>

export interface AutocompleteLanguageInfo {
  /**
   * The display name of the language
   */
  name: string
  /**
   * Keywords that show up at the top-level of files. We often use these as stop words or soft breaks
   */
  topLevelKeywords: string[]
  /**
   * The character that prefixes a single line comment
   * We use this to format snippets from other files as large comment blocks
   */
  singleLineComment?: string
  /**
   * Semi-colon or other end of line indicator that may be used as a stop char
   * or other parsing
   */
  endOfLine: string[]
  /**
   * Strings that indicate we should filter out a line from completion
   * Primarily currently used for .ipynb files
   */
  lineFilters?: LineFilter[]
  /**
   * Similar to line filters, but characters. I think.
   */
  charFilters?: CharacterFilter[]
  /**
   * Function that allows cusotmization of whether to use a multi-line completion on a per-language and completion basis
   */
  useMultiline?: (args: { prefix: string; suffix: string }) => boolean
}

import {
  C,
  CSharp,
  Clojure,
  Cpp,
  Dart,
  FSharp,
  Go,
  Haskell,
  Java,
  JavaScript,
  Julia,
  Kotlin,
  Lua,
  PHP,
  Python,
  R,
  Ruby,
  RubyOnRails,
  Rust,
  Scala,
  Solidity,
  Swift,
  Typescript,
} from "./languages-basic"
import { Json, Markdown, YAML } from "./languages-filtered"

export * from "./languages-basic"
export * from "./languages-filtered"


export const LANGUAGES: { [extension: string]: AutocompleteLanguageInfo } = {
  ts: Typescript,
  js: JavaScript,
  tsx: Typescript,
  json: Json,
  jsx: Typescript,
  ipynb: Python,
  py: Python,
  pyi: Python,
  java: Java,
  cpp: Cpp,
  cxx: Cpp,
  h: Cpp,
  hpp: Cpp,
  cs: CSharp,
  c: C,
  scala: Scala,
  sc: Scala,
  go: Go,
  rs: Rust,
  hs: Haskell,
  php: PHP,
  rb: Ruby,
  rails: RubyOnRails,
  swift: Swift,
  kt: Kotlin,
  clj: Clojure,
  cljs: Clojure,
  cljc: Clojure,
  jl: Julia,
  fs: FSharp,
  fsi: FSharp,
  fsx: FSharp,
  fsscript: FSharp,
  r: R,
  R: R,
  dart: Dart,
  sol: Solidity,
  yaml: YAML,
  yml: YAML,
  md: Markdown,
  lua: Lua,
  luau: Lua,
}

const IDS: Record<string, AutocompleteLanguageInfo> = {
  typescript: Typescript,
  typescriptreact: Typescript,
  javascript: JavaScript,
  javascriptreact: JavaScript,
  json: Json,
  jsonc: Json,
  python: Python,
  java: Java,
  cpp: Cpp,
  c: C,
  csharp: CSharp,
  scala: Scala,
  go: Go,
  rust: Rust,
  haskell: Haskell,
  php: PHP,
  ruby: Ruby,
  swift: Swift,
  kotlin: Kotlin,
  clojure: Clojure,
  julia: Julia,
  fsharp: FSharp,
  r: R,
  dart: Dart,
  solidity: Solidity,
  yaml: YAML,
  markdown: Markdown,
  lua: Lua,
  luau: Lua,
}

export function languageForId(id: string): AutocompleteLanguageInfo | undefined {
  return IDS[id]
}

export function languageForFilepath(fileUri: string): AutocompleteLanguageInfo {
  const extension = getUriFileExtension(fileUri)
  return LANGUAGES[extension] || Typescript
}
