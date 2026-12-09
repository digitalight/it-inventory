import { NextResponse } from 'next/server'
import { getUser } from '@/lib/auth-simple'
import { prisma } from '@/lib/prisma'
import { csvResponse, toCSV } from '@/lib/csv'

export const dynamic = 'force-dynamic'

// The staff import reads dates as DD/MM/YYYY
function formatDate(date: Date | null): string {
  if (!date) return ''
  const dd = String(date.getDate()).padStart(2, '0')
  const mm = String(date.getMonth() + 1).padStart(2, '0')
  return `${dd}/${mm}/${date.getFullYear()}`
}

// Same columns the staff CSV import understands, so the file can be edited and re-uploaded
export async function GET() {
  if (!(await getUser())) {
    return NextResponse.json({ error: 'Not authorised' }, { status: 401 })
  }

  const staff = await prisma.staff.findMany({
    orderBy: [{ lastname: 'asc' }, { firstname: 'asc' }],
  })

  const body = toCSV(
    ['email', 'firstname', 'lastname', 'department', 'isteacher', 'startdate', 'leavingdate'],
    staff.map((s) => [
      s.email,
      s.firstname,
      s.lastname,
      s.department ?? '',
      s.isteacher ? 'true' : 'false',
      formatDate(s.startDate),
      formatDate(s.leavingDate),
    ])
  )
  return csvResponse('staff.csv', body)
}
