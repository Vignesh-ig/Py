import { Pool } from 'pg'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '@prisma/client'

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

function createPrismaClient() {
  if (typeof process === 'undefined' || !process.env.DATABASE_URL) {
    return new PrismaClient()
  }
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    // Neon has a 5-minute idle timeout on serverless connections.
    // Keep connections alive with a heartbeat and enforce a short idle lifetime.
    idleTimeoutMillis: 60_000,        // release idle connections after 60s
    connectionTimeoutMillis: 15_000,  // fail fast if we can't connect in 15s
    max: 5,                           // keep pool small for serverless
  })
  const adapter = new PrismaPg(pool)
  return new PrismaClient({
    adapter,
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  })
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient()

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma
