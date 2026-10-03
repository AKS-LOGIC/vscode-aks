import path from "path"
import { pathToFileURL } from "url"
import { IDE, Position } from "../../.."
import { localPathOrUriToPath } from "../../../util/pathToUri"
import { getFullLanguageName, getQueryForFile } from "../../../util/treeSitter"
import { AutocompleteSnippetType, AutocompleteStaticSnippet } from "../../types"
import { getAst } from "../../util/ast"
import { HelperVars } from "../../util/HelperVars"
import { extractRelevantHeaders } from "./static-context-headers"
import { getTypeScriptFilesFromWorkspaces, insertAtPosition } from "./static-context-files"
import { extractRelevantTypes } from "./static-context-types"
import { HoleContext, StaticContext } from "./types"

export class StaticContextService {
  private readonly ide: IDE

  constructor(ide: IDE) {
    this.ide = ide
  }

  public logAutocompleteStaticSnippet(ctx: StaticContext, label = "Static Snippet") {
    console.log(`=== ${label} ===`)
    console.log("Hole Type:", ctx.holeType)

    console.log(`\nRelevant Types (${ctx.relevantTypes.size} files):`)
    ctx.relevantTypes.forEach((types, filepath) => {
      console.log(`  📁 ${filepath}`)
      types.forEach((type) => console.log(`    • ${type}`))
    })

    console.log(`\nRelevant Headers (${ctx.relevantHeaders.size} files):`)
    ctx.relevantHeaders.forEach((headers, filepath) => {
      console.log(`  📁 ${filepath}`)
      headers.forEach((header) => console.log(`    • ${header}`))
    })
  }

  public async getContext(helper: HelperVars): Promise<AutocompleteStaticSnippet[]> {
    const tsFiles = await getTypeScriptFilesFromWorkspaces(helper.workspaceUris)
    // Get the three contexts holeContext, relevantTypes, relevantHeaders.
    const holeContext = await this.getHoleContext(helper.fileContents, helper.filepath, helper.pos)

    const relevantTypes = await extractRelevantTypes(
      this.ide,
      holeContext.fullHoverResult,
      holeContext.functionName,
      holeContext.range.start.line,
      holeContext.source,
      new Map<string, string>(),
    )

    const relevantHeaders = await extractRelevantHeaders(
      this.ide,
      tsFiles,
      relevantTypes,
      holeContext.functionTypeSpan,
      helper.pos,
      holeContext.returnTypeIsAny,
    )

    const relevantTypesToReturn: Map<string, string[]> = new Map<string, string[]>()
    relevantTypes.forEach(({ typeSpan: v, sourceFile: src }, _) => {
      if (relevantTypesToReturn.has(src)) {
        const updated = relevantTypesToReturn.get(src)!
        updated.push(v)
        relevantTypesToReturn.set(src, updated)
      } else {
        relevantTypesToReturn.set(src, [v])
      }
    })

    const relevantHeadersToReturn: Map<string, string[]> = new Map<string, string[]>()
    relevantHeaders.forEach(({ typeSpan: v, sourceFile: src }) => {
      if (relevantHeadersToReturn.has(src)) {
        const updated = relevantHeadersToReturn.get(src)!
        if (!updated.includes(v)) {
          updated.push(v)
        }
        relevantHeadersToReturn.set(src, updated)
      } else {
        relevantHeadersToReturn.set(src, [v])
      }
    })

    const ctx = {
      holeType: holeContext.functionTypeSpan,
      relevantTypes: relevantTypesToReturn,
      relevantHeaders: relevantHeadersToReturn,
    }

    this.logAutocompleteStaticSnippet(ctx)

    const snippets: AutocompleteStaticSnippet[] = []

    snippets.push({
      type: AutocompleteSnippetType.Static,
      filepath: pathToFileURL(path.resolve(holeContext.source)).toString(),
      content: holeContext.fullHoverResult,
    })

    for (const [filepath, typs] of ctx.relevantTypes.entries()) {
      snippets.push({
        type: AutocompleteSnippetType.Static,
        filepath: pathToFileURL(path.resolve(filepath)).toString(),
        content: typs.join("\n"),
      })
    }

    for (const [filepath, headers] of ctx.relevantHeaders.entries()) {
      snippets.push({
        type: AutocompleteSnippetType.Static,
        filepath: pathToFileURL(path.resolve(filepath)).toString(),
        content: headers.join("\n"),
      })
    }

    return snippets
  }

  private async getHoleContext(
    sketchFileContent: string,
    sketchFilePath: string,
    cursorPosition: Position,
  ): Promise<HoleContext> {
    // We need to inject the hole @ to trigger a treesitter error node.
    sketchFilePath = localPathOrUriToPath(sketchFilePath)
    const injectedContent = insertAtPosition(sketchFileContent, cursorPosition, "@;")

    // The hole's position is cursorPosition.

    // Use treesitter to parse.
    const ast = await getAst(sketchFilePath, injectedContent)
    if (!ast) {
      throw new Error("failed to get ast")
    }
    const language = getFullLanguageName(sketchFilePath)
    const query = await getQueryForFile(sketchFilePath, `static-context-queries/hole-queries/${language}.scm`)
    if (!query) {
      throw new Error(`getHoleContext: failed to get query for file ${sketchFilePath} and language ${language}`)
    }

    const captures = query.captures(ast.rootNode)
    const res: HoleContext = {
      fullHoverResult: "",
      functionName: "",
      functionTypeSpan: "",
      returnTypeIsAny: false,
      range: {
        start: { line: 0, character: 0 },
        end: { line: 0, character: 0 },
      },
      source: `file://${sketchFilePath}`,
    }
    let paramsTypes = ""
    for (const c of captures) {
      const { name, node } = c

      switch (name) {
        case "function.decl": {
          res.fullHoverResult = node.text
          break
        }
        case "function.name": {
          res.functionName = node.text
          break
        }
        case "function.params": {
          paramsTypes = node.text
          res.range = {
            start: {
              line: node.startPosition.row,
              character: node.startPosition.column,
            },
            end: {
              line: node.endPosition.row,
              character: node.endPosition.column,
            },
          }
          break
        }
        case "function.type": {
          res.functionTypeSpan = node.text
          res.range = {
            start: {
              line: node.startPosition.row,
              character: node.startPosition.column,
            },
            end: {
              line: node.endPosition.row,
              character: node.endPosition.column,
            },
          }
          break
        }
      }
    }

    if (res.functionTypeSpan === "") {
      res.functionTypeSpan = `${paramsTypes} => any`
      res.returnTypeIsAny = true
    }

    return res
  }
}
