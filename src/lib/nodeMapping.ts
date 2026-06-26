import type { NodeType } from './types'

export type ReactFlowNodeType =
  | 'RequestInputsNode'
  | 'CropImageNode'
  | 'GeminiNode'
  | 'ResponseNode'

const PRISMA_TO_RF: Record<NodeType, ReactFlowNodeType> = {
  REQUEST_INPUTS: 'RequestInputsNode',
  CROP_IMAGE: 'CropImageNode',
  GEMINI: 'GeminiNode',
  RESPONSE: 'ResponseNode',
}

const RF_TO_PRISMA: Record<ReactFlowNodeType, NodeType> = {
  RequestInputsNode: 'REQUEST_INPUTS',
  CropImageNode: 'CROP_IMAGE',
  GeminiNode: 'GEMINI',
  ResponseNode: 'RESPONSE',
}

export function prismaToReactFlowType(type: string): ReactFlowNodeType {
  if (type in RF_TO_PRISMA) return type as ReactFlowNodeType
  return PRISMA_TO_RF[type as NodeType] ?? 'GeminiNode'
}

export function reactFlowToPrismaType(type: string): NodeType {
  if (type in RF_TO_PRISMA) return RF_TO_PRISMA[type as ReactFlowNodeType]
  if (type in PRISMA_TO_RF) return type as NodeType
  return 'GEMINI'
}

export function isProtectedNodeType(type: string): boolean {
  const prisma = reactFlowToPrismaType(type)
  return prisma === 'REQUEST_INPUTS' || prisma === 'RESPONSE'
}

export function defaultNodeLabel(type: NodeType): string {
  switch (type) {
    case 'REQUEST_INPUTS':
      return 'Request-Inputs'
    case 'CROP_IMAGE':
      return 'Crop Image'
    case 'GEMINI':
      return 'Gemini 3.1 Pro'
    case 'RESPONSE':
      return 'Response'
  }
}

export function getEdgeSource(edge: {
  source?: string
  sourceNodeId?: string
}): string {
  return edge.sourceNodeId ?? edge.source ?? ''
}

export function getEdgeTarget(edge: {
  target?: string
  targetNodeId?: string
}): string {
  return edge.targetNodeId ?? edge.target ?? ''
}

export function normalizePrismaNode(node: {
  id: string
  type: string
  label?: string
  positionX: number
  positionY: number
  data: unknown
  isDeletable?: boolean
}) {
  return {
    id: node.id,
    type: node.type as NodeType,
    label: node.label,
    positionX: node.positionX,
    positionY: node.positionY,
    data: node.data,
    isDeletable: node.isDeletable ?? !isProtectedNodeType(node.type),
  }
}

export function toReactFlowNode(node: {
  id: string
  type: string
  label?: string
  positionX: number
  positionY: number
  data: unknown
  isDeletable?: boolean
}) {
  const prismaType = reactFlowToPrismaType(node.type)
  return {
    id: node.id,
    type: prismaToReactFlowType(prismaType),
    position: { x: node.positionX, y: node.positionY },
    deletable: node.isDeletable ?? !isProtectedNodeType(prismaType),
    data: {
      ...(typeof node.data === 'object' && node.data !== null ? node.data : {}),
      label: node.label ?? defaultNodeLabel(prismaType),
      isDeletable: node.isDeletable ?? !isProtectedNodeType(prismaType),
    },
  }
}

export function toReactFlowEdge(edge: {
  id: string
  rfId?: string
  sourceNodeId?: string
  targetNodeId?: string
  source?: string
  target?: string
  sourceHandle?: string | null
  targetHandle?: string | null
}) {
  return {
    id: edge.rfId ?? edge.id,
    source: getEdgeSource(edge),
    target: getEdgeTarget(edge),
    sourceHandle: edge.sourceHandle ?? undefined,
    targetHandle: edge.targetHandle ?? undefined,
    animated: true,
    style: { stroke: '#9333ea', strokeWidth: 2 },
  }
}
