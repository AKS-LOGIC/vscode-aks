import { describe, it, expect, beforeEach, vi } from "vitest"
import { getProcessedSnippets } from "../getProcessedSnippets"
import { AutocompleteInput, AutocompleteContextProvider } from "../../types"
import { AutocompleteSnippetType } from "../../continuedev/core/autocomplete/types"
import { RooIgnoreController } from "../../../../core/ignore/RooIgnoreController"
import crypto from "crypto"
import { ContextRetrievalService } from "../../continuedev/core/autocomplete/context/ContextRetrievalService"
import { VsCodeIde } from "../../continuedev/core/vscode-test-harness/src/VSCodeIde"

vi.mock("vscode", () => ({
  Uri: {
    parse: (uriString: string) => ({
      toString: () => uriString,
      fsPath: uriString.replace("file://", ""),
    }),
    file: (path: string) => ({
      toString: () => `file://${path}`,
      fsPath: path,
    }),
  },
  workspace: {
    textDocuments: [],
    workspaceFolders: [],
  },
  window: {
    activeTextEditor: null,
  },
}))

vi.mock("../../continuedev/core/autocomplete/context/ContextRetrievalService", () => ({
  ContextRetrievalService: vi.fn().mockImplementation(() => ({
    initializeForFile: vi.fn().mockResolvedValue(undefined),
  })),
}))

vi.mock("../../continuedev/core/vscode-test-harness/src/VSCodeIde", () => ({
  VsCodeIde: vi.fn().mockImplementation(() => ({
    getWorkspaceDirs: vi.fn().mockResolvedValue(["file:///workspace"]),
  })),
}))

vi.mock("../../continuedev/core/autocomplete/util/HelperVars", () => ({
  HelperVars: {
    create: vi.fn().mockResolvedValue({
      filepath: "file:///test.ts",
      lang: { name: "typescript", singleLineComment: "//" },
    }),
  },
}))

vi.mock("../../continuedev/core/autocomplete/snippets/getAllSnippets", () => ({
  getAllSnippetsWithoutRace: vi.fn().mockResolvedValue({
    recentlyOpenedFileSnippets: [],
    importDefinitionSnippets: [],
    rootPathSnippets: [],
    recentlyEditedRangeSnippets: [],
    recentlyVisitedRangesSnippets: [],
    clipboardSnippets: [],
    staticSnippet: [],
  }),
}))

vi.mock("../../continuedev/core/autocomplete/templating/filtering", () => ({
  getSnippets: vi
    .fn()
    .mockImplementation((_helper, payload) => [
      ...payload.recentlyOpenedFileSnippets,
      ...payload.importDefinitionSnippets,
    ]),
}))

function createAutocompleteInput(filepath: string = "/test.ts"): AutocompleteInput {
  return {
    isUntitledFile: false,
    completionId: crypto.randomUUID(),
    filepath,
    pos: { line: 0, character: 0 },
    recentlyVisitedRanges: [],
    recentlyEditedRanges: [],
  }
}

describe("AutocompleteContextProvider", () => {
  let contextProvider: AutocompleteContextProvider
  let mockIgnoreController: Promise<RooIgnoreController> | undefined

  beforeEach(() => {
    vi.clearAllMocks()

    mockIgnoreController = undefined

    const ide = new VsCodeIde({} as any)
    const contextService = new ContextRetrievalService(ide)
    contextProvider = {
      ide,
      contextService,
      modelId: "codestral",
      ignoreController: mockIgnoreController,
    }
  })

  describe("getProcessedSnippets", () => {
    it("should return empty snippets when no snippets available", async () => {
      const input = createAutocompleteInput("/test.ts")
      const result = await getProcessedSnippets(
        input,
        "/test.ts",
        contextProvider.contextService,
        contextProvider.modelId,
        contextProvider.ide,
        contextProvider.ignoreController,
      )

      expect(result.snippetsWithUris).toEqual([])
      expect(result.helper).toBeDefined()
      expect(result.workspaceDirs).toEqual(["file:///workspace"])
    })

    it("should return processed snippets when snippets are available", async () => {
      const { getAllSnippetsWithoutRace } = await import("../../continuedev/core/autocomplete/snippets/getAllSnippets")

      ;(getAllSnippetsWithoutRace as any).mockResolvedValueOnce({
        recentlyOpenedFileSnippets: [
          {
            filepath: "/recent.ts",
            content: "const recent = 1;",
            type: AutocompleteSnippetType.Code,
          },
        ],
        importDefinitionSnippets: [],
        rootPathSnippets: [],
        recentlyEditedRangeSnippets: [],
        recentlyVisitedRangesSnippets: [],
        clipboardSnippets: [],
        staticSnippet: [],
      })

      const input = createAutocompleteInput("/test.ts")
      const result = await getProcessedSnippets(
        input,
        "/test.ts",
        contextProvider.contextService,
        contextProvider.modelId,
        contextProvider.ide,
        contextProvider.ignoreController,
      )

      expect(result.snippetsWithUris).toHaveLength(1)
      expect(result.snippetsWithUris[0]).toEqual({
        filepath: "file:///recent.ts",
        content: "const recent = 1;",
        type: AutocompleteSnippetType.Code,
      })
    })

    it("should process multiple snippets correctly", async () => {
      const { getAllSnippetsWithoutRace } = await import("../../continuedev/core/autocomplete/snippets/getAllSnippets")

      ;(getAllSnippetsWithoutRace as any).mockResolvedValueOnce({
        recentlyOpenedFileSnippets: [
          {
            filepath: "/file1.ts",
            content: "const first = 1;",
            type: AutocompleteSnippetType.Code,
          },
        ],
        importDefinitionSnippets: [
          {
            filepath: "/file2.ts",
            content: "const second = 2;",
            type: AutocompleteSnippetType.Code,
          },
        ],
        rootPathSnippets: [],
        recentlyEditedRangeSnippets: [],
        recentlyVisitedRangesSnippets: [],
        clipboardSnippets: [],
        staticSnippet: [],
      })

      const input = createAutocompleteInput("/test.ts")
      const result = await getProcessedSnippets(
        input,
        "/test.ts",
        contextProvider.contextService,
        contextProvider.modelId,
        contextProvider.ide,
        contextProvider.ignoreController,
      )

      expect(result.snippetsWithUris).toHaveLength(2)
      expect(result.snippetsWithUris[0]).toEqual({
        filepath: "file:///file1.ts",
        content: "const first = 1;",
        type: AutocompleteSnippetType.Code,
      })
      expect(result.snippetsWithUris[1]).toEqual({
        filepath: "file:///file2.ts",
        content: "const second = 2;",
        type: AutocompleteSnippetType.Code,
      })
    })

    it("should propagate errors from getAllSnippetsWithoutRace", async () => {
      const { getAllSnippetsWithoutRace } = await import("../../continuedev/core/autocomplete/snippets/getAllSnippets")

      ;(getAllSnippetsWithoutRace as any).mockRejectedValueOnce(new Error("Test error"))

      const input = createAutocompleteInput("/test.ts")

      await expect(
        getProcessedSnippets(
          input,
          "/test.ts",
          contextProvider.contextService,
          contextProvider.modelId,
          contextProvider.ide,
          contextProvider.ignoreController,
        ),
      ).rejects.toThrow("Test error")
    })
  })
})
