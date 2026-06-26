import { auth } from '@clerk/nextjs/server'
import { prisma } from './prisma'
import { NextResponse } from 'next/server'

export async function requireAuthUserId() {
  const { userId } = await auth()
  if (!userId) return null
  return userId
}

export async function getDbUser(clerkId: string) {
  return prisma.user.findUnique({ where: { clerkId } })
}

export async function requireOwnedWorkflow(workflowId: string, clerkId: string) {
  const user = await getDbUser(clerkId)
  if (!user) return { error: NextResponse.json({ error: 'User not found' }, { status: 404 }) }

  const workflow = await prisma.workflow.findUnique({
    where: { id: workflowId },
    include: { nodes: true, edges: true },
  })

  if (!workflow) {
    return { error: NextResponse.json({ error: 'Not found' }, { status: 404 }) }
  }

  if (workflow.ownerId !== user.id) {
    return { error: NextResponse.json({ error: 'Forbidden' }, { status: 403 }) }
  }

  return { user, workflow }
}
