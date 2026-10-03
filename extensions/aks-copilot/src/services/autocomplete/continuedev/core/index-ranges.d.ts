export interface RangeInFile {
  filepath: string
  range: Range
}

export interface Location {
  filepath: string
  position: Position
}

export interface Range {
  start: Position
  end: Position
}

export interface Position {
  line: number
  character: number
}

export interface RangeInFileWithContents {
  filepath: string
  range: {
    start: { line: number; character: number }
    end: { line: number; character: number }
  }
  contents: string
}
