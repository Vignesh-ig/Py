const { prisma } = require('./src/lib/prisma');
async function run() {
  const runs = await prisma.nodeRun.findMany({
    where: { status: 'FAILED' },
    orderBy: { finishedAt: 'desc' },
    take: 1
  });
  console.log(JSON.stringify(runs, null, 2));
}
run();
