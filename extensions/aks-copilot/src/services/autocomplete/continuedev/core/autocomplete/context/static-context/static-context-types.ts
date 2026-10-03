import * as fs from "fs/promises"
import type Parser from "web-tree-sitter"
type SyntaxNode = Parser.SyntaxNode
import { IDE } from "../../.."
import { localPathOrUriToPath } from "../../../util/pathToUri"
import { getFullLanguageName, getQueryForFile } from "../../../util/treeSitter"
import { getAst } from "../../util/ast"
import { findEnclosingTypeDeclaration, unwrapToBaseType } from "./tree-sitter-utils"
import { RelevantTypes, TypeSpanAndSourceFileAndAst } from "./types"

export async function extractRelevantTypes(
  ide: IDE,
  declText: string,
  typeName: string,
  startLine: number,
  currentFile: string,
  foundContents: Map<string, string>, // uri -> contents
): Promise<RelevantTypes> {
  const foundSoFar = new Map<string, TypeSpanAndSourceFileAndAst>() // identifier -> [full hover result, source]

  await extractRelevantTypesHelper(ide, declText, typeName, startLine, foundSoFar, currentFile, foundContents)

  return foundSoFar
}

export async function extractRelevantTypesHelper(
  ide: IDE,
  declText: string,
  typeName: string,
  startLine: number,
  foundSoFar: Map<string, TypeSpanAndSourceFileAndAst>, // identifier -> [full hover result, source]
  currentFile: string,
  foundContents: Map<string, string>, // uri -> contents
) {
  if (!foundSoFar.has(typeName)) {
    const ast = await getAst(currentFile, declText)
    if (!ast) {
      throw new Error(`failed to get ast for file ${currentFile}`)
    }
    foundSoFar.set(typeName, {
      typeSpan: declText,
      sourceFile: currentFile.slice(7),
      ast: ast,
    })

    const language = getFullLanguageName(currentFile)
    const query = await getQueryForFile(
      currentFile,
      `static-context-queries/relevant-types-queries/${language}-extract-identifiers.scm`,
    )
    if (!query) {
      throw new Error(`failed to get query for file ${currentFile} and language ${language}`)
    }

    const identifiers = query.captures(ast.rootNode)

    for (const { node } of identifiers) {
      if (foundSoFar.has(node.text)) continue

      try {
        const typeDefinitionResult = await ide.gotoTypeDefinition({
          filepath: currentFile,
          position: {
            character: node.startPosition.column,
            line: startLine + node.startPosition.row,
          },
        })

        if (typeDefinitionResult.length > 0) {
          const tdLocation = typeDefinitionResult[0]

          let content = ""

          if (foundContents.has(tdLocation.filepath)) {
            content = foundContents.get(tdLocation.filepath)!
          } else {
            content = await fs.readFile(localPathOrUriToPath(tdLocation.filepath), "utf8")
            foundContents.set(tdLocation.filepath, content)
          }

          const ast = await getAst(tdLocation.filepath, content)
          if (!ast) {
            throw new Error(`failed to get ast for file ${tdLocation.filepath}`)
          }
          const decl = findEnclosingTypeDeclaration(
            content,
            tdLocation.range.start.line,
            tdLocation.range.start.character,
            ast,
          )
          if (!decl) {
            console.error(`failed to get decl for file ${tdLocation.filepath}`)
          }

          if (decl) {
            await extractRelevantTypesHelper(
              ide,
              decl.fullText,
              node.text,
              tdLocation.range.start.line,
              foundSoFar,
              tdLocation.filepath,
              foundContents,
            )
          }
        }
      } catch (err) {
        console.log(err)
      }
    }
  }
}

export async function generateTargetTypes(
  relevantTypes: Map<string, TypeSpanAndSourceFileAndAst>,
  holeType: string,
) {
  const targetTypes = new Set<SyntaxNode>()
  const ast = await getAst("file.ts", `type T = ${holeType};`)
  if (!ast) {
    throw new Error(`failed to generate ast for ${holeType}`)
  }

  const alias = ast.rootNode.namedChild(0)
  if (!alias || alias.type !== "type_alias_declaration") {
    throw new Error("generateTargetTypes: Failed to parse type alias")
  }

  const valueNode = alias.childForFieldName("value")
  if (!valueNode) throw new Error("No type value found")

  const baseNode = unwrapToBaseType(valueNode)
  targetTypes.add(baseNode)
  await generateTargetTypesHelper(relevantTypes, holeType, targetTypes, baseNode)

  return targetTypes
}

