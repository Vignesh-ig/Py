import { task, logger } from '@trigger.dev/sdk/v3'
import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { cropImageTask } from './cropImage'
import { geminiTask } from './geminiCall'
import {
  getEdgeSource,
  getEdgeTarget,
  reactFlowToPrismaType,
} from '@/lib/nodeMapping'
import type { NodeType } from '@/lib/types'

interface WorkflowRunPayload {
  workflowRunId: string
  workflowId: string
  nodes: Array<{
    id: string
    type: string
    label?: string
    data: Record<string, unknown>
  }>
  edges: Array<{
    id?: string
    source?: string
    target?: string
    sourceNodeId?: string
    targetNodeId?: string
    sourceHandle?: string | null
    targetHandle?: string | null
  }>
  targetNodeIds?: string[]
}

function prismaType(node: { type: string }): NodeType {
  return reactFlowToPrismaType(node.type)
}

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
  if (sourceHandle && sourceHandle in sourceOutput) {
    return sourceOutput[sourceHandle]
  }
  return (
    sourceOutput.response ??
    sourceOutput.croppedUrl ??
    sourceOutput.result ??
    sourceOutput.text
  )
}

export const workflowRunnerTask = task({
  id: 'workflow-runner',
  maxDuration: 600,
  run: async (payload: WorkflowRunPayload) => {
    const { workflowRunId, nodes, edges, targetNodeIds } = payload

    logger.info('Starting workflow run', { workflowRunId, nodeCount: nodes.length })

    const incomingEdges = new Map<string, typeof edges>()
    for (const node of nodes) {
      incomingEdges.set(node.id, [])
    }
    for (const edge of edges) {
      const target = getEdgeTarget(edge)
      incomingEdges.get(target)?.push(edge)
    }

    let nodesToRun = nodes
    if (targetNodeIds && targetNodeIds.length > 0) {
      nodesToRun = nodes.filter((n) => targetNodeIds.includes(n.id))
    }

    const nodeOutputs: Record<string, Record<string, unknown>> = {}
    const completedNodes: Record<string, boolean> = {}
    let madeProgress = true

    try {
      while (madeProgress && Object.keys(completedNodes).length < nodesToRun.length) {
        madeProgress = false
        for (const node of nodesToRun) {
          if (completedNodes[node.id]) continue

          const deps = incomingEdges.get(node.id) ?? []
          const canRun = deps.every((depEdge) => {
            const sourceId = getEdgeSource(depEdge)
            return completedNodes[sourceId] || !nodesToRun.some((n) => n.id === sourceId)
          })

          if (canRun) {
            const nodeType = prismaType(node)
            logger.info(`Executing node ${node.id} (${nodeType})`)

            const nodeData = (node.data ?? {}) as Record<string, unknown>
            const inputs: Record<string, unknown> = { ...nodeData }
            const images: string[] = []

            for (const depEdge of deps) {
              const sourceId = getEdgeSource(depEdge)
              const sourceOutput = nodeOutputs[sourceId] ?? {}
              const targetHandle = depEdge.targetHandle ?? ''
              const value = resolveValueFromOutput(sourceOutput, depEdge.sourceHandle)

              if (value === undefined || value === null) continue

              if (targetHandle === 'image') {
                images.push(String(value))
              } else if (targetHandle) {
                inputs[targetHandle] = value
              }
            }

            if (images.length === 0 && nodeData.imageUrl) {
              images.push(String(nodeData.imageUrl))
            }

            if (images.length > 0) inputs.images = images

            const nodeRun = await prisma.nodeRun.create({
              data: {
                workflowRunId,
                nodeId: node.id,
                status: 'PENDING',
                inputs: inputs as Prisma.InputJsonValue,
              },
            })

            try {
              let result: Record<string, unknown> = {}

              if (nodeType === 'CROP_IMAGE') {
                const imageUrl = String(
                  inputs['input-image'] ?? inputs.imageUrl ?? inputs.image ?? ''
                )
                const res = await cropImageTask.triggerAndWait({
                  workflowRunId,
                  nodeRunId: nodeRun.id,
                  nodeId: node.id,
                  imageUrl,
                  x: Number(inputs.x ?? 0),
                  y: Number(inputs.y ?? 0),
                  width: Number(inputs.width ?? 100),
                  height: Number(inputs.height ?? 100),
                })
                if (!res.ok) throw new Error(String(res.error))
                result = { ...(res.output as unknown as Record<string, unknown>) }
                result['output-image'] = result.croppedUrl
              } else if (nodeType === 'GEMINI') {
                const res = await geminiTask.triggerAndWait({
                  workflowRunId,
                  nodeRunId: nodeRun.id,
                  nodeId: node.id,
                  prompt: String(inputs.prompt ?? 'Hello'),
                  systemPrompt: String(inputs.systemPrompt ?? nodeData.systemPrompt ?? ''),
                  model: String(nodeData.model ?? process.env.GEMINI_MODEL ?? 'gemini-3.1-pro-preview'),
                  images: (inputs.images as string[]) ?? images,
                })
                if (!res.ok) throw new Error(String(res.error))
                result = { ...(res.output as unknown as Record<string, unknown>) }
              } else if (nodeType === 'REQUEST_INPUTS') {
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
                    durationMs: 100,
                  },
                })
              } else if (nodeType === 'RESPONSE') {
                await prisma.nodeRun.update({
                  where: { id: nodeRun.id },
                  data: { status: 'RUNNING', startedAt: new Date() },
                })
                const collected: Record<string, unknown> = {}
                for (const depEdge of deps) {
                  const sourceId = getEdgeSource(depEdge)
                  const sourceOutput = nodeOutputs[sourceId] ?? {}
                  const handle = depEdge.targetHandle ?? 'result'
                  const val = resolveValueFromOutput(sourceOutput, depEdge.sourceHandle)
                  if (val !== undefined) {
                    if (collected[handle] !== undefined) {
                      if (Array.isArray(collected[handle])) {
                        (collected[handle] as unknown[]).push(val)
                      } else {
                        collected[handle] = [collected[handle], val]
                      }
                    } else {
                      collected[handle] = val
                    }
                  }
                }
                result = {
                  result: collected.result ?? collected.response ?? collected['output-image'] ?? collected,
                }
                await prisma.nodeRun.update({
                  where: { id: nodeRun.id },
                  data: {
                    status: 'SUCCESS',
                    output: result as Prisma.InputJsonValue,
                    inputs: collected as Prisma.InputJsonValue,
                    finishedAt: new Date(),
                    durationMs: 100,
                  },
                })
              }

              nodeOutputs[node.id] = result
              completedNodes[node.id] = true
              madeProgress = true
            } catch (error: unknown) {
              const message = error instanceof Error ? error.message : String(error)
              logger.error(`Node ${node.id} failed`, { error: message })
              await prisma.nodeRun.update({
                where: { id: nodeRun.id },
                data: {
                  status: 'FAILED',
                  errorMessage: message,
                  finishedAt: new Date(),
                },
              })
              throw error
            }
          }
        }
      }

      if (Object.keys(completedNodes).length < nodesToRun.length) {
        throw new Error('Cycle detected or missing dependencies preventing workflow execution')
      }

      const finalStatus =
        targetNodeIds && targetNodeIds.length > 0 && targetNodeIds.length < nodes.length
          ? 'SUCCESS'
          : 'SUCCESS'

      await prisma.workflowRun.update({
        where: { id: workflowRunId },
        data: {
          status: finalStatus,
          finishedAt: new Date(),
          outputs: nodeOutputs as Prisma.InputJsonValue,
        },
      })

      await prisma.workflow.update({
        where: { id: payload.workflowId },
        data: { status: 'COMPLETED' },
      })

      return { success: true, outputs: nodeOutputs }
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error)
      await prisma.workflowRun.update({
        where: { id: workflowRunId },
        data: { status: 'FAILED', finishedAt: new Date() },
      })
      await prisma.workflow.update({
        where: { id: payload.workflowId },
        data: { status: 'FAILED' },
      })
      logger.error('Workflow run failed', { error: message })
      throw error
    }
  },
})
            