import { z } from 'zod'

// ─────────────────────────────────────────────
// Node Types
// ─────────────────────────────────────────────
export type NodeType = 'REQUEST_INPUTS' | 'CROP_IMAGE' | 'GEMINI' | 'RESPONSE'
export type RunStatus = 'PENDING' | 'RUNNING' | 'SUCCESS' | 'FAILED' | 'SKIPPED'
export type WorkflowStatus = 'DRAFT' | 'RUNNING' | 'COMPLETED' | 'FAILED' | 'PARTIAL'

// Handle data types for type-safe connections
export type HandleDataType = 'text' | 'image' | 'video' | 'audio' | 'file' | 'any'

export interface HandleMeta {
  id: string
  label: string
  dataType: HandleDataType
}

// ─────────────────────────────────────────────
// Node Data Shapes (stored in Node.data JSON)
// ─────────────────────────────────────────────
export interface RequestField {
  id: string
  type: 'text_field' | 'image_field'
  label: string
  value: string // text content or Transloadit URL
  previewUrl?: string // for image_field
}

export interface RequestInputsData {
  fields: RequestField[]
}

export interface CropImageData {
  x: number
  y: number
  width: number
  height: number
}

export interface GeminiData {
  systemPrompt: string
  model: string
  // Inline response from last run (populated after execution)
  lastResponse?: string
}

export interface ResponseData {
  // collected final output
  result?: string
}

export type NodeData =
  | RequestInputsData
  | CropImageData
  | GeminiData
  | ResponseData

// ─────────────────────────────────────────────
// React Flow Node shapes used in the canvas store
// ─────────────────────────────────────────────
export interface FlowNode {
  id: string
  type: NodeType
  position: { x: number; y: number }
  data: NodeData & {
    label: string
    isDeletable: boolean
    // Runtime status (not persisted, set by execution engine)
    runStatus?: RunStatus
    runOutput?: unknown
  }
}

export interface FlowEdge {
  id: string
  source: string
  target: string
  sourceHandle?: string | null
  targetHandle?: string | null
}

// ─────────────────────────────────────────────
// API Response shapes
// ─────────────────────────────────────────────
export interface WorkflowSummary {
  id: string
  name: string
  description: string | null
  status: WorkflowStatus
  updatedAt: string
  nodeCount: number
}

export interface WorkflowDetail extends WorkflowSummary {
  nodes: FlowNode[]
  edges: FlowEdge[]
}

export interface NodeRunDetail {
  id: string
  nodeId: string
  nodeLabel: string
  nodeType: NodeType
  status: RunStatus
  inputs: Record<string, unknown>
  output: Record<string, unknown>
  errorMessage: string | null
  durationMs: number | null
  startedAt: string | null
  finishedAt: string | null
}

export interface WorkflowRunDetail {
  id: string
  workflowId: string
  status: RunStatus
  inputs: Record<string, unknown>
  outputs: Record<string, unknown>
  startedAt: string | null
  finishedAt: string | null
  createdAt: string
  durationMs?: number | null
  nodeRuns: NodeRunDetail[]
}

// ─────────────────────────────────────────────
// Zod Schemas for API validation
// ─────────────────────────────────────────────
export const CreateWorkflowSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().max(500).optional(),
})

export const UpdateWorkflowSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().max(500).optional().nullable(),
  nodes: z.array(z.unknown()).optional(),
  edges: z.array(z.unknown()).optional(),
})

export const TriggerRunSchema = z.object({
  // Optional per-run input overrides
  inputs: z.record(z.string(), z.unknown()).optional(),
  // If provided, only run these specific node IDs
  nodeIds: z.array(z.string()).optional(),
})

// ─────────────────────────────────────────────
// Trigger.dev Payload Shapes
// ─────────────────────────────────────────────
export interface CropImagePayload {
  workflowRunId: string
  nodeRunId: string
  nodeId: string
  imageUrl: string
  x: number
  y: number
  width: number
  height: number
}

export interface CropImageResult {
  croppedUrl: string
}

export interface GeminiCallPayload {
  workflowRunId: string
  nodeRunId: string
  nodeId: string
  systemPrompt: string
  prompt: string
  model: string
  imageUrls?: string[]
  videoUrl?: string
  audioUrl?: string
  fileUrl?: string
}

export interface GeminiCallResult {
  text: string
}

// ─────────────────────────────────────────────
// DAG Execution Types
// ─────────────────────────────────────────────
export interface DAGNode {
  id: string
  type: NodeType
  data: NodeData
  deps: string[] // node IDs this node depends on
}

export interface ResolvedInputs {
  [handle: string]: unknown
}
