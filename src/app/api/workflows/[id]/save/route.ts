import { NextResponse } from 'next/server'
import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { SaveWorkflowSchema } from '@/lib/schemas'
import {
  defaultNodeLabel,
  isProtectedNodeType,
  reactFlowToPrismaType,
} from '@/lib/nodeMapping'
import { requireAuthUserId, requireOwnedWorkflow } from '@/lib/workflowAccess'

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const clerkId = await requireAuthUserId()
    if (!clerkId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id } = await params
    const owned = await requireOwnedWorkflow(id, clerkId)
    if ('error' in owned) return owned.error

    const body = await req.json()
    const parsed = SaveWorkflowSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })
    }

    const { nodes, edges } = parsed.data

    await prisma.$transaction(async (tx) => {
      await tx.edge.deleteMany({ where: { workflowId: id } })
      await tx.node.deleteMany({ where: { workflowId: id } })

      if (nodes.length > 0) {
        await tx.node.createMany({
          data: nodes.map((n) => {
            const prismaType = reactFlowToPrismaType(n.type)
            const data = (n.data ?? {}) as Record<string, unknown>
            return {
              id: n.id,
              workflowId: id,
              type: prismaType,
              label: String(data.label ?? defaultNodeLabel(prismaType)),
              positionX: n.position.x,
              positionY: n.position.y,
              data: data as Prisma.InputJsonValue,
              isDeletable: n.deletable ?? !isProtectedNodeType(n.type),
            }
          }),
        })
      }

      if (edges.length > 0) {
        await tx.edge.createMany({
          data: edges.map((e) => ({
            id: e.id,
            rfId: e.id,
            workflowId: id,
            sourceNodeId: e.source,
            targetNodeId: e.target,
            sourceHandle: e.sourceHandle ?? null,
            targetHandle: e.targetHandle ?? null,
          })),
        })
      }

      await tx.workflow.update({
        where: { id },
        data: { updatedAt: new Date() },
      })
    }, {
      maxWait: 15000, // 15 seconds max wait to acquire a connection
      timeout: 30000, // 30 seconds max for the transaction to complete
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('[WORKFLOW_SAVE]', error)
    return NextResponse.json({ error: 'Internal Error' }, { status: 500 })
  }
}
