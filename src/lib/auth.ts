import { auth, currentUser } from '@clerk/nextjs/server'
import { prisma } from './prisma'
import { redirect } from 'next/navigation'
import { ensureSampleWorkflow } from './sampleWorkflow'

export async function requireUser() {
  const { userId } = await auth()

  if (!userId) {
    redirect('/sign-in')
  }

  const clerkUser = await currentUser()
  if (!clerkUser) {
    redirect('/sign-in')
  }

  const primaryEmail = clerkUser.emailAddresses.find(
    (e) => e.id === clerkUser.primaryEmailAddressId
  )?.emailAddress

  const user = await prisma.user.upsert({
    where: { clerkId: userId },
    update: {
      email: primaryEmail || '',
      name: clerkUser.firstName
        ? `${clerkUser.firstName} ${clerkUser.lastName || ''}`.trim()
        : null,
      avatarUrl: clerkUser.imageUrl,
    },
    create: {
      clerkId: userId,
      email: primaryEmail || '',
      name: clerkUser.firstName
        ? `${clerkUser.firstName} ${clerkUser.lastName || ''}`.trim()
        : null,
      avatarUrl: clerkUser.imageUrl,
    },
  })

  await ensureSampleWorkflow(user.id)

  return user
}
