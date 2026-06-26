const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
prisma.nodeRun.findMany({ where: { status: 'FAILED' }, orderBy: { finishedAt: 'desc' }, take: 1 }).then(runs => {
  console.log(JSON.stringify(runs, null, 2));
  prisma.$disconnect();
});
