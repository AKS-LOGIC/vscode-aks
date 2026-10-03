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

  it("should dispose active editor listener", () => {
    const disposable = { dispose: vi.fn() }
    mockIde.onDidChangeActiveTextEditor = vi.fn().mockReturnValue(disposable)
    service = new ImportDefinitionsService(mockIde)

    service.dispose()

    expect(disposable.dispose).toHaveBeenCalledTimes(1)
  })

  describe("Python Imports - Real Tree-sitter Parsing", () => {
    it("should extract named imports from 'from module import' statements", async () => {
      const pythonCode = `from os.path import join, exists
from typing import List, Dict
import sys`

      const filepath = "/workspace/test.py"

      // Verify tree-sitter can actually parse this
      const ast = await getAst(filepath, pythonCode)
      expect(ast).toBeTruthy()
      expect(ast?.rootNode.type).toBe("module")

      // Mock IDE operations (NOT tree-sitter)
      ;(mockIde.readFile as ReturnType<typeof vi.fn>).mockResolvedValue(pythonCode)

      const mockDefinition: RangeInFileWithContents = {
        filepath: "/workspace/os/path.py",
        range: {
          start: { line: 10, character: 0 },
          end: { line: 15, character: 0 },
        },
        contents: "def join(*args): ...",
      }

      ;(mockIde.gotoDefinition as ReturnType<typeof vi.fn>).mockResolvedValue([
        {
          filepath: mockDefinition.filepath,
          range: mockDefinition.range,
        },
      ])
      ;(mockIde.readRangeInFile as ReturnType<typeof vi.fn>).mockResolvedValue(mockDefinition.contents)

      const result = await (service as any)._getFileInfo(filepath)

      // Verify real tree-sitter found the imports
      expect(result).toBeTruthy()
      expect(result?.imports).toBeDefined()
      expect(result?.imports["join"]).toBeDefined()
      expect(result?.imports["exists"]).toBeDefined()
      expect(result?.imports["List"]).toBeDefined()
      expect(result?.imports["Dict"]).toBeDefined()
    })

    it("should NOT match imports in strings/comments (proves tree-sitter is used)", async () => {
      // This test PROVES tree-sitter is working, not regex
      const pythonCode = `from mymodule import MyClass

# This comment has "from fake import NotReal" but it's not code
text = "import something"
multiline = '''
from another import FakeImport
'''`

      const filepath = "/workspace/string_test.py"

      // Verify tree-sitter parses this correctly
      const ast = await getAst(filepath, pythonCode)
      expect(ast).toBeTruthy()

      // Find string nodes - tree-sitter should NOT match imports inside them
      const stringNodes = ast?.rootNode.descendantsOfType("string")
      expect(stringNodes?.length).toBeGreaterThan(0)
      ;(mockIde.readFile as ReturnType<typeof vi.fn>).mockResolvedValue(pythonCode)
      ;(mockIde.gotoDefinition as ReturnType<typeof vi.fn>).mockResolvedValue([
        {
          filepath: "/workspace/mymodule.py",
          range: {
            start: { line: 0, character: 0 },
            end: { line: 10, character: 0 },
          },
        },
      ])
      ;(mockIde.readRangeInFile as ReturnType<typeof vi.fn>).mockResolvedValue("class MyClass: ...")

      const result = await (service as any)._getFileInfo(filepath)

      // Should ONLY find MyClass, NOT "NotReal", "something", or "FakeImport"
      expect(result?.imports["MyClass"]).toBeDefined()
      expect(result?.imports["NotReal"]).toBeUndefined()
      expect(result?.imports["something"]).toBeUndefined()
      expect(result?.imports["FakeImport"]).toBeUndefined()
    })

    it("should handle real Python AST structure for imports", async () => {
      const pythonCode = `from collections import defaultdict, Counter
import json`

      const filepath = "/workspace/collections_test.py"

      // Verify tree-sitter creates proper AST
      const ast = await getAst(filepath, pythonCode)
      expect(ast).toBeTruthy()

      // Verify we can find import_from_statement nodes
      const importNodes = ast?.rootNode.descendantsOfType("import_from_statement")
      expect(importNodes?.length).toBe(1)

      // Verify import_statement nodes
      const importStmts = ast?.rootNode.descendantsOfType("import_statement")
      expect(importStmts?.length).toBe(1)
      ;(mockIde.readFile as ReturnType<typeof vi.fn>).mockResolvedValue(pythonCode)
      ;(mockIde.gotoDefinition as ReturnType<typeof vi.fn>).mockResolvedValue([])
      ;(mockIde.readRangeInFile as ReturnType<typeof vi.fn>).mockResolvedValue("")

      const result = await (service as any)._getFileInfo(filepath)

      expect(result?.imports["defaultdict"]).toBeDefined()
      expect(result?.imports["Counter"]).toBeDefined()
      expect(result?.imports["json"]).toBeDefined()
    })
  })

  describe("TypeScript Imports - Real Tree-sitter Parsing", () => {
    it("should extract named imports from ES6 import statements", async () => {
      const tsCode = `import { Component, useState } from 'react';
import { helper, utils } from './utils';
import defaultExport from './module';`

      const filepath = "/workspace/test.ts"

      // Verify tree-sitter can parse TypeScript
      const ast = await getAst(filepath, tsCode)
      expect(ast).toBeTruthy()
      expect(ast?.rootNode.type).toBe("program")
      ;(mockIde.readFile as ReturnType<typeof vi.fn>).mockResolvedValue(tsCode)
      ;(mockIde.gotoDefinition as ReturnType<typeof vi.fn>).mockResolvedValue([
        {
          filepath: "/workspace/react.ts",
          range: {
            start: { line: 0, character: 0 },
            end: { line: 5, character: 0 },
          },
        },
      ])
      ;(mockIde.readRangeInFile as ReturnType<typeof vi.fn>).mockResolvedValue("export const Component = ...")

      const result = await (service as any)._getFileInfo(filepath)

      expect(result?.imports["Component"]).toBeDefined()
      expect(result?.imports["useState"]).toBeDefined()
      expect(result?.imports["helper"]).toBeDefined()
      expect(result?.imports["utils"]).toBeDefined()
      expect(result?.imports["defaultExport"]).toBeDefined()
    })

    it("should NOT match import-like strings (proves tree-sitter works)", async () => {
      const tsCode = `import { realImport } from './module';

const code = "import { fakeImport } from 'fake'";
const template = \`
  // This looks like: import something
  but it's just a template literal
\`;`

      const filepath = "/workspace/string_imports.ts"

      // Verify tree-sitter correctly identifies string nodes
      const ast = await getAst(filepath, tsCode)
      expect(ast).toBeTruthy()

      const stringNodes = ast?.rootNode.descendantsOfType("string")
      const templateNodes = ast?.rootNode.descendantsOfType("template_string")
      expect((stringNodes?.length || 0) + (templateNodes?.length || 0)).toBeGreaterThan(0)
      ;(mockIde.readFile as ReturnType<typeof vi.fn>).mockResolvedValue(tsCode)
      ;(mockIde.gotoDefinition as ReturnType<typeof vi.fn>).mockResolvedValue([
        {
          filepath: "/workspace/module.ts",
          range: {
            start: { line: 0, character: 0 },
            end: { line: 5, character: 0 },
          },
        },
      ])
      ;(mockIde.readRangeInFile as ReturnType<typeof vi.fn>).mockResolvedValue("export const realImport = ...")

      const result = await (service as any)._getFileInfo(filepath)

      // Should only find realImport, NOT fakeImport or something
      expect(result?.imports["realImport"]).toBeDefined()
      expect(result?.imports["fakeImport"]).toBeUndefined()
      expect(result?.imports["something"]).toBeUndefined()
    })

    it("should handle real TypeScript AST for complex imports", async () => {
      const tsCode = `import { useState, useEffect } from 'react';
import { ComponentType } from 'react';
import defaultExport from './module';`

      const filepath = "/workspace/complex.ts"

      // Verify tree-sitter parses TypeScript imports correctly
      const ast = await getAst(filepath, tsCode)
      expect(ast).toBeTruthy()

      // Should find import_statement nodes
      const importStatements = ast?.rootNode.descendantsOfType("import_statement")
      expect(importStatements?.length).toBe(3)
      ;(mockIde.readFile as ReturnType<typeof vi.fn>).mockResolvedValue(tsCode)
      ;(mockIde.gotoDefinition as ReturnType<typeof vi.fn>).mockResolvedValue([])
      ;(mockIde.readRangeInFile as ReturnType<typeof vi.fn>).mockResolvedValue("")

      const result = await (service as any)._getFileInfo(filepath)

      // Tree-sitter query captures named imports and default imports
      expect(result?.imports["useState"]).toBeDefined()
      expect(result?.imports["useEffect"]).toBeDefined()
      expect(result?.imports["ComponentType"]).toBeDefined()
      expect(result?.imports["defaultExport"]).toBeDefined()
    })
  })
})
