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
  describe("languageForId", () => {
    it("resolves VS Code language identifiers", () => {
      expect(languageForId("typescript")).toBe(Typescript)
      expect(languageForId("typescriptreact")).toBe(Typescript)
      expect(languageForId("javascript")).toBe(JavaScript)
      expect(languageForId("javascriptreact")).toBe(JavaScript)
      expect(languageForId("jsonc")).toBe(Json)
      expect(languageForId("python")).toBe(Python)
      expect(languageForId("r")).toBe(R)
      expect(languageForId("julia")).toBe(Julia)
      expect(languageForId("luau")).toBe(Lua)
    })

    it("rejects unknown language identifiers", () => {
      expect(languageForId("custom-language")).toBeUndefined()
    })
  })

  describe("languageForFilepath", () => {
    describe("TypeScript/JavaScript files", () => {
      it("should return TypeScript for .ts files", () => {
        expect(languageForFilepath("file.ts")).toBe(Typescript)
        expect(languageForFilepath("/path/to/file.ts")).toBe(Typescript)
      })

      it("should return TypeScript for .tsx files", () => {
        expect(languageForFilepath("component.tsx")).toBe(Typescript)
      })

      it("should return JavaScript for .js files", () => {
        expect(languageForFilepath("file.js")).toBe(JavaScript)
      })

      it("should return TypeScript for .jsx files", () => {
        expect(languageForFilepath("component.jsx")).toBe(Typescript)
      })

      it("should return Json for .json files", () => {
        expect(languageForFilepath("config.json")).toBe(Json)
      })
    })

    describe("Python files", () => {
      it("should return Python for .py files", () => {
        expect(languageForFilepath("script.py")).toBe(Python)
      })

      it("should return Python for .pyi files", () => {
        expect(languageForFilepath("types.pyi")).toBe(Python)
      })

      it("should return Python for .ipynb files", () => {
        expect(languageForFilepath("notebook.ipynb")).toBe(Python)
      })
    })

    describe("Java files", () => {
      it("should return Java for .java files", () => {
        expect(languageForFilepath("Main.java")).toBe(Java)
      })
    })

    describe("C/C++ files", () => {
      it("should return Cpp for .cpp files", () => {
        expect(languageForFilepath("main.cpp")).toBe(Cpp)
      })

      it("should return Cpp for .cxx files", () => {
        expect(languageForFilepath("main.cxx")).toBe(Cpp)
      })

      it("should return Cpp for .h files", () => {
        expect(languageForFilepath("header.h")).toBe(Cpp)
      })

      it("should return Cpp for .hpp files", () => {
        expect(languageForFilepath("header.hpp")).toBe(Cpp)
      })

      it("should return C for .c files", () => {
        expect(languageForFilepath("program.c")).toBe(C)
      })
    })

    describe("C# files", () => {
      it("should return CSharp for .cs files", () => {
        expect(languageForFilepath("Program.cs")).toBe(CSharp)
      })
    })

    describe("Go files", () => {
      it("should return Go for .go files", () => {
        expect(languageForFilepath("main.go")).toBe(Go)
      })
    })

    describe("Rust files", () => {
      it("should return Rust for .rs files", () => {
        expect(languageForFilepath("main.rs")).toBe(Rust)
      })
    })

    describe("Ruby files", () => {
      it("should return Ruby for .rb files", () => {
        expect(languageForFilepath("script.rb")).toBe(Ruby)
      })

      it("should return RubyOnRails for .rails files", () => {
        expect(languageForFilepath("app.rails")).toBe(RubyOnRails)
      })
    })

    describe("Other languages", () => {
      it("should return Scala for .scala and .sc files", () => {
        expect(languageForFilepath("Main.scala")).toBe(Scala)
        expect(languageForFilepath("script.sc")).toBe(Scala)
      })

      it("should return Haskell for .hs files", () => {
        expect(languageForFilepath("Main.hs")).toBe(Haskell)
      })

      it("should return PHP for .php files", () => {
        expect(languageForFilepath("index.php")).toBe(PHP)
      })

      it("should return Swift for .swift files", () => {
        expect(languageForFilepath("ViewController.swift")).toBe(Swift)
      })

      it("should return Kotlin for .kt files", () => {
        expect(languageForFilepath("MainActivity.kt")).toBe(Kotlin)
      })

      it("should return Clojure for .clj, .cljs, .cljc files", () => {
        expect(languageForFilepath("core.clj")).toBe(Clojure)
        expect(languageForFilepath("app.cljs")).toBe(Clojure)
        expect(languageForFilepath("shared.cljc")).toBe(Clojure)
      })

      it("should return Julia for .jl files", () => {
        expect(languageForFilepath("script.jl")).toBe(Julia)
      })

      it("should return FSharp for .fs, .fsi, .fsx, .fsscript files", () => {
        expect(languageForFilepath("Program.fs")).toBe(FSharp)
        expect(languageForFilepath("Interface.fsi")).toBe(FSharp)
        expect(languageForFilepath("Script.fsx")).toBe(FSharp)
        expect(languageForFilepath("Script.fsscript")).toBe(FSharp)
      })

      it("should return R for .r and .R files", () => {
        expect(languageForFilepath("analysis.r")).toBe(R)
        expect(languageForFilepath("analysis.R")).toBe(R)
      })

      it("should return Dart for .dart files", () => {
        expect(languageForFilepath("main.dart")).toBe(Dart)
      })

      it("should return Solidity for .sol files", () => {
        expect(languageForFilepath("Contract.sol")).toBe(Solidity)
      })

      it("should return Lua for .lua and .luau files", () => {
        expect(languageForFilepath("script.lua")).toBe(Lua)
        expect(languageForFilepath("script.luau")).toBe(Lua)
      })

      it("should return YAML for .yaml and .yml files", () => {
        expect(languageForFilepath("config.yaml")).toBe(YAML)
        expect(languageForFilepath("config.yml")).toBe(YAML)
      })

      it("should return Markdown for .md files", () => {
        expect(languageForFilepath("README.md")).toBe(Markdown)
      })
    })

    describe("fallback behavior", () => {
      it("should return Typescript for unknown file extensions", () => {
        expect(languageForFilepath("file.unknown")).toBe(Typescript)
      })

      it("should return Typescript for files without extension", () => {
        expect(languageForFilepath("Makefile")).toBe(Typescript)
      })

      it("should return Typescript for empty filename", () => {
        expect(languageForFilepath("")).toBe(Typescript)
      })
    })

    describe("URI handling", () => {
      it("should handle file:// URIs", () => {
        expect(languageForFilepath("file:///path/to/file.py")).toBe(Python)
      })

      it("should handle complex paths", () => {
        expect(languageForFilepath("/very/long/path/to/deeply/nested/file.rs")).toBe(Rust)
      })

      it("should handle paths with dots in directory names", () => {
        expect(languageForFilepath("/path.to/some.dir/file.go")).toBe(Go)
      })
    })
  })
})
