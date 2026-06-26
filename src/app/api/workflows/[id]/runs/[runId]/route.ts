import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAuthUserId, requireOwnedWorkflow } from '@/lib/workflowAccess'

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string; runId: string }> }
) {
  try {
    const clerkId = await requireAuthUserId()
    if (!clerkId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id, runId } = await params
    const owned = await requireOwnedWorkflow(id, clerkId)
    if ('error' in owned) return owned.error

    const run = await prisma.workflowRun.findUnique({
      where: { id: runId, workflowId: id },
      include: {
        nodeRuns: {
          include: { node: { select: { label: true, type: true } } },
        },
      },
    })

    if (!run) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 })
    }

    const durationMs =
      run.startedAt && run.finishedAt
        ? run.finishedAt.getTime() - run.startedAt.getTime()
        : null

    return NextResponse.json({
      ...run,
      durationMs,
      nodeRuns: run.nodeRuns.map((nr) => ({
        ...nr,
        nodeLabel: nr.node.label,
        nodeType: nr.node.type,
      })),
    })
  } catch (error) {
    console.error('[WORKFLOW_RUN_GET]', error)
    return NextResponse.json({ error: 'Internal Error' }, { status: 500 })
  }
}
