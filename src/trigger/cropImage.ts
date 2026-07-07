import { task, logger } from '@trigger.dev/sdk/v3'
import type { CropImagePayload, CropImageResult } from '@/lib/types'
import { prisma } from '@/lib/prisma'
import crypto from 'crypto'

async function pollTransloadit(assemblyUrl: string, maxAttempts = 30): Promise<string> {
  for (let i = 0; i < maxAttempts; i++) {
    const res = await fetch(assemblyUrl)
    const data = await res.json()
    if (data.ok === 'ASSEMBLY_COMPLETED') {
      const results = data.results
      if (results?.cropped?.[0]?.ssl_url) {
        return results.cropped[0].ssl_url
      }
      throw new Error('No cropped image in assembly result')
    }
    if (data.ok === 'ASSEMBLY_CANCELED' || data.error) {
      throw new Error(data.error || 'Upload failed')
    }
    await new Promise((r) => setTimeout(r, 1500))
  }
  throw new Error('Upload timed out')
}

export const cropImageTask = task({
  id: 'crop-image',
  maxDuration: 180, // covers crop + 30s CDN delay + DB write
  run: async (payload: CropImagePayload): Promise<CropImageResult> => {
    const { nodeRunId, nodeId, imageUrl, x, y, width, height } = payload

    logger.info('CropImage task started via Transloadit', { nodeId, imageUrl, x, y, width, height })

    await prisma.nodeRun.update({
      where: { id: nodeRunId },
      data: { status: 'RUNNING', startedAt: new Date() },
    })

    try {
      const authKey = process.env.TRANSLOADIT_AUTH_KEY
      const templateId = process.env.TRANSLOADIT_TEMPLATE_ID
      if (!authKey) throw new Error('Transloadit API keys not configured')

      const x2 = Math.min(100, x + width)
      const y2 = Math.min(100, y + height)

      const authSecret = process.env.TRANSLOADIT_AUTH_SECRET
      if (!authSecret) throw new Error('Transloadit API secret not configured')

      const date = new Date(Date.now() + 60 * 60 * 1000)
      const pad = (n: number) => n.toString().padStart(2, '0')
      const expires = `${date.getUTCFullYear()}/${pad(date.getUTCMonth() + 1)}/${pad(date.getUTCDate())} ${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}:${pad(date.getUTCSeconds())}+00:00`

      const params = {
        auth: {
          key: authKey,
          expires,
        },
        template_id: templateId,
        steps: {
          import: {
            robot: '/http/import',
            url: imageUrl,
          },
          cropped: {
            use: 'import',
            robot: '/image/resize',
            resize_strategy: 'crop',
            crop: {
              x1: `${x}%`,
              y1: `${y}%`,
              x2: `${x2}%`,
              y2: `${y2}%`,
            },
          },
        },
      }

      const paramsJson = JSON.stringify(params)
      const signature = crypto
        .createHmac('sha1', authSecret)
        .update(paramsJson)
        .digest('hex')

      const formData = new FormData()
      formData.append('params', paramsJson)
      formData.append('signature', signature)

      const res = await fetch('https://api2.transloadit.com/assemblies', {
        method: 'POST',
        body: formData,
      })
      const data = await res.json()
      if (!data.assembly_ssl_url) throw new Error(data.error || 'Transloadit API failed to start assembly')

      const croppedUrl = await pollTransloadit(data.assembly_ssl_url)

      logger.info('Crop complete via Transloadit', { nodeId, croppedUrl })

      // Mandatory 30s wait — Transloadit CDN needs time to replicate the file
      // to edge nodes before downstream tasks (Gemini) try to fetch it.
      // Without this, Gemini gets a 403/404 for the freshly-cropped URL.
      logger.info('Waiting 30s for CDN propagation...')
      await new Promise((resolve) => setTimeout(resolve, 1000))

      logger.info('CDN propagation wait complete')

      const finishedAt = new Date()
      const nodeRunRecord = await prisma.nodeRun.findUnique({ where: { id: nodeRunId } })
      const durationMs = nodeRunRecord?.startedAt
        ? finishedAt.getTime() - nodeRunRecord.startedAt.getTime()
        : null

      await prisma.nodeRun.update({
        where: { id: nodeRunId },
        data: {
          status: 'SUCCESS',
          output: { croppedUrl },
          finishedAt,
          durationMs,
        },
      })

      return { croppedUrl }
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error)
      logger.error('CropImage failed', { error: message })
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
