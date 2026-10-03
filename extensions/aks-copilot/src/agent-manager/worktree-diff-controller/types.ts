import type { DiffFile } from "../../diff/types"
import type { WorktreeDiffEntry } from "../types"



export type Target = { sessionId: string; directory: string; baseBranch: string }

export type AgentManagerDiffFile = DiffFile & WorktreeDiffEntry