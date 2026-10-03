// TypeScript
export const Typescript = {
  name: "TypeScript",
  topLevelKeywords: ["function", "class", "module", "export", "import"],
  singleLineComment: "//",
  endOfLine: [";"],
}

// JavaScript
export const JavaScript = {
  name: "JavaScript",
  topLevelKeywords: ["function", "class", "module", "export", "import"],
  singleLineComment: "//",
  endOfLine: [";"],
}

// Python
export const Python = {
  name: "Python",
  // """"#" is for .ipynb files, where we add '"""' surrounding markdown blocks.
  // This stops the model from trying to complete the start of a new markdown block
  topLevelKeywords: ["def", "class", '"""#'],
  singleLineComment: "#",
  endOfLine: [],
}

// Java
export const Java = {
  name: "Java",
  topLevelKeywords: ["class", "function"],
  singleLineComment: "//",
  endOfLine: [";"],
}

// C++
export const Cpp = {
  name: "C++",
  topLevelKeywords: ["class", "namespace", "template"],
  singleLineComment: "//",
  endOfLine: [";"],
}

// C#
export const CSharp = {
  name: "C#",
  topLevelKeywords: ["class", "namespace", "void"],
  singleLineComment: "//",
  endOfLine: [";"],
}

// C
export const C = {
  name: "C",
  topLevelKeywords: ["if", "else", "while", "for", "switch", "case"],
  singleLineComment: "//",
  endOfLine: [";"],
}

// Scala
export const Scala = {
  name: "Scala",
  topLevelKeywords: ["def", "val", "var", "class", "object", "trait"],
  singleLineComment: "//",
  endOfLine: [";"],
}

// Go
export const Go = {
  name: "Go",
  topLevelKeywords: ["func", "package", "import", "type"],
  singleLineComment: "//",
  endOfLine: [],
}

// Rust
export const Rust = {
  name: "Rust",
  topLevelKeywords: ["fn", "mod", "pub", "struct", "enum", "trait"],
  singleLineComment: "//",
  endOfLine: [";"],
}

// Haskell
export const Haskell = {
  name: "Haskell",
  topLevelKeywords: ["data", "type", "newtype", "class", "instance", "let", "in", "where"],
  singleLineComment: "--",
  endOfLine: [],
}

// PHP
export const PHP = {
  name: "PHP",
  topLevelKeywords: ["function", "class", "namespace", "use"],
  singleLineComment: "//",
  endOfLine: [";"],
}

// Ruby on Rails
export const RubyOnRails = {
  name: "Ruby on Rails",
  topLevelKeywords: ["def", "class", "module"],
  singleLineComment: "#",
  endOfLine: [],
}

// Swift
export const Swift = {
  name: "Swift",
  topLevelKeywords: ["func", "class", "struct", "import"],
  singleLineComment: "//",
  endOfLine: [";"],
}

// Kotlin
export const Kotlin = {
  name: "Kotlin",
  topLevelKeywords: ["fun", "class", "package", "import"],
  singleLineComment: "//",
  endOfLine: [";"],
}

// Ruby
export const Ruby = {
  name: "Ruby",
  topLevelKeywords: ["class", "module", "def"],
  singleLineComment: "#",
  endOfLine: [],
}

// Clojure
export const Clojure = {
  name: "Clojure",
  topLevelKeywords: ["def", "fn", "let", "do", "if", "defn", "ns", "defmacro"],
  singleLineComment: ";",
  endOfLine: [],
}

// Julia
export const Julia = {
  name: "Julia",
  topLevelKeywords: ["function", "macro", "if", "else", "elseif", "while", "for", "begin", "end", "module"],
  singleLineComment: "#",
  endOfLine: [";"],
}

// F#
export const FSharp = {
  name: "F#",
  topLevelKeywords: ["let", "type", "module", "namespace", "open", "if", "then", "else", "match", "with"],
  singleLineComment: "//",
  endOfLine: [],
}

// R
export const R = {
  name: "R",
  topLevelKeywords: ["function", "if", "else", "for", "while", "repeat", "library", "require"],
  singleLineComment: "#",
  endOfLine: [],
}

// Dart
export const Dart = {
  name: "Dart",
  topLevelKeywords: ["class", "import", "void", "enum"],
  singleLineComment: "//",
  endOfLine: [";"],
}

// Solidity
export const Solidity = {
  name: "Solidity",
  topLevelKeywords: [
    "contract",
    "event",
    "modifier",
    "function",
    "constructor",
    "for",
    "require",
    "emit",
    "interface",
    "error",
    "library",
    "struct",
    "enum",
    "type",
  ],
  singleLineComment: "//",
  endOfLine: [";"],
}

// Lua
export const Lua = {
  name: "Lua",
  topLevelKeywords: ["function"],
  singleLineComment: "--",
  endOfLine: [],
}
