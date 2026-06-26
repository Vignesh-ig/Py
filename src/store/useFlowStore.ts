import { create } from 'zustand'
import { addEdge, applyNodeChanges, applyEdgeChanges } from 'reactflow'
import type {
  Node,
  Edge,
  Connection,
  NodeChange,
  EdgeChange,
} from 'reactflow'
import type { RunStatus, WorkflowRunDetail } from '@/lib/types'
import { wouldCreateCycle } from '@/lib/dag'
import { isProtectedNodeType, reactFlowToPrismaType } from '@/lib/nodeMapping'

const HANDLE_TYPES: Record<string, 'text' | 'image' | 'video' | 'audio' | 'file' | 'any'> = {
  text_field: 'text',
  image_field: 'image',
  'input-image': 'image',
  'output-image': 'image',
  x: 'text',
  y: 'text',
  width: 'text',
  height: 'text',
  prompt: 'text',
  systemPrompt: 'text',
  'system-prompt': 'text',
  image: 'image',
  video: 'video',
  audio: 'audio',
  file: 'file',
  response: 'text',
  result: 'any',
}

interface NodeRunStatus {
  status: RunStatus
  output?: unknown
  inputs?: unknown
  durationMs?: number
  errorMessage?: string
}

interface HistorySnapshot {
  nodes: Node[]
  edges: Edge[]
}

interface FlowState {
  nodes: Node[]
  edges: Edge[]
  workflowId: string | null
  workflowName: string
  isSaving: boolean
  lastSavedAt: Date | null
  past: HistorySnapshot[]
  future: HistorySnapshot[]
  currentRunId: string | null
  nodeRunStatuses: Record<string, NodeRunStatus>
  runs: WorkflowRunDetail[]
  isHistoryOpen: boolean
  runHandler: ((nodeIds?: string[]) => Promise<void>) | null

  setWorkflow: (id: string, name: string, nodes: Node[], edges: Edge[]) => void
  onNodesChange: (changes: NodeChange[]) => void
  onEdgesChange: (changes: EdgeChange[]) => void
  onConnect: (connection: Connection) => void
  addNode: (node: Node) => void
  updateNodeData: (nodeId: string, data: Partial<Node['data']>) => void
  setIsSaving: (v: boolean) => void
  setLastSavedAt: (d: Date) => void
  undo: () => void
  redo: () => void
  pushHistory: () => void
  setCurrentRun: (runId: string | null) => void
  setNodeRunStatus: (nodeId: string, status: NodeRunStatus) => void
  clearRunStatuses: () => void
  setRuns: (runs: WorkflowRunDetail[]) => void
  prependRun: (run: WorkflowRunDetail) => void
  updateRun: (run: WorkflowRunDetail) => void
  setIsHistoryOpen: (v: boolean) => void
  setRunHandler: (fn: ((nodeIds?: string[]) => Promise<void>) | null) => void
  exportWorkflow: () => string
  importWorkflow: (json: string) => void
}

function snapshot(state: Pick<FlowState, 'nodes' | 'edges'>): HistorySnapshot {
  return {
    nodes: JSON.parse(JSON.stringify(state.nodes)),
    edges: JSON.parse(JSON.stringify(state.edges)),
  }
}

