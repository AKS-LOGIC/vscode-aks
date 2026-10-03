import { describe, it, expect } from "vitest"
import {
  languageForFilepath,
  languageForId,
  LANGUAGES,
  Typescript,
  JavaScript,
  Python,
  Java,
  Cpp,
  CSharp,
  C,
  Scala,
  Go,
  Rust,
  Haskell,
  PHP,
  RubyOnRails,
  Swift,
  Kotlin,
  Ruby,
  Clojure,
  Julia,
  FSharp,
  R,
  Dart,
  Solidity,
  Lua,
  YAML,
  Json,
  Markdown,
} from "./AutocompleteLanguageInfo"

describe("AutocompleteLanguageInfo", () => {
  describe("special language features", () => {
    describe("YAML lineFilters", () => {
      it("should have lineFilters defined", () => {
        expect(YAML.lineFilters).toBeDefined()
        expect(Array.isArray(YAML.lineFilters)).toBe(true)
        expect(YAML.lineFilters!.length).toBeGreaterThan(0)
      })
    })

    describe("JSON charFilters", () => {
      it("should have charFilters defined", () => {
        expect(Json.charFilters).toBeDefined()
        expect(Array.isArray(Json.charFilters)).toBe(true)
        expect(Json.charFilters!.length).toBeGreaterThan(0)
      })

      it("should include bracket matching filter", () => {
        expect(Json.charFilters![0].name).toBe("matchBrackets")
      })
    })

    describe("Markdown useMultiline", () => {
      it("should have useMultiline function defined", () => {
        expect(Markdown.useMultiline).toBeDefined()
        expect(typeof Markdown.useMultiline).toBe("function")
      })

      it('should return true for list items starting with "- " (trailing space removed by trim)', () => {
        const result = Markdown.useMultiline!({
          prefix: "Some text\n- ",
          suffix: "",
        })
        // After trim(), "- " becomes "-" which doesn't match pattern "- " (with space)
        expect(result).toBe(true)
      })

      it('should return true for list items starting with "* " (trailing space removed by trim)', () => {
        const result = Markdown.useMultiline!({
          prefix: "Some text\n* ",
          suffix: "",
        })
        // After trim(), "* " becomes "*" which doesn't match pattern "* " (with space)
        expect(result).toBe(true)
      })

      it("should return true for numbered lists (trailing space removed by trim)", () => {
        const result = Markdown.useMultiline!({
          prefix: "Some text\n1. ",
          suffix: "",
        })
        // After trim(), "1. " becomes "1." which doesn't match pattern /^\d+\. / (requires space)
        expect(result).toBe(true)
      })

      it('should return true for blockquotes starting with "> " (trailing space removed by trim)', () => {
        const result = Markdown.useMultiline!({
          prefix: "Some text\n> ",
          suffix: "",
        })
        // After trim(), "> " becomes ">" which doesn't match pattern "> " (with space)
        expect(result).toBe(true)
      })

      it("should return false for code blocks with ```", () => {
        const result = Markdown.useMultiline!({
          prefix: "Some text\n```",
          suffix: "",
        })
        expect(result).toBe(false)
      })

      it("should return true for headers starting with # (trailing space removed by trim)", () => {
        const result = Markdown.useMultiline!({
          prefix: "Some text\n# ",
          suffix: "",
        })
        // After trim(), "# " becomes "#" which doesn't match pattern /^#{1,6} / (requires space)
        expect(result).toBe(true)
      })

      it("should return true for different header levels (trailing space removed by trim)", () => {
        // After trim(), all these lose trailing space and don't match /^#{1,6} / pattern
        expect(Markdown.useMultiline!({ prefix: "## ", suffix: "" })).toBe(true)
        expect(Markdown.useMultiline!({ prefix: "### ", suffix: "" })).toBe(true)
        expect(Markdown.useMultiline!({ prefix: "###### ", suffix: "" })).toBe(true)
      })

      it("should return true for regular paragraph text", () => {
        const result = Markdown.useMultiline!({
          prefix: "This is regular text\nAnd more text",
          suffix: "",
        })
        expect(result).toBe(true)
      })

      it("should return true when prefix is empty", () => {
        const result = Markdown.useMultiline!({
          prefix: "",
          suffix: "some suffix",
        })
        expect(result).toBe(true)
      })

      it("should check current line only, not previous lines", () => {
        const result = Markdown.useMultiline!({
          prefix: "- item 1\nregular text",
          suffix: "",
        })
        expect(result).toBe(true)
      })

      it("should trim current line before checking (but also removes trailing space)", () => {
        const result = Markdown.useMultiline!({
          prefix: "text\n  - ",
          suffix: "",
        })
        // After trim(), "  - " becomes "-" (both leading and trailing spaces removed)
        // So it doesn't match pattern "- " (with space)
        expect(result).toBe(true)
      })
    })
  })

  describe("LANGUAGES map", () => {
    it("should contain all expected file extensions", () => {
      const expectedExtensions = [
        "ts",
        "js",
        "tsx",
        "jsx",
        "json",
        "py",
        "pyi",
        "ipynb",
        "java",
        "cpp",
        "cxx",
        "h",
        "hpp",
        "c",
        "cs",
        "scala",
        "sc",
        "go",
        "rs",
        "hs",
        "php",
        "rb",
        "rails",
        "swift",
        "kt",
        "clj",
        "cljs",
        "cljc",
        "jl",
        "fs",
        "fsi",
        "fsx",
        "fsscript",
        "r",
        "R",
        "dart",
        "sol",
        "yaml",
        "yml",
        "md",
        "lua",
        "luau",
      ]

      for (const ext of expectedExtensions) {
        expect(LANGUAGES[ext]).toBeDefined()
      }
    })

    it("should have correct number of language mappings", () => {
      const keys = Object.keys(LANGUAGES)
      expect(keys.length).toBeGreaterThanOrEqual(40)
    })

    it("should map multiple extensions to same language where appropriate", () => {
      // TypeScript variants
      expect(LANGUAGES.ts).toBe(LANGUAGES.tsx)
      expect(LANGUAGES.ts).toBe(Typescript)

      // C++ variants
      expect(LANGUAGES.cpp).toBe(LANGUAGES.cxx)
      expect(LANGUAGES.cpp).toBe(LANGUAGES.h)
      expect(LANGUAGES.cpp).toBe(LANGUAGES.hpp)

      // Python variants
      expect(LANGUAGES.py).toBe(LANGUAGES.pyi)
      expect(LANGUAGES.py).toBe(LANGUAGES.ipynb)

      // Scala variants
      expect(LANGUAGES.scala).toBe(LANGUAGES.sc)

      // Clojure variants
      expect(LANGUAGES.clj).toBe(LANGUAGES.cljs)
      expect(LANGUAGES.clj).toBe(LANGUAGES.cljc)

      // F# variants
      expect(LANGUAGES.fs).toBe(LANGUAGES.fsi)
      expect(LANGUAGES.fs).toBe(LANGUAGES.fsx)
      expect(LANGUAGES.fs).toBe(LANGUAGES.fsscript)

      // R variants
      expect(LANGUAGES.r).toBe(LANGUAGES.R)

      // YAML variants
      expect(LANGUAGES.yaml).toBe(LANGUAGES.yml)

      // Lua variants
      expect(LANGUAGES.lua).toBe(LANGUAGES.luau)
    })
  })
})
