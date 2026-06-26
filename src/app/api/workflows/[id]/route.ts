import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { UpdateWorkflowSchema } from '@/lib/types'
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

    return NextResponse.json(owned.workflow)
  } catch (error) {
    console.error('[WORKFLOW_GET]', error)
    return NextResponse.json({ error: 'Internal Error' }, { status: 500 })
  }
}

export async function PATCH(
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
    const parsed = UpdateWorkflowSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })
    }

    const workflow = await prisma.workflow.update({
      where: { id },
      data: {
        ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
        ...(parsed.data.description !== undefined ? { description: parsed.data.description } : {}),
      },
    })

    return NextResponse.json(workflow)
  } catch (error) {
    console.error('[WORKFLOW_PATCH]', error)
    return NextResponse.json({ error: 'Internal Error' }, { status: 500 })
  }
}

export async function DELETE(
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

    await prisma.workflow.delete({ where: { id } })
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('[WORKFLOW_DELETE]', error)
    return NextResponse.json({ error: 'Internal Error' }, { status: 500 })
  }
}
