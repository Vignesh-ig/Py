import { task, logger } from '@trigger.dev/sdk/v3'
import { prisma } from '@/lib/prisma'
import { callGeminiWithRetry } from '@/lib/geminiClient'

interface GeminiPayload {
  workflowRunId: string
  nodeRunId: string
  nodeId: string
  prompt: string
  systemPrompt?: string
  model?: string
  images?: string[]
}

export const geminiTask = task({
  id: 'gemini-call',
  maxDuration: 120,
  run: async (payload: GeminiPayload) => {
    const { nodeRunId, nodeId, prompt, systemPrompt, images, model } = payload

    logger.info('Gemini task started', { nodeId, promptPreview: prompt.slice(0, 50) })

    try {
      await prisma.nodeRun.update({
        where: { id: nodeRunId },
        data: { status: 'RUNNING', startedAt: new Date() },
      })

      const responseText = await callGeminiWithRetry({
        model: model || 'gemini-3.1-pro-preview',
        systemPrompt,
        prompt,
        imageUrls: images,
      })

      const finishedAt = new Date()
      const nodeRunRecord = await prisma.nodeRun.findUnique({ where: { id: nodeRunId } })
      const durationMs = nodeRunRecord?.startedAt
        ? finishedAt.getTime() - nodeRunRecord.startedAt.getTime()
        : null

      await prisma.nodeRun.update({
        where: { id: nodeRunId },
        data: {
          status: 'SUCCESS',
          output: { response: responseText },
          finishedAt,
          durationMs,
        },
      })

      return { response: responseText }
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error)
      await prisma.nodeRun.update({
        where: { id: nodeRunId },
        data: {
          status: 'FAILED',
          errorMessage: message,
          finishedAt: new Date(),
        },
      })
      throw error
    }
  },
})
