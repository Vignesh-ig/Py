import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function main() {
  const user = await prisma.user.findFirst()
  if (!user) {
    console.error('No user found! Sign in first so a user is created in the DB.')
    return
  }

  const { ensureSampleWorkflow } = await import('../src/lib/sampleWorkflow')
  const workflow = await ensureSampleWorkflow(user.id)
  if (workflow) {
    console.log(`Sample workflow ready: ${workflow.id}`)
  } else {
    console.log('Sample workflow already exists or user has other workflows.')
  }
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
