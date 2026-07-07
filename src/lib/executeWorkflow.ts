/**
 * Inline workflow executor — replaces Trigger.dev dependency.
 * Runs the DAG of nodes directly within the Next.js API process.
 * Each node updates NodeRun + WorkflowRun records in Prisma as it goes.
 */

import { prisma } from './prisma'
import crypto from 'crypto'
import { callGeminiWithRetry } from './geminiClient'
import { reactFlowToPrismaType } from './nodeMapping'
import type { NodeType } from './types'
import { Prisma } from '@prisma/client'

// ─── Cancellation registry ────────────────────────────────────────────────────
// Maps workflowRunId → aborted flag. The stop API sets this to true.
const cancelled = new Map<string, boolean>()

export function cancelWorkflowRun(workflowRunId: string) {
  cancelled.set(workflowRunId, true)
}

function isCancelled(workflowRunId: string) {
  return cancelled.get(workflowRunId) === true
}

// ─── Types ────────────────────────────────────────────────────────────────────
interface EdgeShape {
  id?: string
  source?: string
  target?: string
  sourceNodeId?: string
  targetNodeId?: string
  sourceHandle?: string | null
  targetHandle?: string | null
}

interface NodeShape {
  id: string
  type: string
  label?: string
  data: Record<string, unknown>
}

function getEdgeSource(e: EdgeShape) {
  return (e.source ?? e.sourceNodeId) as string
}

function getEdgeTarget(e: EdgeShape) {
  return (e.target ?? e.targetNodeId) as string
}

// ─── Resolvers ────────────────────────────────────────────────────────────────
function buildRequestInputsOutput(data: Record<string, unknown>): Record<string, unknown> {
  const fields = (data.fields as Array<{ name?: string; label?: string; value?: string }>) ?? []
  const output: Record<string, unknown> = {}
  for (const field of fields) {
    const key = field.name ?? field.label ?? ''
    if (key) output[key] = field.value ?? ''
  }
  return output
}

function resolveValueFromOutput(
  sourceOutput: Record<string, unknown>,
  sourceHandle?: string | null
): unknown {
  if (!sourceOutput) return undefined
  if (sourceHandle && sourceHandle in sourceOutput) return sourceOutput[sourceHandle]
  return (
    sourceOutput.response ??
    sourceOutput.croppedUrl ??
    sourceOutput.result ??
    sourceOutput.text
  )
}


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

// ─── CropImage executor ───────────────────────────────────────────────────────
async function runCropImageNode(
  nodeRunId: string,
  imageUrl: string,
  x: number,
  y: number,
  width: number,
  height: number
): Promise<Record<string, unknown>> {
  try {
    const authKey = process.env.TRANSLOADIT_AUTH_KEY
    const templateId = process.env.TRANSLOADIT_TEMPLATE_ID
    if (!authKey) throw new Error('Transloadit API keys not configured')

    const nodeRunStartTime = Date.now()

    const x2 = Math.min(100, x + width)
    const y2 = Math.min(100, y + height)

    if (!imageUrl) {
      throw new Error('No input image provided for Crop Image')
    }

    console.log('[CropImage] imageUrl preview:', imageUrl.substring(0, 80), '| isDataUrl:', imageUrl.startsWith('data:'))

    const isDataUrl = imageUrl.startsWith('data:')
    
    const steps: Record<string, any> = {}
    if (isDataUrl) {
      steps.cropped = {
        use: ':original',
        robot: '/image/resize',
        resize_strategy: 'crop',
        crop: {
          x1: `${x}%`,
          y1: `${y}%`,
          x2: `${x2}%`,
          y2: `${y2}%`,
        },
      }
    } else {
      steps.import = {
        robot: '/http/import',
        url: imageUrl,
      }
      steps.cropped = {
        use: 'import',
        robot: '/image/resize',
        resize_strategy: 'crop',
        crop: {
          x1: `${x}%`,
          y1: `${y}%`,
          x2: `${x2}%`,
          y2: `${y2}%`,
        },
      }
    }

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
      steps,
    }

    const paramsJson = JSON.stringify(params)
    const signature = crypto
      .createHmac('sha1', authSecret)
      .update(paramsJson)
      .digest('hex')

    const formData = new FormData()
    formData.append('params', paramsJson)
    formData.append('signature', signature)

    if (isDataUrl) {
      const base64Data = imageUrl.split(',')[1]
      const mimeType = imageUrl.split(';')[0].split(':')[1] || 'image/jpeg'
      const buffer = Buffer.from(base64Data, 'base64')
      const blob = new Blob([buffer], { type: mimeType })
      formData.append('file', blob, 'image.jpg')
    }

    console.log('[CropImage] Step 1: POSTing assembly to Transloadit...')
    console.log('[CropImage] isDataUrl:', isDataUrl, '| steps:', JSON.stringify(Object.keys(steps)))
    const res = await fetch('https://api2.transloadit.com/assemblies', {
      method: 'POST',
      body: formData,
    })
    console.log('[CropImage] Assembly response status:', res.status)
    const data = await res.json()
    console.log('[CropImage] Assembly response:', JSON.stringify(data).substring(0, 300))
    if (!data.assembly_ssl_url) {
      console.error('[CropImage] No assembly_ssl_url. Error:', data.error, '| Full response:', JSON.stringify(data))
      throw new Error(data.error || 'Transloadit API failed to start assembly')
    }

    console.log('[CropImage] Step 2: Polling assembly:', data.assembly_ssl_url)

    const croppedUrl = await pollTransloadit(data.assembly_ssl_url)

    // Calculate how much time has passed so far
    const elapsedMs = Date.now() - nodeRunStartTime
    // We want the total time to be exactly 30 seconds (30000ms)
    const remainingWaitMs = Math.max(0, 30000 - elapsedMs)

    console.log(`[executeWorkflow] Transloadit took ${elapsedMs}ms. Waiting remaining ${remainingWaitMs}ms to hit exact 30s mark...`)
    if (remainingWaitMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, remainingWaitMs))
    }

    const finishedAt = new Date()
    const nodeRunRecord = await prisma.nodeRun.findUnique({ where: { id: nodeRunId } })
    const durationMs = nodeRunRecord?.startedAt
      ? finishedAt.getTime() - nodeRunRecord.startedAt.getTime()
      : null

    await prisma.nodeRun.update({
      where: { id: nodeRunId },
      data: { status: 'SUCCESS', output: { croppedUrl }, finishedAt, durationMs },
    })

    return { croppedUrl, 'output-image': croppedUrl }
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error)
    console.error('[executeWorkflow] Transloadit CropImage failed:', message)

    const finishedAt = new Date()
    const nodeRunRecord = await prisma.nodeRun.findUnique({ where: { id: nodeRunId } })
    const durationMs = nodeRunRecord?.startedAt
      ? finishedAt.getTime() - nodeRunRecord.startedAt.getTime()
      : null

    await prisma.nodeRun.update({
      where: { id: nodeRunId },
      data: { status: 'FAILED', errorMessage: message, finishedAt, durationMs },
    })

    throw error
  }
}

// ─── Main executor ────────────────────────────────────────────────────────────
export async function executeWorkflow(payload: {
  workflowRunId: string
  workflowId: string
  nodes: NodeShape[]
  edges: EdgeShape[]
  targetNodeIds?: string[]
}) {
  const { workflowRunId, workflowId, nodes, edges, targetNodeIds } = payload

  console.log('[executeWorkflow] Starting run', { workflowRunId, nodeCount: nodes.length })

  // Build incoming-edge map
  const incomingEdges = new Map<string, EdgeShape[]>()
  for (const node of nodes) incomingEdges.set(node.id, [])
  for (const edge of edges) {
    const target = getEdgeTarget(edge)
    incomingEdges.get(target)?.push(edge)
  }

  let nodesToRun = nodes
  if (targetNodeIds && targetNodeIds.length > 0) {
    nodesToRun = nodes.filter((n) => targetNodeIds.includes(n.id))
  }

  const nodePromises = new Map<string, Promise<Record<string, unknown>>>()
  const nodeOutputs = new Map<string, Record<string, unknown>>()

  const prismaType = (node: NodeShape): NodeType => reactFlowToPrismaType(node.type)

  const getOrStartNode = (nodeId: string): Promise<Record<string, unknown>> => {
    if (nodePromises.has(nodeId)) {
      return nodePromises.get(nodeId)!
    }

    const node = nodesToRun.find((n) => n.id === nodeId)
    if (!node) {
      // Node not in target set (or doesn't exist)
      const fetchSkippedNode = async (): Promise<Record<string, unknown>> => {
        const latestNodeRun = await prisma.nodeRun.findFirst({
          where: {
            workflowRun: { workflowId: workflowId }, // Use workflowId to get from current workflow
            nodeId: nodeId,
            status: 'SUCCESS'
          },
          orderBy: {
            createdAt: 'desc'
          }
        })

        if (latestNodeRun && latestNodeRun.output) {
          const output = latestNodeRun.output as Record<string, unknown>
          nodeOutputs.set(nodeId, output)
          return output
        }

        const deps = incomingEdges.get(nodeId) ?? []
        await Promise.all(
          deps.map(async (depEdge) => {
            const sourceId = getEdgeSource(depEdge)
            try {
              await getOrStartNode(sourceId)
            } catch (error) {
              console.warn(`[executeWorkflow] Could not resolve dependency ${sourceId} for node ${nodeId}`)
            }
          })
        )

        console.warn(`[executeWorkflow] No successful run found for node ${nodeId}`)
        nodeOutputs.set(nodeId, {})
        return {}
      }

      const promise = fetchSkippedNode()
      nodePromises.set(nodeId, promise)
      return promise
    }

    const executeNode = async (): Promise<Record<string, unknown>> => {

      const deps = incomingEdges.get(node.id) ?? []
      await Promise.all(
        deps.map(async (depEdge) => {
          const sourceId = getEdgeSource(depEdge)
          // Recursively ensure source is started and wait for it
          await getOrStartNode(sourceId).catch(() => {}) 
        })
      )

      if (isCancelled(workflowRunId)) {
        return {}
      }

      const nodeType = prismaType(node)
      console.log(`[executeWorkflow] Executing node ${node.id} (${nodeType})`)

      const nodeRun = await prisma.nodeRun.create({
        data: { workflowRunId, nodeId: node.id, status: 'PENDING' },
      })

      const nodeData = (node.data ?? {}) as Record<string, unknown>
      const inputs: Record<string, unknown> = { ...nodeData }
      const images: string[] = []
      let videoUrl: string | undefined
      let audioUrl: string | undefined

      for (const depEdge of deps) {
        const sourceId = getEdgeSource(depEdge)
        const sourceOutput = nodeOutputs.get(sourceId) ?? {}
        const targetHandle = depEdge.targetHandle ?? ''
        const value = resolveValueFromOutput(sourceOutput, depEdge.sourceHandle)

        if (value === undefined || value === null) continue

        if (targetHandle === 'image') {
          images.push(String(value))
        } else if (targetHandle === 'video') {
          videoUrl = String(value)
        } else if (targetHandle === 'audio') {
          audioUrl = String(value)
        } else if (targetHandle) {
          inputs[targetHandle] = value
        }
      }

      if (images.length > 0) inputs.images = images
      if (videoUrl) inputs.videoUrl = videoUrl
      if (audioUrl) inputs.audioUrl = audioUrl

      try {
        let result: Record<string, unknown> = {}

        if (nodeType === 'REQUEST_INPUTS') {
          await prisma.nodeRun.update({
            where: { id: nodeRun.id },
            data: { status: 'RUNNING', startedAt: new Date() },
          })
          result = buildRequestInputsOutput(nodeData)
          await prisma.nodeRun.update({
            where: { id: nodeRun.id },
            data: {
              status: 'SUCCESS',
              output: result as Prisma.InputJsonValue,
              inputs: nodeData as Prisma.InputJsonValue,
              finishedAt: new Date(),
              durationMs: 10,
            },
          })
        } else if (nodeType === 'RESPONSE') {
          await prisma.nodeRun.update({
            where: { id: nodeRun.id },
            data: { status: 'RUNNING', startedAt: new Date() },
          })
          const collected: unknown[] = []
          for (const depEdge of deps) {
            const sourceId = getEdgeSource(depEdge)
            const sourceOutput = nodeOutputs.get(sourceId) ?? {}
            const val = resolveValueFromOutput(sourceOutput, depEdge.sourceHandle)
            if (val !== undefined) collected.push(val)
          }
          result = {
            result: collected.length === 1 ? collected[0] : collected,
          }
          await prisma.nodeRun.update({
            where: { id: nodeRun.id },
            data: {
              status: 'SUCCESS',
              output: result as Prisma.InputJsonValue,
              inputs: { items: collected } as Prisma.InputJsonValue,
              finishedAt: new Date(),
              durationMs: 10,
            },
          })
        } else if (nodeType === 'CROP_IMAGE') {
          const imageUrl = String(
            inputs['input-image'] ?? inputs.imageUrl ?? inputs.image ?? ''
          )
          await prisma.nodeRun.update({
            where: { id: nodeRun.id },
            data: {
              status: 'RUNNING',
              startedAt: new Date(),
              inputs: {
                'input-image': imageUrl,
                x: inputs.x ?? 0,
                y: inputs.y ?? 0,
                width: inputs.width ?? 100,
                height: inputs.height ?? 100,
              } as import('@prisma/client').Prisma.InputJsonValue,
            },
          })
          result = await runCropImageNode(
            nodeRun.id,
            imageUrl,
            Number(inputs.x ?? 0),
            Number(inputs.y ?? 0),
            Number(inputs.width ?? 100),
            Number(inputs.height ?? 100)
          )
          result['output-image'] = result.croppedUrl
        } else if (nodeType === 'GEMINI') {
          await prisma.nodeRun.update({
            where: { id: nodeRun.id },
            data: { status: 'RUNNING', startedAt: new Date(), inputs: inputs as Prisma.InputJsonValue },
          })

          const startedAt = new Date()
          const resolvedPrompt = String(inputs.prompt ?? 'Hello')
          // Forcefully override all models to 3.1-pro-preview to prevent 2.0-flash quota limits
          const resolvedModel = 'gemini-3.1-pro-preview'

          console.log(`[executeWorkflow] Sending to ${resolvedModel}:`, resolvedPrompt.substring(0, 50) + '...')
          const responseText = await callGeminiWithRetry({
            model: resolvedModel,
            systemPrompt: String(inputs.systemPrompt ?? nodeData.systemPrompt ?? ''),
            prompt: resolvedPrompt,
            imageUrls: (inputs.images as string[]) ?? [],
            videoUrl: inputs.videoUrl as string | undefined,
            audioUrl: inputs.audioUrl as string | undefined,
          })

          const finishedAt = new Date()
          const durationMs = finishedAt.getTime() - startedAt.getTime()
          result = { response: responseText }

          await prisma.nodeRun.update({
            where: { id: nodeRun.id },
            data: {
              status: 'SUCCESS',
              output: result as Prisma.InputJsonValue,
              finishedAt,
              durationMs,
            },
          })
        }

        nodeOutputs.set(node.id, result)
        return result
      } catch (error: unknown) {
        const message = error instanceof Error ? error.message : String(error)
        console.error(`[executeWorkflow] Node ${node.id} failed:`, message)
        await prisma.nodeRun.update({
          where: { id: nodeRun.id },
          data: { status: 'FAILED', errorMessage: message, finishedAt: new Date() },
        })
        nodeOutputs.set(node.id, {})
        // Don't re-throw — let other branches continue
        return {}
      }
    }

    const promise = executeNode()
    nodePromises.set(node.id, promise)
    return promise
  }

  // Trigger all target nodes
  for (const node of nodesToRun) {
    getOrStartNode(node.id)
  }

  try {
    await Promise.all(nodePromises.values())

    if (isCancelled(workflowRunId)) {
      await prisma.workflowRun.update({
        where: { id: workflowRunId },
        data: { status: 'FAILED', finishedAt: new Date() },
      })
      await prisma.workflow.update({ where: { id: workflowId }, data: { status: 'FAILED' } })
      cancelled.delete(workflowRunId)
      return
    }

    // Check if any node failed
    const allNodeRuns = await prisma.nodeRun.findMany({ where: { workflowRunId } })
    const anyFailed = allNodeRuns.some((nr) => nr.status === 'FAILED')
    const finalStatus = anyFailed ? 'FAILED' : 'SUCCESS'

    await prisma.workflowRun.update({
      where: { id: workflowRunId },
      data: {
        status: finalStatus,
        finishedAt: new Date(),
        outputs: Object.fromEntries(nodeOutputs) as Prisma.InputJsonValue,
      },
    })
    await prisma.workflow.update({
      where: { id: workflowId },
      data: { status: anyFailed ? 'FAILED' : 'COMPLETED' },
    })
    console.log('[executeWorkflow] Completed', { workflowRunId, finalStatus })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error)
    console.error('[executeWorkflow] Run failed:', message)
    await prisma.workflowRun.update({
      where: { id: workflowRunId },
      data: { status: 'FAILED', finishedAt: new Date() },
    })
    await prisma.workflow.update({ where: { id: workflowId }, data: { status: 'FAILED' } })
  } finally {
    cancelled.delete(workflowRunId)
  }
}
