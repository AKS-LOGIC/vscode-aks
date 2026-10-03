import type { AutocompleteLanguageInfo } from "./AutocompleteLanguageInfo"
import { BracketMatchingService } from "../filtering/BracketMatchingService"

// YAML
export const YAML: AutocompleteLanguageInfo = {
  name: "YAML",
  topLevelKeywords: [],
  singleLineComment: "#",
  endOfLine: [],
  lineFilters: [
    // Only display one list item at a time
    async function* ({ lines, fullStop }) {
      let seenListItem = false
      for await (const line of lines) {
        if (line.trim().startsWith("- ")) {
          if (seenListItem) {
            fullStop()
            break
          } else {
            seenListItem = true
          }
        }
        yield line
      }
    },
    // Don't allow consecutive lines of same key
    async function* ({ lines }) {
      let lastKey = undefined
      for await (const line of lines) {
        if (line.includes(":")) {
          const key = line.split(":")[0]
          if (key === lastKey) {
            break
          } else {
            yield line
            lastKey = key
          }
        } else {
          yield line
        }
      }
    },
  ],
}

export const Json: AutocompleteLanguageInfo = {
  name: "JSON",
  topLevelKeywords: [],
  singleLineComment: "//",
  endOfLine: [",", "}", "]"],
  charFilters: [
    function matchBrackets({ chars, prefix, suffix, filepath, multiline }) {
      const bracketMatchingService = new BracketMatchingService()
      return bracketMatchingService.stopOnUnmatchedClosingBracket(chars, prefix, suffix, filepath, multiline)
    },
  ],
}

export const Markdown: AutocompleteLanguageInfo = {
  name: "Markdown",
  topLevelKeywords: [],
  singleLineComment: "",
  endOfLine: [],
  useMultiline: ({ prefix }) => {
    const singleLineStarters = ["- ", "* ", /^\d+\. /, "> ", "```", /^#{1,6} /]
    let currentLine = prefix.split("\n").pop()
    if (!currentLine) {
      return true
    }
    currentLine = currentLine.trim()
    for (const starter of singleLineStarters) {
      if (typeof starter === "string" ? currentLine.startsWith(starter) : starter.test(currentLine)) {
        return false
      }
    }
    return true
  },
}