export const useFlowStore = create<FlowState>((set, get) => ({
  nodes: [],
  edges: [],
  workflowId: null,
  workflowName: 'Untitled Workflow',
  isSaving: false,
  lastSavedAt: null,
  past: [],
  future: [],
  currentRunId: null,
  nodeRunStatuses: {},
  runs: [],
  isHistoryOpen: false,
  runHandler: null,

  setWorkflow: (id, name, nodes, edges) =>
    set({ workflowId: id, workflowName: name, nodes, edges, past: [], future: [] }),

  pushHistory: () => {
    const { nodes, edges, past } = get()
    set({ past: [...past, snapshot({ nodes, edges })].slice(-50), future: [] })
  },

  undo: () => {
    const { past, nodes, edges, future } = get()
    if (past.length === 0) return
    const previous = past[past.length - 1]
    set({
      past: past.slice(0, -1),
      future: [snapshot({ nodes, edges }), ...future],
      nodes: previous.nodes,
      edges: previous.edges,
    })
  },

  redo: () => {
    const { future, nodes, edges, past } = get()
    if (future.length === 0) return
    const next = future[0]
    set({
      future: future.slice(1),
      past: [...past, snapshot({ nodes, edges })],
      nodes: next.nodes,
      edges: next.edges,
    })
  },

  onNodesChange: (changes) => {
    const filtered = changes.filter((change) => {
      if (change.type !== 'remove') return true
      const node = get().nodes.find((n) => n.id === change.id)
      if (!node?.type) return true
      return !isProtectedNodeType(node.type)
    })
    if (filtered.some((c) => c.type === 'remove' || c.type === 'add')) {
      get().pushHistory()
    }
    set((state) => ({
      nodes: applyNodeChanges(filtered, state.nodes),
    }))
  },

  onEdgesChange: (changes) => {
    if (changes.some((c) => c.type === 'remove' || c.type === 'add')) {
      get().pushHistory()
    }
    set((state) => ({
      edges: applyEdgeChanges(changes, state.edges),
    }))
  },

  onConnect: (connection) => {
    const { edges, nodes } = get()
    const source = connection.source!
    const target = connection.target!

    if (
      wouldCreateCycle(
        edges.map((e) => ({
          id: e.id,
          source: e.source,
          target: e.target,
          sourceHandle: e.sourceHandle,
          targetHandle: e.targetHandle,
        })),
        source,
        target
      )
    ) {
      return
    }

    const sourceHandleId = connection.sourceHandle ?? ''
    const targetHandleId = connection.targetHandle ?? ''
    const sourceType = HANDLE_TYPES[sourceHandleId]
    const targetType = HANDLE_TYPES[targetHandleId]

    if (sourceType && targetType && targetType !== 'any' && sourceType !== targetType) {
      return
    }

    const targetNode = nodes.find((n) => n.id === target)
    if (targetNode?.type && reactFlowToPrismaType(targetNode.type) === 'REQUEST_INPUTS') {
      return
    }
    const sourceNode = nodes.find((n) => n.id === source)
    if (sourceNode?.type && reactFlowToPrismaType(sourceNode.type) === 'RESPONSE') {
      return
    }

    get().pushHistory()
    set((state) => ({
      edges: addEdge(
        {
          ...connection,
          id: `edge-${Date.now()}-${Math.random().toString(36).slice(2)}`,
          animated: true,
          style: { stroke: '#9333ea', strokeWidth: 2 },
        },
        state.edges
      ),
    }))
  },

  addNode: (node) => {
    get().pushHistory()
    set((state) => ({ nodes: [...state.nodes, { ...node, deletable: true }] }))
  },

  updateNodeData: (nodeId, data) =>
    set((state) => ({
      nodes: state.nodes.map((n) =>
        n.id === nodeId ? { ...n, data: { ...n.data, ...data } } : n
      ),
    })),

  setIsSaving: (v) => set({ isSaving: v }),
  setLastSavedAt: (d) => set({ lastSavedAt: d }),
  setCurrentRun: (runId) => set({ currentRunId: runId }),
  setNodeRunStatus: (nodeId, status) =>
    set((state) => ({
      nodeRunStatuses: { ...state.nodeRunStatuses, [nodeId]: status },
    })),
  clearRunStatuses: () => set({ nodeRunStatuses: {} }),
  setRuns: (runs) => set({ runs }),
  prependRun: (run) => set((state) => ({ runs: [run, ...state.runs] })),
  updateRun: (run) =>
    set((state) => ({
      runs: state.runs.map((r) => (r.id === run.id ? run : r)),
    })),
  setIsHistoryOpen: (v) => set({ isHistoryOpen: v }),
  setRunHandler: (fn) => set({ runHandler: fn }),

  exportWorkflow: () => {
    const { workflowName, nodes, edges } = get()
    return JSON.stringify({ name: workflowName, nodes, edges, exportedAt: new Date().toISOString() }, null, 2)
  },

  importWorkflow: (json) => {
    const parsed = JSON.parse(json) as { nodes: Node[]; edges: Edge[]; name?: string }
    get().pushHistory()
    set((state) => ({
      nodes: parsed.nodes,
      edges: parsed.edges.map((e) => ({
        ...e,
        animated: true,
        style: { stroke: '#9333ea', strokeWidth: 2 },
      })),
      workflowName: parsed.name ?? state.workflowName,
    }))
  },
}))
