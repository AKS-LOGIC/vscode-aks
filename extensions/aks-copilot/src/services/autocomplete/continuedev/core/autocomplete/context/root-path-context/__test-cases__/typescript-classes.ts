export const CLASS_METHODS = [
  {
    nodeType: "method_declaration with a param and a return type",
    fileName: "typescript/classMethods.ts",
    language: "TypeScript",
    cursorPosition: { line: 4, character: 8 },
    definitionPositions: [
      { row: 3, column: 32 }, // Person
      { row: 3, column: 42 }, // Address
    ],
  },
  {
    nodeType: "method_declaration without arguments",
    fileName: "typescript/classMethods.ts",
    language: "TypeScript",
    cursorPosition: { line: 8, character: 8 },
    definitionPositions: [
      { row: 7, column: 31 }, // Address
    ],
  },
  {
    nodeType: "method_declaration without return type",
    fileName: "typescript/classMethods.ts",
    language: "TypeScript",
    cursorPosition: { line: 12, character: 8 },
    definitionPositions: [
      { row: 11, column: 25 }, // Person
    ],
  },
  {
    nodeType: "method_declaration with array type arguments",
    fileName: "typescript/classMethods.ts",
    language: "TypeScript",
    cursorPosition: { line: 16, character: 8 },
    definitionPositions: [
      { row: 15, column: 25 }, // Person
    ],
  },
  {
    nodeType: "method_declaration with array type arguments and array type return",
    fileName: "typescript/classMethods.ts",
    language: "TypeScript",
    cursorPosition: { line: 20, character: 8 },
    definitionPositions: [
      { row: 19, column: 28 }, // Person
      { row: 19, column: 40 }, // Address
    ],
  },
  {
    nodeType: "method_declaration with with generic params and generic return type",
    fileName: "typescript/classMethods.ts",
    language: "TypeScript",
    cursorPosition: { line: 24, character: 8 },
    definitionPositions: [
      { row: 23, column: 36 }, // Person
      { row: 23, column: 44 }, // Address
      { row: 23, column: 54 }, // Person
      { row: 23, column: 62 }, // Address
    ],
  },
  {
    nodeType: "method_declaration with union type params and union return type",
    fileName: "typescript/classMethods.ts",
    language: "TypeScript",
    cursorPosition: { line: 28, character: 8 },
    definitionPositions: [
      { row: 27, column: 34 }, // Person
      { row: 27, column: 44 }, // Address
      { row: 27, column: 53 }, // Person
      { row: 27, column: 63 }, // Address
    ],
  },
  {
    nodeType: "method_declaration with two arguments",
    fileName: "typescript/classMethods.ts",
    language: "TypeScript",
    cursorPosition: { line: 32, character: 8 },
    definitionPositions: [
      { row: 31, column: 35 }, // Person
      { row: 31, column: 53 }, // Address
    ],
  },
]

export const CLASS_DEFINITIONS = [
  {
    nodeType: "class_declaration with base class",
    fileName: "typescript/classes.ts",
    language: "TypeScript",
    cursorPosition: { line: 2, character: 31 },
    definitionPositions: [
      { row: 2, column: 29 }, // BaseClass
    ],
  },
  {
    nodeType: "class_declaration with interface",
    fileName: "typescript/classes.ts",
    language: "TypeScript",
    cursorPosition: { line: 4, character: 39 },
    definitionPositions: [
      { row: 4, column: 37 }, // FirstInterface
    ],
  },
  {
    nodeType: "class_declaration with base class and multiple interfaces",
    fileName: "typescript/classes.ts",
    language: "TypeScript",
    cursorPosition: { line: 6, character: 74 },
    definitionPositions: [
      { row: 6, column: 29 }, // BaseClass
      { row: 6, column: 55 }, // FirstInterface
      { row: 6, column: 72 }, // SecondInterface
    ],
  },
  {
    nodeType: "class_declaration with base class and multiple interfaces",
    fileName: "typescript/classes.ts",
    language: "TypeScript",
    cursorPosition: { line: 6, character: 74 },
    definitionPositions: [
      { row: 6, column: 29 }, // BaseClass
      { row: 6, column: 55 }, // FirstInterface
      { row: 6, column: 72 }, // SecondInterface
    ],
  },
  {
    nodeType: "class_declaration with generic base class and generic interface",
    fileName: "typescript/classes.ts",
    language: "TypeScript",
    cursorPosition: { line: 8, character: 69 },
    definitionPositions: [
      { row: 8, column: 29 }, // BaseClass
      { row: 8, column: 61 }, // FirstInterface
      { row: 8, column: 34 }, // User
      { row: 8, column: 66 }, // User
    ],
  },
]
