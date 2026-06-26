import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { CreateWorkflowSchema, UpdateWorkflowSchema } from '@/lib/types'
import { requireAuthUserId, getDbUser } from '@/lib/workflowAccess'
import { defaultNodeLabel } from '@/lib/nodeMapping'

export async function GET() {
  try {
    const clerkId = await requireAuthUserId()
    if (!clerkId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const user = await getDbUser(clerkId)
    if (!user) {
      return NextResponse.json({ error: 'User not found in DB' }, { status: 404 })
    }

    const workflows = await prisma.workflow.findMany({
      where: { ownerId: user.id },
      orderBy: { updatedAt: 'desc' },
    })

    return NextResponse.json(workflows)
  } catch (error) {
    console.error('[WORKFLOWS_GET]', error)
    return NextResponse.json({ error: 'Internal Error' }, { status: 500 })
  }
}

export async function POST(req: Request) {
  try {
    const clerkId = await requireAuthUserId()
    if (!clerkId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const user = await getDbUser(clerkId)
    if (!user) {
      return NextResponse.json({ error: 'User not sync yet' }, { status: 400 })
    }

    const body = await req.json()
    const parsed = CreateWorkflowSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })
    }

    const workflow = await prisma.workflow.create({
      data: {
        name: parsed.data.name,
        description: parsed.data.description,
        ownerId: user.id,
        status: 'DRAFT',
      },
    })

    const requestNodeId = `request-inputs-${Date.now()}`
    const responseNodeId = `response-${Date.now()}`

    await prisma.node.createMany({
      data: [
        {
          workflowId: workflow.id,
          id: requestNodeId,
          type: 'REQUEST_INPUTS',
          label: defaultNodeLabel('REQUEST_INPUTS'),
          positionX: 100,
          positionY: 200,
          isDeletable: false,
          data: { fields: [] },
        },
        {
          workflowId: workflow.id,
          id: responseNodeId,
          type: 'RESPONSE',
          label: defaultNodeLabel('RESPONSE'),
          positionX: 800,
          positionY: 200,
          isDeletable: false,
          data: {},
        },
      ],
    })

    return NextResponse.json(workflow)
  } catch (error) {
    console.error('[WORKFLOWS_POST] ERROR:', error)
    return NextResponse.json({ error: 'Internal Error', details: String(error) }, { status: 500 })
  }
}
