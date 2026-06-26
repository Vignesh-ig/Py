import { prisma } from './prisma'

const SAMPLE_NAME = 'Sample Trial Workflow'

export async function ensureSampleWorkflow(userId: string) {
  const existing = await prisma.workflow.findFirst({
    where: { ownerId: userId, name: SAMPLE_NAME },
  })
  if (existing) return existing

  const count = await prisma.workflow.count({ where: { ownerId: userId } })
  if (count > 0) return null

  const workflow = await prisma.workflow.create({
    data: {
      name: SAMPLE_NAME,
      ownerId: userId,
      status: 'DRAFT',
      isTemplate: true,
    },
  })

  const reqId = `req-${workflow.id.slice(0, 8)}`
  const crop1Id = `crop1-${workflow.id.slice(0, 8)}`
  const crop2Id = `crop2-${workflow.id.slice(0, 8)}`
  const gem1Id = `gem1-${workflow.id.slice(0, 8)}`
  const gem2Id = `gem2-${workflow.id.slice(0, 8)}`
  const gem3Id = `gem3-${workflow.id.slice(0, 8)}`
  const resId = `res-${workflow.id.slice(0, 8)}`

  await prisma.node.createMany({
    data: [
      {
        id: reqId,
        workflowId: workflow.id,
        type: 'REQUEST_INPUTS',
        label: 'Request-Inputs',
        positionX: 50,
        positionY: 200,
        isDeletable: false,
        data: {
          fields: [
            {
              id: 'f1',
              type: 'text_field',
              label: 'text_field',
              name: 'text_field',
              value:
                'Product: Wireless Bluetooth Headphones. Features: Noise cancellation, 30-hour battery, foldable design.',
            },
            {
              id: 'f2',
              type: 'image_field',
              label: 'image_field',
              name: 'image_field',
              value:
                'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?q=80&w=1000',
            },
          ],
        },
      },
      {
        id: crop1Id,
        workflowId: workflow.id,
        type: 'CROP_IMAGE',
        label: 'Crop Image #1',
        positionX: 400,
        positionY: 50,
        data: { x: '20', y: '20', width: '50', height: '60' },
      },
      {
        id: crop2Id,
        workflowId: workflow.id,
        type: 'CROP_IMAGE',
        label: 'Crop Image #2',
        positionX: 400,
        positionY: 350,
        data: { x: '0', y: '0', width: '100', height: '50' },
      },
      {
        id: gem1Id,
        workflowId: workflow.id,
        type: 'GEMINI',
        label: 'Gemini 3.1 Pro #1',
        positionX: 400,
        positionY: 650,
        data: {
          systemPrompt:
            'You are a marketing copywriter. Write a one-paragraph product description.',
          model: 'gemini-3.1-pro-preview',
        },
      },
      {
        id: gem2Id,
        workflowId: workflow.id,
        type: 'GEMINI',
        label: 'Gemini 3.1 Pro #2',
        positionX: 800,
        positionY: 650,
        data: {
          systemPrompt:
            'Condense the following product description into a tweet-length hook (under 240 characters).',
          model: 'gemini-3.1-pro-preview',
        },
      },
      {
        id: gem3Id,
        workflowId: workflow.id,
        type: 'GEMINI',
        label: 'Gemini 3.1 Pro #3 (Final)',
        positionX: 1200,
        positionY: 350,
        data: {
          systemPrompt:
            'You are a social media manager. Combine the tweet hook and the two product crops into a final marketing post.',
          model: 'gemini-3.1-pro-preview',
        },
      },
      {
        id: resId,
        workflowId: workflow.id,
        type: 'RESPONSE',
        label: 'Response',
        positionX: 1600,
        positionY: 350,
        isDeletable: false,
        data: {},
      },
    ],
  })

  await prisma.edge.createMany({
    data: [
      { id: `e1-${workflow.id}`, rfId: `e1-${workflow.id}`, workflowId: workflow.id, sourceNodeId: reqId, targetNodeId: crop1Id, sourceHandle: 'image_field', targetHandle: 'input-image' },
      { id: `e2-${workflow.id}`, rfId: `e2-${workflow.id}`, workflowId: workflow.id, sourceNodeId: reqId, targetNodeId: crop2Id, sourceHandle: 'image_field', targetHandle: 'input-image' },
      { id: `e3-${workflow.id}`, rfId: `e3-${workflow.id}`, workflowId: workflow.id, sourceNodeId: reqId, targetNodeId: gem1Id, sourceHandle: 'text_field', targetHandle: 'prompt' },
      { id: `e4-${workflow.id}`, rfId: `e4-${workflow.id}`, workflowId: workflow.id, sourceNodeId: gem1Id, targetNodeId: gem2Id, sourceHandle: 'response', targetHandle: 'prompt' },
      { id: `e5-${workflow.id}`, rfId: `e5-${workflow.id}`, workflowId: workflow.id, sourceNodeId: gem2Id, targetNodeId: gem3Id, sourceHandle: 'response', targetHandle: 'prompt' },
      { id: `e6-${workflow.id}`, rfId: `e6-${workflow.id}`, workflowId: workflow.id, sourceNodeId: crop1Id, targetNodeId: gem3Id, sourceHandle: 'output-image', targetHandle: 'image' },
      { id: `e7-${workflow.id}`, rfId: `e7-${workflow.id}`, workflowId: workflow.id, sourceNodeId: crop2Id, targetNodeId: gem3Id, sourceHandle: 'output-image', targetHandle: 'image' },
      { id: `e8-${workflow.id}`, rfId: `e8-${workflow.id}`, workflowId: workflow.id, sourceNodeId: gem3Id, targetNodeId: resId, sourceHandle: 'response', targetHandle: 'result' },
      { id: `e9-${workflow.id}`, rfId: `e9-${workflow.id}`, workflowId: workflow.id, sourceNodeId: crop2Id, targetNodeId: resId, sourceHandle: 'output-image', targetHandle: 'result' },
    ],
  })

  return workflow
}
