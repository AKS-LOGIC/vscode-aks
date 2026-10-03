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
  describe("language configurations", () => {
    describe("required properties", () => {
      const testLanguageProperties = (name: string, lang: any) => {
        it(`${name} should have name property`, () => {
          expect(lang.name).toBeDefined()
          expect(typeof lang.name).toBe("string")
        })

        it(`${name} should have topLevelKeywords array`, () => {
          expect(lang.topLevelKeywords).toBeDefined()
          expect(Array.isArray(lang.topLevelKeywords)).toBe(true)
        })

        it(`${name} should have endOfLine array`, () => {
          expect(lang.endOfLine).toBeDefined()
          expect(Array.isArray(lang.endOfLine)).toBe(true)
        })
      }

      testLanguageProperties("TypeScript", Typescript)
      testLanguageProperties("JavaScript", JavaScript)
      testLanguageProperties("Python", Python)
      testLanguageProperties("Java", Java)
      testLanguageProperties("C++", Cpp)
      testLanguageProperties("C#", CSharp)
      testLanguageProperties("C", C)
      testLanguageProperties("Scala", Scala)
      testLanguageProperties("Go", Go)
      testLanguageProperties("Rust", Rust)
      testLanguageProperties("Haskell", Haskell)
      testLanguageProperties("PHP", PHP)
      testLanguageProperties("Ruby on Rails", RubyOnRails)
      testLanguageProperties("Swift", Swift)
      testLanguageProperties("Kotlin", Kotlin)
      testLanguageProperties("Ruby", Ruby)
      testLanguageProperties("Clojure", Clojure)
      testLanguageProperties("Julia", Julia)
      testLanguageProperties("F#", FSharp)
      testLanguageProperties("R", R)
      testLanguageProperties("Dart", Dart)
      testLanguageProperties("Solidity", Solidity)
      testLanguageProperties("Lua", Lua)
      testLanguageProperties("YAML", YAML)
      testLanguageProperties("JSON", Json)
      testLanguageProperties("Markdown", Markdown)
    })

    describe("singleLineComment property", () => {
      it("should have correct comment syntax for common languages", () => {
        expect(Typescript.singleLineComment).toBe("//")
        expect(JavaScript.singleLineComment).toBe("//")
        expect(Python.singleLineComment).toBe("#")
        expect(Java.singleLineComment).toBe("//")
        expect(Cpp.singleLineComment).toBe("//")
        expect(Go.singleLineComment).toBe("//")
        expect(Rust.singleLineComment).toBe("//")
        expect(Haskell.singleLineComment).toBe("--")
        expect(Lua.singleLineComment).toBe("--")
        expect(Clojure.singleLineComment).toBe(";")
        expect(Ruby.singleLineComment).toBe("#")
      })

      it("should have empty string for Markdown", () => {
        expect(Markdown.singleLineComment).toBe("")
      })
    })

    describe("endOfLine markers", () => {
      it("should have semicolon for C-style languages", () => {
        expect(Typescript.endOfLine).toContain(";")
        expect(JavaScript.endOfLine).toContain(";")
        expect(Java.endOfLine).toContain(";")
        expect(Cpp.endOfLine).toContain(";")
        expect(CSharp.endOfLine).toContain(";")
      })

      it("should have empty array for languages without explicit line endings", () => {
        expect(Python.endOfLine).toEqual([])
        expect(Go.endOfLine).toEqual([])
        expect(Ruby.endOfLine).toEqual([])
        expect(Markdown.endOfLine).toEqual([])
      })

      it("should have JSON-specific end of line markers", () => {
        expect(Json.endOfLine).toContain(",")
        expect(Json.endOfLine).toContain("}")
        expect(Json.endOfLine).toContain("]")
      })
    })

    describe("topLevelKeywords", () => {
      it("should include function-related keywords for most languages", () => {
        expect(Typescript.topLevelKeywords).toContain("function")
        expect(JavaScript.topLevelKeywords).toContain("function")
        expect(Python.topLevelKeywords).toContain("def")
        expect(Go.topLevelKeywords).toContain("func")
        expect(Rust.topLevelKeywords).toContain("fn")
      })

      it("should include class-related keywords where applicable", () => {
        expect(Typescript.topLevelKeywords).toContain("class")
        expect(JavaScript.topLevelKeywords).toContain("class")
        expect(Python.topLevelKeywords).toContain("class")
        expect(Java.topLevelKeywords).toContain("class")
      })

      it("should have empty array for YAML and Markdown", () => {
        expect(YAML.topLevelKeywords).toEqual([])
        expect(Markdown.topLevelKeywords).toEqual([])
      })

      it("should include Python-specific keywords for ipynb files", () => {
        expect(Python.topLevelKeywords).toContain('"""#')
      })
    })
  })
})
