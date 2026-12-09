import { NextResponse } from 'next/server'
import { getUser } from '@/lib/auth-simple'
import { prisma } from '@/lib/prisma'
import { csvResponse, toCSV } from '@/lib/csv'

export const dynamic = 'force-dynamic'

// Same columns the laptop CSV import understands, so the file can be edited and re-uploaded
export async function GET() {
  if (!(await getUser())) {
    return NextResponse.json({ error: 'Not authorised' }, { status: 401 })
  }

  const laptops = await prisma.laptop.findMany({
    include: { assignedTo: { select: { email: true } } },
    orderBy: [{ make: 'asc' }, { model: 'asc' }, { serialNumber: 'asc' }],
  })

  const body = toCSV(
    ['make', 'model', 'devicename', 'serialnumber', 'status', 'assignedtoemail'],
    laptops.map((l) => [l.make, l.model, l.deviceName ?? '', l.serialNumber, l.status, l.assignedTo?.email ?? ''])
  )
  return csvResponse('laptops.csv', body)
}
