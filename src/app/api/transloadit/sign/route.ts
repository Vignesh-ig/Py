import crypto from 'crypto'
import { NextResponse } from 'next/server'
import { requireAuthUserId } from '@/lib/workflowAccess'

export async function GET() {
  const clerkId = await requireAuthUserId()
  if (!clerkId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const authKey = process.env.TRANSLOADIT_AUTH_KEY
  const authSecret = process.env.TRANSLOADIT_AUTH_SECRET
  const templateId = process.env.TRANSLOADIT_TEMPLATE_ID

  if (!authKey || !authSecret) {
    return NextResponse.json({ error: 'Transloadit not configured' }, { status: 503 })
  }

  const expires = new Date(Date.now() + 60 * 60 * 1000).toISOString()
  const params = {
    auth: {
      key: authKey,
      expires,
    },
    template_id: templateId || undefined,
    steps: templateId
      ? undefined
      : {
          ':original': { robot: '/upload/handle' },
          exported: {
            use: ':original',
            robot: '/upload/handle',
          },
        },
  }

  const paramsJson = JSON.stringify(params)
  const signature = crypto
    .createHmac('sha384', authSecret)
    .update(paramsJson)
    .digest('hex')

  return NextResponse.json({ params: paramsJson, signature })
}
