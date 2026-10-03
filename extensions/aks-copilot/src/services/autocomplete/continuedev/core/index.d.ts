declare global {
  interface Window {
    ide?: "vscode"
    windowId: string
    serverUrl: string
    vscMachineId: string
    vscMediaUrl: string
    fullColorTheme?: {
      rules?: {
        token?: string
        foreground?: string
      }[]
    }
    colorThemeName?: string
    workspacePaths?: string[]
    postIntellijMessage?: (messageType: string, data: any, messageIde: string) => void
  }
}

export * from "./index-chat"
export * from "./index-completion"
export * from "./index-ide"
export * from "./index-llm"
export * from "./index-misc"
export * from "./index-ranges"
export * from "./index-signature"
