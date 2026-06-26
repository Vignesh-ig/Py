import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAuthUserId, requireOwnedWorkflow } from '@/lib/workflowAccess'

export async function GET(
  _req: Request,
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

    const runs = await prisma.workflowRun.findMany({
      where: { workflowId: id },
      orderBy: { startedAt: 'desc' },
      include: {
        nodeRuns: {
          include: { node: { select: { label: true, type: true } } },
        },
      },
    })

    return NextResponse.json(
      runs.map((run) => ({
        ...run,
        nodeRuns: run.nodeRuns.map((nr) => ({
          ...nr,
          nodeLabel: nr.node.label,
          nodeType: nr.node.type,
        })),
      }))
    )
  } catch (error) {
    console.error('[WORKFLOW_RUNS_GET]', error)
    return NextResponse.json({ error: 'Internal Error' }, { status: 500 })
  }
}
