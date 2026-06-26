'use client'

import ReactFlow, { Background, Controls, MiniMap, Panel } from 'reactflow'
import 'reactflow/dist/style.css'
import { useFlowStore } from '@/store/useFlowStore'
import { RequestInputsNode } from './nodes/RequestInputsNode'
import { CropImageNode } from './nodes/CropImageNode'
import { GeminiNode } from './nodes/GeminiNode'
import { ResponseNode } from './nodes/ResponseNode'
import { BottomToolbar } from './BottomToolbar'
import { useRef, useCallback, useMemo } from 'react'
import { isProtectedNodeType } from '@/lib/nodeMapping'

const nodeTypes = {
  RequestInputsNode,
  CropImageNode,
  GeminiNode,
  ResponseNode,
}

const PURPLE_EDGE = { stroke: '#9333ea', strokeWidth: 2 }

export function FlowCanvas({ workflowId }: { workflowId: string }) {
  const nodes = useFlowStore((s) => s.nodes)
  const edges = useFlowStore((s) => s.edges)
  const onNodesChange = useFlowStore((s) => s.onNodesChange)
  const onEdgesChange = useFlowStore((s) => s.onEdgesChange)
  const onConnect = useFlowStore((s) => s.onConnect)

  const reactFlowWrapper = useRef<HTMLDivElement>(null)

  const onKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key !== 'Delete' && e.key !== 'Backspace') return
      const selectedProtected = nodes.some(
        (n) => n.selected && n.type && isProtectedNodeType(n.type)
      )
      if (selectedProtected) e.preventDefault()
    },
    [nodes]
  )

  return (
    <div className="w-full h-full relative flex-1" ref={reactFlowWrapper} onKeyDown={onKeyDown}>
      <ReactFlow
        nodes={nodes}
        edges={edges.map((e) => ({
          ...e,
          animated: true,
          style: { ...PURPLE_EDGE, ...e.style },
        }))}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        nodeTypes={nodeTypes}
        fitView
        deleteKeyCode={['Delete', 'Backspace']}
        proOptions={{ hideAttribution: true }}
        defaultEdgeOptions={{
          animated: true,
          style: PURPLE_EDGE,
        }}
        isValidConnection={(connection) => {
          const targetNode = nodes.find((n) => n.id === connection.target)
          if (targetNode?.type && isProtectedNodeType(targetNode.type)) {
            if (connection.targetHandle !== 'result' && targetNode.type === 'ResponseNode') {
              return connection.targetHandle === 'result'
            }
          }
          return true
        }}
      >
        <Background color="#e5e7eb" gap={20} size={1.5} />
        <Controls className="bg-white border-gray-200 fill-gray-600" />
        <MiniMap
          className="bg-white border-gray-200"
          nodeColor={() => '#e5e7eb'}
          maskColor="rgba(249, 250, 251, 0.7)"
          style={{ bottom: 16, right: 16 }}
        />
        <Panel position="bottom-center">
          <BottomToolbar />
        </Panel>
      </ReactFlow>
    </div>
  )
}
