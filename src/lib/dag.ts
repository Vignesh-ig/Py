import type { FlowNode, FlowEdge, DAGNode, ResolvedInputs } from './types'

/**
 * Build a list of DAGNodes with their dependency lists from the current flow
 */
export function buildDAG(nodes: FlowNode[], edges: FlowEdge[]): DAGNode[] {
  return nodes.map((node) => {
    // Find all edges whose target is this node
    const incomingEdges = edges.filter((e) => e.target === node.id)
    const deps = [...new Set(incomingEdges.map((e) => e.source))]

    return {
      id: node.id,
      type: node.type,
      data: node.data,
      deps,
    }
  })
}

/**
 * Topological sort using Kahn's algorithm.
 * Returns ordered layers (each layer is a set of node IDs that can run concurrently).
 * Throws if a cycle is detected.
 */
export function topologicalLayers(dagNodes: DAGNode[]): string[][] {
  const inDegree = new Map<string, number>()
  const adjacency = new Map<string, string[]>()

  for (const node of dagNodes) {
    if (!inDegree.has(node.id)) inDegree.set(node.id, 0)
    if (!adjacency.has(node.id)) adjacency.set(node.id, [])
    for (const dep of node.deps) {
      inDegree.set(node.id, (inDegree.get(node.id) ?? 0) + 1)
      if (!adjacency.has(dep)) adjacency.set(dep, [])
      adjacency.get(dep)!.push(node.id)
    }
  }

  const layers: string[][] = []
  let currentLayer = Array.from(inDegree.entries())
    .filter(([, deg]) => deg === 0)
    .map(([id]) => id)

  while (currentLayer.length > 0) {
    layers.push(currentLayer)
    const nextLayer: string[] = []
    for (const nodeId of currentLayer) {
      for (const neighbor of adjacency.get(nodeId) ?? []) {
        const newDeg = (inDegree.get(neighbor) ?? 0) - 1
        inDegree.set(neighbor, newDeg)
        if (newDeg === 0) nextLayer.push(neighbor)
      }
    }
    currentLayer = nextLayer
  }

  // Cycle detection
  const processed = layers.flat().length
  if (processed !== dagNodes.length) {
    throw new Error('Cycle detected in workflow DAG')
  }

  return layers
}

/**
 * Detect if adding a new edge would create a cycle.
 * Used in onConnect to reject invalid connections before they're made.
 */
export function wouldCreateCycle(
  edges: FlowEdge[],
  newSourceId: string,
  newTargetId: string
): boolean {
  // DFS from newTargetId — if we can reach newSourceId, adding this edge would create a cycle
  const visited = new Set<string>()
  const adjacency = new Map<string, string[]>()

  for (const edge of edges) {
    if (!adjacency.has(edge.source)) adjacency.set(edge.source, [])
    adjacency.get(edge.source)!.push(edge.target)
  }

  function dfs(nodeId: string): boolean {
    if (nodeId === newSourceId) return true
    if (visited.has(nodeId)) return false
    visited.add(nodeId)
    for (const neighbor of adjacency.get(nodeId) ?? []) {
      if (dfs(neighbor)) return true
    }
    return false
  }

  return dfs(newTargetId)
}

/**
 * Resolve the inputs for a specific node given a map of nodeId → output value
 */
export function resolveNodeInputs(
  nodeId: string,
  edges: FlowEdge[],
  outputs: Map<string, Record<string, unknown>>
): ResolvedInputs {
  const resolved: ResolvedInputs = {}

  const incomingEdges = edges.filter((e) => e.target === nodeId)
  for (const edge of incomingEdges) {
    const sourceOutputs = outputs.get(edge.source)
    if (!sourceOutputs) continue

    const targetHandle = edge.targetHandle ?? 'default'
    const sourceHandle = edge.sourceHandle ?? 'output'

    // Support multiple values into the same handle (e.g. two image inputs into "image")
    const value = sourceOutputs[sourceHandle]
    if (Array.isArray(resolved[targetHandle])) {
      ;(resolved[targetHandle] as unknown[]).push(value)
    } else if (resolved[targetHandle] !== undefined) {
      resolved[targetHandle] = [resolved[targetHandle], value]
    } else {
      resolved[targetHandle] = value
    }
  }

  return resolved
}
