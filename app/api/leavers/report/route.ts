import { NextRequest, NextResponse } from 'next/server'
import { getUser } from '@/lib/auth-simple'
import { csvResponse, toCSV } from '@/lib/csv'
import { getLeaverProgress, parseDateInput } from '@/lib/leavers'

export const dynamic = 'force-dynamic'

const STATUS_LABEL = { Done: 'Done', NotApplicable: 'N/A', Pending: 'Pending' } as const

function formatDate(date: Date | null): string {
  return date ? date.toLocaleDateString('en-GB') : ''
}

// format=summary: one row per leaver with a column per system
// format=detail:  one row per leaver per system, with who confirmed it, when, and any notes
export async function GET(request: NextRequest) {
  if (!(await getUser())) {
    return NextResponse.json({ error: 'Not authorised' }, { status: 401 })
  }

  const params = request.nextUrl.searchParams
  const { systems, leavers } = await getLeaverProgress({
    from: parseDateInput(params.get('from')),
    to: parseDateInput(params.get('to'), true),
  })
  const stamp = new Date().toISOString().slice(0, 10)

  if (params.get('format') === 'detail') {
    const rows = leavers.flatMap((l) =>
      systems.map((s) => {
        const c = l.checks[s.id]
        return [
          `${l.firstname} ${l.lastname}`,
          l.email,
          l.department ?? '',
          formatDate(l.leavingDate),
          s.name,
          STATUS_LABEL[c?.status ?? 'Pending'],
          c?.completedBy ?? '',
          c?.completedAt ? c.completedAt.toLocaleString('en-GB') : '',
          c?.notes ?? '',
        ]
      })
    )
    return csvResponse(
      `leavers-audit-detail-${stamp}.csv`,
      toCSV(['name', 'email', 'department', 'leavingdate', 'system', 'status', 'confirmedby', 'confirmedat', 'notes'], rows)
    )
  }

  const rows = leavers.map((l) => [
    `${l.firstname} ${l.lastname}`,
    l.email,
    l.department ?? '',
    formatDate(l.leavingDate),
    ...systems.map((s) => STATUS_LABEL[l.checks[s.id]?.status ?? 'Pending']),
    l.complete ? 'Complete' : 'Outstanding',
    formatDate(l.completedAt),
    l.completedBy ?? '',
  ])
  return csvResponse(
    `leavers-audit-summary-${stamp}.csv`,
    toCSV(
      ['name', 'email', 'department', 'leavingdate', ...systems.map((s) => s.name), 'process', 'completedon', 'completedby'],
      rows
    )
  )
}
