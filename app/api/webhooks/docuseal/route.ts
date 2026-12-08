import { NextRequest, NextResponse } from 'next/server'
import { timingSafeEqual } from 'crypto'
import { getSetting } from '@/lib/settings'
import { handleSubmissionCompleted } from '@/lib/agreements'

// DocuSeal -> this app. Configure in DocuSeal: Settings > Webhooks
//   URL:    https://<inventory>/api/webhooks/docuseal
//   Event:  submission.completed
//   Header: X-Webhook-Secret = <the webhook secret from this app's Settings page>
export async function POST(request: NextRequest) {
  const expected = await getSetting('docuseal.webhookSecret')
  const received = request.headers.get('x-webhook-secret') || ''

  // Fail closed: no secret configured means no webhooks accepted
  const a = Buffer.from(received)
  const b = Buffer.from(expected)
  if (!expected || a.length !== b.length || !timingSafeEqual(a, b)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  let payload: {
    event_type?: string
    data?: { id?: number; submission?: { id?: number } }
  }
  try {
    payload = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  const event = payload.event_type
  if (event !== 'submission.completed' && event !== 'form.completed') {
    return NextResponse.json({ ok: true, ignored: event ?? 'unknown' })
  }

  // submission.completed carries the submission itself; form.completed nests it
  const submissionId = event === 'submission.completed' ? payload.data?.id : payload.data?.submission?.id
  if (typeof submissionId !== 'number') {
    return NextResponse.json({ error: 'No submission id in payload' }, { status: 400 })
  }

  try {
    const result = await handleSubmissionCompleted(submissionId)
    return NextResponse.json({ ok: true, result })
  } catch (error) {
    console.error('DocuSeal webhook processing failed:', error)
    // A non-2xx response makes DocuSeal retry the webhook
    return NextResponse.json({ error: 'Processing failed' }, { status: 500 })
  }
}
