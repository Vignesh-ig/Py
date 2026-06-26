import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAuthUserId, requireOwnedWorkflow } from '@/lib/workflowAccess'
import { cancelWorkflowRun } from '@/lib/executeWorkflow'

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

    const body = await req.json().catch(() => ({}))
    const { workflowRunId } = body as { workflowRunId?: string }

    if (!workflowRunId) {
      return NextResponse.json({ error: 'workflowRunId required' }, { status: 400 })
    }

    // Signal the executor to stop
    cancelWorkflowRun(workflowRunId)

    // Mark pending/running node runs as FAILED
    await prisma.nodeRun.updateMany({
      where: {
        workflowRunId,
        status: { in: ['PENDING', 'RUNNING'] },
      },
      data: { status: 'FAILED', errorMessage: 'Cancelled by user', finishedAt: new Date() },
    })

    // Mark the workflow run as FAILED
    await prisma.workflowRun.update({
      where: { id: workflowRunId },
      data: { status: 'FAILED', finishedAt: new Date() },
    })

    // Reset workflow status to DRAFT
    await prisma.workflow.update({
      where: { id },
      data: { status: 'DRAFT' },
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('[WORKFLOW_STOP]', error)
    return NextResponse.json({ error: 'Internal Error' }, { status: 500 })
  }
}
