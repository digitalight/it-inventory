import { NextResponse } from 'next/server'
import { isKioskAuthorised } from '@/lib/kiosk'
import { getNextKioskAgreement } from '@/lib/agreements'

export const dynamic = 'force-dynamic'

// Polled by the kiosk idle screen. Returns the signing URL when staff have queued one.
export async function GET() {
  if (!(await isKioskAuthorised())) {
    return NextResponse.json({ error: 'Not authorised' }, { status: 401 })
  }
  const next = await getNextKioskAgreement()
  return NextResponse.json({ signingUrl: next?.signingUrl ?? null })
}
