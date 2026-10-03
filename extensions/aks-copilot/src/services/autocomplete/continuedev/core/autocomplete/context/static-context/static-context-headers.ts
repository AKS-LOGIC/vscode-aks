import type Parser from "web-tree-sitter"
type SyntaxNode = Parser.SyntaxNode
import { IDE, Position } from "../../.."
import { getAst } from "../../util/ast"
import { extractFunctionTypeFromDecl, extractTopLevelDecls, unwrapToBaseType } from "./tree-sitter-utils"
import { generateTargetTypes, isTypeEquivalent } from "./static-context-types"
import { RelevantHeaders, RelevantTypes, TypeSpanAndSourceFile, TypeSpanAndSourceFileAndAst } from "./types"

// TODO: This only works for TypeScript.
function convertToArrowType(signature: string): string {
  // Handle various function declaration formats.
  const patterns = [
    // Standard: functionName(params): returnType.
    /^(\w+)\s*\((.*?)\)\s*:\s*(.+)$/,
    // With generics: functionName<T>(params): returnType.
    /^(\w+)\s*<[^>]*>\s*\((.*?)\)\s*:\s*(.+)$/,
    // With modifiers: export function functionName(params): returnType.
    /^(?:export\s+)?(?:function\s+)?(\w+)\s*\((.*?)\)\s*:\s*(.+)$/,
  ]

  for (const pattern of patterns) {
    const match = signature.match(pattern)
    if (match) {
      const [, , parameters, returnType] = match
      return `(${parameters}) => ${returnType}`
    }
  }

  return signature
}

export async function extractRelevantHeaders(
  ide: IDE,
  sources: string[],
  relevantTypes: Map<string, TypeSpanAndSourceFileAndAst>,
  holeType: string,
  cursorPosition: Position,
  returnTypeIsAny: boolean,
): Promise<RelevantHeaders> {
  const relevantContext = new Set<TypeSpanAndSourceFile>()
  if (returnTypeIsAny) return relevantContext
  // NOTE: This is necessary because TypeScript sucks.
  // There is no way to compare objects by value,
  // so sets of objects starts to accumulate tons of duplicates.
  const relevantContextMap = new Map<string, TypeSpanAndSourceFile>()
  const foundNormalForms = new Map<string, string>()

  const targetTypes = await generateTargetTypes(relevantTypes, holeType)

  for (const source of sources) {
    const topLevelDecls = await extractTopLevelDecls(source)
    for (const tld of topLevelDecls) {
      // pattern 0 is let/const, 1 is var, 2 is fun
      const originalDeclText =
        tld.pattern === 2
          ? tld.captures.find((d) => d.name === "top.fn.decl")!.node.text
          : tld.captures.find((d) => d.name === "top.var.decl")!.node.text

      if (tld.pattern === 2) {
        // build a type span
        // TODO: this fails sometimes with Cannot read properties of undefined (reading 'text')
        // most likely due to my scm query and how I'm not attaching param name along with param type
        let funcType = ""
        try {
          funcType = extractFunctionTypeFromDecl(tld)
        } catch {
          // Most likely is the case that there is no explicit return type annotation.
          const sigHelp = await ide.getSignatureHelp({
            filepath: source,
            position: cursorPosition,
          })
          if (!sigHelp) continue
          funcType = sigHelp.signatures[0].label

          funcType = convertToArrowType(funcType)
        }
        const wrapped = `type __TMP = ${funcType};`

        const ast = await getAst("file.ts", wrapped)
        if (!ast) {
          throw new Error(`failed to generate ast for ${wrapped}`)
        }

        const alias = ast.rootNode.namedChild(0)
        if (!alias || alias.type !== "type_alias_declaration") {
          throw new Error("extractRelevantHeaders: Failed to parse type alias")
        }

        const valueNode = alias.childForFieldName("value")
        if (!valueNode) throw new Error("No type value found")

        const baseNode = unwrapToBaseType(valueNode)

        await extractRelevantHeadersHelper(
          originalDeclText,
          baseNode,
          targetTypes,
          relevantTypes,
          relevantContext,
          relevantContextMap,
          foundNormalForms,
          source,
        )
      } else {
        const varTypNode = tld.captures.find((d) => d.name === "top.var.type")!.node
        await extractRelevantHeadersHelper(
          originalDeclText,
          varTypNode,
          targetTypes,
          relevantTypes,
          relevantContext,
          relevantContextMap,
          foundNormalForms,
          source,
        )
      }
    }
  }

  for (const v of relevantContextMap.values()) {
    relevantContext.add(v)
  }

  return relevantContext
}

export async function extractRelevantHeadersHelper(
  originalDeclText: string,
  node: SyntaxNode,
  targetTypes: Set<SyntaxNode>,
  relevantTypes: Map<string, TypeSpanAndSourceFileAndAst>,
  relevantContext: Set<TypeSpanAndSourceFile>,
  relevantContextMap: Map<string, TypeSpanAndSourceFile>,
  foundNormalForms: Map<string, string>,
  source: string,
) {
  for (const typ of targetTypes) {
    if (await isTypeEquivalent(node, typ, relevantTypes, foundNormalForms)) {
      const ctx = { typeSpan: originalDeclText, sourceFile: source }
      relevantContextMap.set(JSON.stringify(ctx), ctx)
    }

    if (node.type === "function_type") {
      const retTypeNode = node.namedChildren.find((c) => c && c.type === "return_type")
      if (retTypeNode) {
        await extractRelevantHeadersHelper(
          originalDeclText,
          retTypeNode,
          targetTypes,
          relevantTypes,
          relevantContext,
          relevantContextMap,
          foundNormalForms,
          source,
        )
      }
    } else if (node.type === "tuple_type") {
      for (const c of node.namedChildren) {
        await extractRelevantHeadersHelper(
          originalDeclText,
          c!,
          targetTypes,
          relevantTypes,
          relevantContext,
          relevantContextMap,
          foundNormalForms,
          source,
        )
      }
    }
  }
}
