export interface ChunkWithoutID {
  content: string
  startLine: number
  endLine: number
  signature?: string
  otherMetadata?: { [key: string]: any }
}

export interface Chunk extends ChunkWithoutID {
  digest: string
  filepath: string
  index: number // Index of the chunk in the document at filepath
}

export interface IndexingProgressUpdate {
  progress: number
  desc: string
  shouldClearIndexes?: boolean
  status: "loading" | "waiting" | "indexing" | "done" | "failed" | "paused" | "disabled" | "cancelled"
  debugInfo?: string
  warnings?: string[]
}
