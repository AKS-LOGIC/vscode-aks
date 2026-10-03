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
    describe("Python Import Queries", () => {
      it("should find dotted_name nodes in from imports", async () => {
        const code = `from os.path import join`
        const tree = await getAst("test.py", code)

        expect(tree).toBeTruthy()
        if (!tree) return

        // Tree-sitter should parse dotted names correctly
        const dottedNames = tree.rootNode.descendantsOfType("dotted_name")
        expect(dottedNames.length).toBeGreaterThan(0)

        // Verify the dotted name structure
        const osPath = dottedNames.find((n) => n && n.text === "os.path")
        expect(osPath).toBeTruthy()
      })

      it("should distinguish import names from module paths", async () => {
        const code = `from collections import defaultdict, Counter`
        const tree = await getAst("test.py", code)

        expect(tree).toBeTruthy()
        if (!tree) return

        // The imported names should be captured separately from the module
        const importFromStmt = tree.rootNode.descendantsOfType("import_from_statement")[0]
        expect(importFromStmt).toBeTruthy()
        if (!importFromStmt) return

        // Find the actual imported names (not the module name)
        const allIdentifiers = importFromStmt.descendantsOfType("dotted_name")
        const texts = allIdentifiers.map((n) => n && n.text).filter(Boolean)

        // Should include the imported names
        expect(texts.some((t) => t && (t === "defaultdict" || t.includes("defaultdict")))).toBe(true)
        expect(texts.some((t) => t && (t === "Counter" || t.includes("Counter")))).toBe(true)
      })

      it("should handle aliased imports", async () => {
        const code = `import numpy as np\nfrom typing import List as ListType`
        const tree = await getAst("test.py", code)

        expect(tree).toBeTruthy()
        if (!tree) return

        // Should find both import types
        const importStmts = tree.rootNode.descendantsOfType("import_statement")
        const importFromStmts = tree.rootNode.descendantsOfType("import_from_statement")

        expect(importStmts.length).toBeGreaterThan(0)
        expect(importFromStmts.length).toBeGreaterThan(0)

        // Verify alias nodes exist
        const aliasedImport = tree.rootNode.descendantsOfType("aliased_import")
        expect(aliasedImport.length).toBeGreaterThan(0)
      })

      it("should find wildcard imports", async () => {
        const code = `from module import *`
        const tree = await getAst("test.py", code)

        expect(tree).toBeTruthy()
        if (!tree) return

        const importFromStmt = tree.rootNode.descendantsOfType("import_from_statement")[0]
        expect(importFromStmt).toBeTruthy()

        // Should have a wildcard import node
        const wildcardImport = tree.rootNode.descendantsOfType("wildcard_import")
        expect(wildcardImport.length).toBeGreaterThan(0)
      })

      it("should handle relative imports", async () => {
        const code = `from . import helper\nfrom ..utils import config`
        const tree = await getAst("test.py", code)

        expect(tree).toBeTruthy()
        if (!tree) return

        const importFromStmts = tree.rootNode.descendantsOfType("import_from_statement")
        expect(importFromStmts.length).toBe(2)

        // Verify relative import prefix
        const relativeImport = tree.rootNode.descendantsOfType("relative_import")
        expect(relativeImport.length).toBeGreaterThan(0)
      })
    })

    describe("TypeScript Import Queries", () => {
      it("should find named imports in import specifiers", async () => {
        const code = `import { useState, useEffect } from 'react';`
        const tree = await getAst("test.ts", code)

        expect(tree).toBeTruthy()
        if (!tree) return

        // Should find import specifier nodes
        const importSpecifiers = tree.rootNode.descendantsOfType("import_specifier")
        expect(importSpecifiers.length).toBe(2)

        // Verify the names
        const names = importSpecifiers.map((spec) => {
          if (!spec) return undefined
          const identifier = spec.childForFieldName("name")
          return identifier?.text
        })
        expect(names).toContain("useState")
        expect(names).toContain("useEffect")
      })

      it("should handle default imports", async () => {
        const code = `import React from 'react';`
        const tree = await getAst("test.ts", code)

        expect(tree).toBeTruthy()
        if (!tree) return

        const importStatement = tree.rootNode.descendantsOfType("import_statement")[0]
        expect(importStatement).toBeTruthy()
        if (!importStatement) return

        // Should find identifier for default import
        const identifiers = importStatement.descendantsOfType("identifier")
        expect(identifiers.some((id) => id && id.text === "React")).toBe(true)
      })

      it("should handle namespace imports", async () => {
        const code = `import * as Utils from './utils';`
        const tree = await getAst("test.ts", code)

        expect(tree).toBeTruthy()
        if (!tree) return

        const importStatement = tree.rootNode.descendantsOfType("import_statement")[0]
        expect(importStatement).toBeTruthy()

        // Should find namespace import
        const namespaceImport = tree.rootNode.descendantsOfType("namespace_import")
        expect(namespaceImport.length).toBeGreaterThan(0)
        if (!namespaceImport[0]) return

        // Verify the alias name
        const identifiers = namespaceImport[0].descendantsOfType("identifier")
        expect(identifiers.some((id) => id && id.text === "Utils")).toBe(true)
      })

      it("should handle side-effect imports", async () => {
        const code = `import './styles.css';`
        const tree = await getAst("test.ts", code)

        expect(tree).toBeTruthy()
        if (!tree) return

        const importStatement = tree.rootNode.descendantsOfType("import_statement")[0]
        expect(importStatement).toBeTruthy()
        if (!importStatement) return

        // Should have string literal for the path
        const strings = importStatement.descendantsOfType("string")
        expect(strings.length).toBeGreaterThan(0)
      })

      it("should handle mixed imports", async () => {
        const code = `import React, { Component, useState } from 'react';`
        const tree = await getAst("test.ts", code)

        expect(tree).toBeTruthy()
        if (!tree) return

        const importStatement = tree.rootNode.descendantsOfType("import_statement")[0]
        expect(importStatement).toBeTruthy()
        if (!importStatement) return

        // Should have both default and named imports
        const importSpecifiers = importStatement.descendantsOfType("import_specifier")
        expect(importSpecifiers.length).toBe(2) // Component and useState

        // Should also have the default import identifier
        const allIdentifiers = importStatement.descendantsOfType("identifier")
        expect(allIdentifiers.some((id) => id && id.text === "React")).toBe(true)
      })

      it("should handle import aliases", async () => {
        const code = `import { LongName as Short } from './module';`
        const tree = await getAst("test.ts", code)

        expect(tree).toBeTruthy()
        if (!tree) return

        const importSpecifier = tree.rootNode.descendantsOfType("import_specifier")[0]
        expect(importSpecifier).toBeTruthy()
        if (!importSpecifier) return

        // Should find both the original and alias names
        const nameField = importSpecifier.childForFieldName("name")
        const aliasField = importSpecifier.childForFieldName("alias")

        expect(nameField?.text).toBe("LongName")
        expect(aliasField?.text).toBe("Short")
      })
    })
  })
})
