import { NextRequest, NextResponse } from 'next/server'
import { isKioskAuthorised } from '@/lib/kiosk'
import { prisma } from '@/lib/prisma'

// Called by the kiosk "thank you" page so the idle screen does not reopen a signed agreement
// before the DocuSeal webhook has arrived.
export async function POST(request: NextRequest) {
  if (!(await isKioskAuthorised())) {
    return NextResponse.json({ error: 'Not authorised' }, { status: 401 })
  }
  const body = (await request.json().catch(() => ({}))) as { id?: string }
  if (!body.id) return NextResponse.json({ error: 'Missing id' }, { status: 400 })

  await prisma.laptopAgreement.updateMany({
    where: { id: body.id },
    data: { queuedForKioskAt: null },
  })
  return NextResponse.json({ ok: true })
}