export async function generateTargetTypesHelper(
  relevantTypes: Map<string, TypeSpanAndSourceFileAndAst>,
  currType: string,
  targetTypes: Set<SyntaxNode>,
  node: SyntaxNode | null,
): Promise<void> {
  if (!node) return

  if (node.type === "function_type") {
    const returnType = node.childForFieldName("return_type")
    if (returnType) {
      targetTypes.add(returnType)
      await generateTargetTypesHelper(relevantTypes, currType, targetTypes, returnType)
    }
  }

  if (node.type === "tuple_type") {
    for (const child of node.namedChildren) {
      if (child) {
        targetTypes.add(child)
        await generateTargetTypesHelper(relevantTypes, currType, targetTypes, child)
      }
    }
  }

  if (relevantTypes.has(node.text)) {
    const typeSpan = relevantTypes.get(node.text)?.typeSpan

    const ast = await getAst("file.ts", typeSpan!)
    if (!ast) {
      throw new Error(`failed to generate ast for ${typeSpan}`)
    }

    const alias = ast.rootNode.namedChild(0)
    if (!alias || alias.type !== "type_alias_declaration") {
      console.error("generateTargetTypesHelper: Failed to parse type alias")
      return
    }

    const valueNode = alias.childForFieldName("value")
    if (!valueNode) throw new Error("No type value found")

    const baseNode = unwrapToBaseType(valueNode)
    await generateTargetTypesHelper(relevantTypes, currType, targetTypes, baseNode)
  }

  return
}

export async function isTypeEquivalent(
  node: SyntaxNode,
  typ: SyntaxNode,
  relevantTypes: Map<string, TypeSpanAndSourceFileAndAst>,
  foundNormalForms: Map<string, string>,
): Promise<boolean> {
  if (!node || !typ) {
    return false
  }
  let normT1 = ""
  let normT2 = ""
  if (foundNormalForms.has(node.text)) {
    normT1 = foundNormalForms.get(node.text)!
  } else {
    normT1 = await normalize(node, relevantTypes)
    foundNormalForms.set(node.text, normT1)
  }
  if (foundNormalForms.has(typ.text)) {
    normT2 = foundNormalForms.get(typ.text)!
  } else {
    normT2 = await normalize(typ, relevantTypes)
    foundNormalForms.set(typ.text, normT2)
  }
  return normT1 === normT2
}

export async function normalize(
  node: SyntaxNode,
  relevantTypes: Map<string, TypeSpanAndSourceFileAndAst>,
): Promise<string> {
  if (!node) return ""

  switch (node.type) {
    case "function_type": {
      const params = node.child(0) // formal_parameters
      const returnType = node.childForFieldName("type") || node.namedChildren[1] // function_type → parameters, =>, return

      const paramTypes = await Promise.all(
        params?.namedChildren.map(async (param) => {
          if (!param) return ""
          return await normalize(param.childForFieldName("type") || param.namedChildren.at(-1) || param, relevantTypes)
        }) || [],
      )

      const ret = returnType ? await normalize(returnType, relevantTypes) : ""
      return `(${paramTypes.join(", ")}) => ${ret}`
    }

    case "tuple_type": {
      const elements = await Promise.all(
        node.namedChildren.map((c) => (c ? normalize(c, relevantTypes) : Promise.resolve(""))),
      )
      return `[${elements.join(", ")}]`
    }

    case "union_type": {
      const parts = await Promise.all(
        node.namedChildren.map((c) => (c ? normalize(c, relevantTypes) : Promise.resolve(""))),
      )
      return parts.join(" | ")
    }

    case "type_identifier": {
      const alias = relevantTypes.get(node.text)
      if (!alias) return node.text

      // Parse the alias's type span
      const wrapped = `type __TMP = ${alias};`
      const tree = await getAst("file.ts", wrapped)
      const valueNode = tree!.rootNode.descendantsOfType("type_alias_declaration")[0]?.childForFieldName("value")

      return normalize(valueNode!, relevantTypes)
    }

    case "predefined_type":
    case "number":
    case "string":
      return node.text

    default:
      // Fallback for types like array, etc.
      return node.text
  }
}
