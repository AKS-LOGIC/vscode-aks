import { beforeEach, describe, expect, it, vi } from "vitest"
import { IDE, RangeInFileWithContents } from "../.."
import { getAst } from "../util/ast"
import { ImportDefinitionsService } from "./ImportDefinitionsService"

// Only mock the IDE and uri utilities - NOT tree-sitter!
vi.mock("../../util/uri", () => ({
  findUriInDirs: vi.fn(() => ({ foundInDir: true })),
}))

describe("ImportDefinitionsService", () => {
  let mockIde: IDE
  let service: ImportDefinitionsService

  beforeEach(() => {
    // Create mock IDE with necessary methods
    mockIde = {
      readFile: vi.fn(),
      readRangeInFile: vi.fn(),
      gotoDefinition: vi.fn(),
      getWorkspaceDirs: vi.fn().mockResolvedValue(["/workspace"]),
      onDidChangeActiveTextEditor: vi.fn(),
    } as any

    service = new ImportDefinitionsService(mockIde)
  })

  describe("Direct Tree-sitter Query Tests", () => {
    describe("Java Import Queries", () => {
      it("should find Java import declarations", async () => {
        const code = `import java.util.List;
import java.util.ArrayList;
import static java.lang.Math.PI;`
        const tree = await getAst("test.java", code)

        expect(tree).toBeTruthy()
        if (!tree) return

        // Should find import declarations
        const importDecls = tree.rootNode.descendantsOfType("import_declaration")
        expect(importDecls.length).toBe(3)

        // Check for static import
        const staticImports = importDecls.filter((decl) => decl && decl.text.includes("static"))
        expect(staticImports.length).toBe(1)
      })

      it("should find scoped identifiers in Java imports", async () => {
        const code = `import com.example.project.MyClass;`
        const tree = await getAst("test.java", code)

        expect(tree).toBeTruthy()
        if (!tree) return

        const importDecl = tree.rootNode.descendantsOfType("import_declaration")[0]
        expect(importDecl).toBeTruthy()
        if (!importDecl) return

        // Should have scoped identifier for the full path
        const scopedId = importDecl.descendantsOfType("scoped_identifier")
        expect(scopedId.length).toBeGreaterThan(0)
      })

      it("should handle wildcard Java imports", async () => {
        const code = `import java.util.*;`
        const tree = await getAst("test.java", code)

        expect(tree).toBeTruthy()
        if (!tree) return

        const importDecl = tree.rootNode.descendantsOfType("import_declaration")[0]
        expect(importDecl).toBeTruthy()
        if (!importDecl) return

        // Should contain asterisk for wildcard
        const asterisk = importDecl.descendantsOfType("asterisk")
        expect(asterisk.length).toBeGreaterThan(0)
      })
    })

    describe("C++ Include Queries", () => {
      it("should find C++ include directives", async () => {
        const code = `#include <iostream>
#include "myheader.h"`
        const tree = await getAst("test.cpp", code)

        expect(tree).toBeTruthy()
        if (!tree) return

        // Should find preproc_include nodes
        const includes = tree.rootNode.descendantsOfType("preproc_include")
        expect(includes.length).toBe(2)
      })

      it("should distinguish system vs local includes", async () => {
        const code = `#include <vector>
#include "local.h"`
        const tree = await getAst("test.cpp", code)

        expect(tree).toBeTruthy()
        if (!tree) return

        const includes = tree.rootNode.descendantsOfType("preproc_include")
        expect(includes.length).toBe(2)

        // System include uses <>
        const systemInclude = includes.find((inc) => inc && inc.text.includes("<"))
        expect(systemInclude).toBeTruthy()
        expect(systemInclude?.text).toContain("vector")

        // Local include uses ""
        const localInclude = includes.find((inc) => inc && inc.text.includes('"'))
        expect(localInclude).toBeTruthy()
        expect(localInclude?.text).toContain("local.h")
      })
    })

    describe("Query Edge Cases", () => {
      it("should handle empty files", async () => {
        const code = ``
        const tree = await getAst("test.ts", code)

        expect(tree).toBeTruthy()
        if (!tree) return

        // Should parse successfully with no import statements
        const imports = tree.rootNode.descendantsOfType("import_statement")
        expect(imports.length).toBe(0)
      })

      it("should handle files with only comments", async () => {
        const code = `// This is a comment
/* Multi-line
   comment */`
        const tree = await getAst("test.ts", code)

        expect(tree).toBeTruthy()
        if (!tree) return

        const imports = tree.rootNode.descendantsOfType("import_statement")
        expect(imports.length).toBe(0)

        // Should parse comments
        const comments = tree.rootNode.descendantsOfType("comment")
        expect(comments.length).toBeGreaterThan(0)
      })

      it("should handle syntax errors in imports gracefully", async () => {
        const code = `import { incomplete`
        const tree = await getAst("test.ts", code)

        expect(tree).toBeTruthy()
        if (!tree) return

        // Tree-sitter is resilient and should still create a tree
        // Either has errors or parsed what it could - both are acceptable
        expect(tree).toBeTruthy()
      })

      it("should handle very long import statements", async () => {
        const imports = Array.from({ length: 50 }, (_, i) => `import${i}`).join(", ")
        const code = `import { ${imports} } from 'large-module';`
        const tree = await getAst("test.ts", code)

        expect(tree).toBeTruthy()
        if (!tree) return

        const importStatement = tree.rootNode.descendantsOfType("import_statement")[0]
        expect(importStatement).toBeTruthy()
        if (!importStatement) return

        const importSpecifiers = importStatement.descendantsOfType("import_specifier")
        expect(importSpecifiers.length).toBe(50)
      })

      it("should handle multiline imports", async () => {
        const code = `import {
  Component,
  useState,
  useEffect
} from 'react';`
        const tree = await getAst("test.ts", code)

        expect(tree).toBeTruthy()
        if (!tree) return

        const importSpecifiers = tree.rootNode.descendantsOfType("import_specifier")
        expect(importSpecifiers.length).toBe(3)
      })
    })
  })
})
