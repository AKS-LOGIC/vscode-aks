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

  describe("Edge Cases with Real Parsing", () => {
    it("should return null for .ipynb files", async () => {
      const filepath = "/workspace/notebook.ipynb"
      const result = await (service as any)._getFileInfo(filepath)
      expect(result).toBeNull()
    })

    it("should handle files with no imports", async () => {
      const pythonCode = `def hello():
    print("Hello, World!")`

      const filepath = "/workspace/no_imports.py"

      // Verify tree-sitter still parses it
      const ast = await getAst(filepath, pythonCode)
      expect(ast).toBeTruthy()
      ;(mockIde.readFile as ReturnType<typeof vi.fn>).mockResolvedValue(pythonCode)

      const result = await (service as any)._getFileInfo(filepath)

      expect(result).toEqual({ imports: {} })
    })

    it("should handle syntax errors gracefully", async () => {
      const badCode = `import { incomplete from`

      const filepath = "/workspace/bad_syntax.ts"

      // Tree-sitter should still parse (with error nodes)
      const ast = await getAst(filepath, badCode)
      expect(ast).toBeTruthy() // tree-sitter is resilient
      ;(mockIde.readFile as ReturnType<typeof vi.fn>).mockResolvedValue(badCode)

      const result = await (service as any)._getFileInfo(filepath)

      // Should not crash, just return empty or partial results
      expect(result).toBeDefined()
    })

    it("should handle nested imports in code blocks", async () => {
      // Python with conditional import - tree-sitter should still find it
      const pythonCode = `if True:
    from typing import Optional
    
def func():
    import json
    return json`

      const filepath = "/workspace/nested.py"

      const ast = await getAst(filepath, pythonCode)
      expect(ast).toBeTruthy()
      ;(mockIde.readFile as ReturnType<typeof vi.fn>).mockResolvedValue(pythonCode)
      ;(mockIde.gotoDefinition as ReturnType<typeof vi.fn>).mockResolvedValue([])
      ;(mockIde.readRangeInFile as ReturnType<typeof vi.fn>).mockResolvedValue("")

      const result = await (service as any)._getFileInfo(filepath)

      // Tree-sitter should find imports even in nested contexts
      expect(result?.imports["Optional"]).toBeDefined()
      expect(result?.imports["json"]).toBeDefined()
    })
  })

  describe("Verify Tree-sitter Dependency", () => {
    it("should fail if tree-sitter cannot parse TypeScript", async () => {
      const filepath = "/workspace/test.unknown"
      const code = "import { test } from 'module';"

      // This should fail because tree-sitter doesn't support .unknown extension
      const ast = await getAst(filepath, code)
      expect(ast).toBeUndefined()
      ;(mockIde.readFile as ReturnType<typeof vi.fn>).mockResolvedValue(code)

      const result = await (service as any)._getFileInfo(filepath)

      // Should return empty imports because no parser available
      expect(result).toEqual({ imports: {} })
    })

    it("should use real tree-sitter parser for Python", async () => {
      const pythonCode = `from package import module`
      const filepath = "/workspace/verify.py"

      // This MUST use real tree-sitter parser
      const ast = await getAst(filepath, pythonCode)
      expect(ast).toBeTruthy()
      expect(ast?.rootNode.type).toBe("module")

      // Verify we get actual Python syntax nodes
      const importFrom = ast?.rootNode.descendantsOfType("import_from_statement")
      expect(importFrom?.length).toBeGreaterThan(0)
    })

    it("should use real tree-sitter parser for TypeScript", async () => {
      const tsCode = `import { Component } from 'react';`
      const filepath = "/workspace/verify.ts"

      // This MUST use real tree-sitter parser
      const ast = await getAst(filepath, tsCode)
      expect(ast).toBeTruthy()
      expect(ast?.rootNode.type).toBe("program")

      // Verify we get actual TypeScript import nodes
      const imports = ast?.rootNode.descendantsOfType("import_statement")
      expect(imports?.length).toBeGreaterThan(0)
    })
  })
})
