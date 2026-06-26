import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { TriggerRunSchema } from '@/lib/types'
import { requireAuthUserId, requireOwnedWorkflow } from '@/lib/workflowAccess'
import { executeWorkflow } from '@/lib/executeWorkflow'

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

    const { workflow } = owned
    const body = await req.json().catch(() => ({}))
    const parsed = TriggerRunSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })
    }

    const targetNodeIds = parsed.data.nodeIds
    const scope =
      !targetNodeIds || targetNodeIds.length === 0
        ? 'full'
        : targetNodeIds.length === 1
          ? 'single'
          : 'partial'

    // Create the workflow run record
    const workflowRun = await prisma.workflowRun.create({
      data: {
        workflowId: id,
        status: 'PENDING',
        startedAt: new Date(),
        inputs: { scope, targetNodeIds: targetNodeIds ?? [] },
      },
    })

    await prisma.workflow.update({
      where: { id },
      data: { status: 'RUNNING' },
    })

    // Build the node/edge payload from DB records
    const nodes = workflow.nodes.map((n) => ({
      id: n.id,
      type: n.type,
      label: n.label,
      data: n.data as Record<string, unknown>,
    }))

    const edges = workflow.edges.map((e) => ({
      id: e.id,
      sourceNodeId: e.sourceNodeId,
      targetNodeId: e.targetNodeId,
      sourceHandle: e.sourceHandle,
      targetHandle: e.targetHandle,
    }))

    // Fire-and-forget: run async without blocking the HTTP response
    executeWorkflow({
      workflowRunId: workflowRun.id,
      workflowId: id,
      nodes,
      edges,
      targetNodeIds,
    }).catch((err) => {
      console.error('[WORKFLOW_RUN] Unhandled executor error:', err)
    })

    // Respond immediately with the run ID so the client can start polling
    return NextResponse.json({
      success: true,
      workflowRunId: workflowRun.id,
      scope,
    })
  } catch (error) {
    console.error('[WORKFLOW_RUN]', error)
    return NextResponse.json({ error: 'Internal Error' }, { status: 500 })
  }
}
