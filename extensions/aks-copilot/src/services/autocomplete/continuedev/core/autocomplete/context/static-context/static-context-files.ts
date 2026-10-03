import * as fs from "fs/promises"
import path from "path"
import { localPathOrUriToPath } from "../../../util/pathToUri"

export function insertAtPosition(
  contents: string,
  cursorPosition: { line: number; character: number },
  insertText: string,
): string {
  const lines = contents.split(/\r?\n/) // Handle both LF and CRLF line endings
  const { line, character } = cursorPosition

  if (line < 0 || line >= lines.length) {
    throw new Error("Invalid line number")
  }

  const targetLine = lines[line]
  if (character < 0 || character > targetLine.length) {
    throw new Error("Invalid character index")
  }

  // Insert the text
  lines[line] = targetLine.slice(0, character) + insertText + targetLine.slice(character)

  return lines.join("\n") // Reconstruct the file
}

export async function getTypeScriptFilesFromWorkspaces(workspaceUris: string[]): Promise<string[]> {
  const tsExtensions = [".ts"]
  const allTsFiles: string[] = []

  for (const workspaceUri of workspaceUris) {
    try {
      // Convert URI to file path
      const folderPath = workspaceUri.startsWith("file://") ? new URL(workspaceUri).pathname : workspaceUri

      const tsFiles = await scanDirectoryForTypeScriptFiles(folderPath, tsExtensions)
      allTsFiles.push(...tsFiles)
    } catch (error) {
      console.error(`Error scanning workspace ${workspaceUri}:`, error)
    }
  }

  return allTsFiles
}

export async function scanDirectoryForTypeScriptFiles(dirPath: string, tsExtensions: string[]): Promise<string[]> {
  const tsFiles: string[] = []

  const shouldSkipDirectory = (dirName: string): boolean => {
    const skipDirs = [
      "node_modules",
      ".git",
      ".vscode",
      "dist",
      "build",
      "out",
      ".next",
      "coverage",
      ".nyc_output",
      "tmp",
      "temp",
      ".cache",
    ]

    return skipDirs.includes(dirName) || dirName.startsWith(".")
  }

  async function scanRecursively(currentPath: string): Promise<void> {
    try {
      const entries = await fs.readdir(currentPath, {
        withFileTypes: true,
      })

      for (const entry of entries) {
        const fullPath = localPathOrUriToPath(path.join(currentPath, entry.name))

        if (entry.isDirectory()) {
          // Skip common directories that typically don't contain source files
          if (!shouldSkipDirectory(entry.name)) {
            await scanRecursively(fullPath)
          }
        } else if (entry.isFile()) {
          const extension = path.extname(entry.name).toLowerCase()
          if (tsExtensions.includes(extension)) {
            tsFiles.push(fullPath)
          }
        }
      }
    } catch (error) {
      console.error(`Error reading directory ${currentPath}:`, error)
    }
  }

  await scanRecursively(dirPath)
  return tsFiles
}
