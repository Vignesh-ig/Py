import { prisma } from '@/lib/prisma'
import { requireUser } from '@/lib/auth'
import { notFound } from 'next/navigation'
import { CanvasClientWrapper } from '@/components/canvas/CanvasClientWrapper'
import { toReactFlowEdge, toReactFlowNode } from '@/lib/nodeMapping'

export default async function CanvasPage({ params }: { params: Promise<{ workflowId: string }> }) {
  const user = await requireUser()
  const { workflowId } = await params

  const workflow = await prisma.workflow.findUnique({
    where: { id: workflowId },
    include: {
      nodes: true,
      edges: true,
    },
  })

  if (!workflow || workflow.ownerId !== user.id) {
    notFound()
  }

  const initialNodes = workflow.nodes.map((n) => toReactFlowNode(n))
  const initialEdges = workflow.edges.map((e) => toReactFlowEdge(e))

  return (
    <div className="flex h-screen bg-background overflow-hidden flex-col">
      <CanvasClientWrapper
        workflowId={workflowId}
        workflowName={workflow.name}
        initialNodes={initialNodes}
        initialEdges={initialEdges}
      />
    </div>
  )
}
