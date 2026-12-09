import Link from 'next/link'
import { ArrowLeft, Download } from 'lucide-react'
import { requireAuth } from '@/lib/auth-simple'
import { getLeaverProgress, parseDateInput } from '@/lib/leavers'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { PrintButton } from './print-button'

export const dynamic = 'force-dynamic'

const STATUS_LABEL = { Done: 'Done', NotApplicable: 'N/A', Pending: 'Pending' } as const

export default async function LeaversReportPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string; status?: string }>
}) {
  const user = await requireAuth()
  const { from = '', to = '', status = 'all' } = await searchParams

  const { systems, leavers } = await getLeaverProgress({
    from: parseDateInput(from),
    to: parseDateInput(to, true),
  })

  const complete = leavers.filter((l) => l.complete).length
  const outstanding = leavers.length - complete
  const rows = leavers.filter((l) => (status === 'complete' ? l.complete : status === 'outstanding' ? !l.complete : true))
  const percent = leavers.length ? Math.round((complete / leavers.length) * 100) : 100

  const query = new URLSearchParams()
  if (from) query.set('from', from)
  if (to) query.set('to', to)
  const csvQuery = query.toString()

  return (
    <div className="container mx-auto py-10 space-y-6">
      <div className="flex items-center justify-between gap-4 print:hidden">
        <div className="flex items-center gap-4">
          <Link href="/staff/leavers/checklist">
            <Button variant="outline" size="sm">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Checklist
            </Button>
          </Link>
          <h1 className="text-4xl font-extrabold">Leavers Audit Report</h1>
        </div>
        <div className="flex gap-2">
          <a href={`/api/leavers/report?format=summary&${csvQuery}`} download>
            <Button variant="outline" className="gap-2"><Download className="h-4 w-4" />Summary CSV</Button>
          </a>
          <a href={`/api/leavers/report?format=detail&${csvQuery}`} download>
            <Button variant="outline" className="gap-2"><Download className="h-4 w-4" />Detailed CSV</Button>
          </a>
          <PrintButton />
        </div>
      </div>

      <div className="hidden print:block">
        <h1 className="text-2xl font-bold">Leavers Process Audit Report</h1>
      </div>

      <form className="flex flex-wrap items-end gap-3 print:hidden" method="get">
        <label className="text-sm">
          Left from
          <input type="date" name="from" defaultValue={from} className="block rounded-md border px-2 py-1" />
        </label>
        <label className="text-sm">
          Left to
          <input type="date" name="to" defaultValue={to} className="block rounded-md border px-2 py-1" />
        </label>
        <label className="text-sm">
          Show
          <select name="status" defaultValue={status} className="block rounded-md border px-2 py-1">
            <option value="all">All leavers</option>
            <option value="outstanding">Outstanding only</option>
            <option value="complete">Completed only</option>
          </select>
        </label>
        <Button type="submit">Apply</Button>
      </form>

      <p className="text-sm text-muted-foreground">
        Generated {new Date().toLocaleString('en-GB')} by {user.username}
        {from || to ? ` · leaving dates ${from || 'any'} to ${to || 'any'}` : ' · all leavers'}
        {` · ${systems.length} system${systems.length === 1 ? '' : 's'} on the checklist`}
      </p>

      <div className="grid gap-4 md:grid-cols-4">
        <SummaryCard title="Leavers" value={leavers.length} />
        <SummaryCard title="Process completed" value={complete} />
        <SummaryCard title="Outstanding" value={outstanding} highlight={outstanding > 0} />
        <SummaryCard title="Completion rate" value={`${percent}%`} />
      </div>

      <Card>
        <CardContent className="overflow-x-auto p-0">
          {rows.length === 0 ? (
            <p className="p-6 text-muted-foreground">No leavers match these filters.</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-muted-foreground">
                  <th className="p-3">Leaver</th>
                  <th className="p-3">Left</th>
                  {systems.map((s) => (
                    <th key={s.id} className="p-3">{s.name}</th>
                  ))}
                  <th className="p-3">Status</th>
                  <th className="p-3">Completed</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((l) => (
                  <tr key={l.id} className="border-b last:border-0 align-top">
                    <td className="p-3">
                      <Link href={`/staff/leavers/checklist/${l.id}`} className="font-medium hover:underline">
                        {l.firstname} {l.lastname}
                      </Link>
                      <div className="text-muted-foreground">{l.email}</div>
                    </td>
                    <td className="p-3">{l.leavingDate?.toLocaleDateString('en-GB') ?? '-'}</td>
                    {systems.map((s) => {
                      const c = l.checks[s.id]
                      const st = c?.status ?? 'Pending'
                      return (
                        <td key={s.id} className="p-3">
                          <span className={st === 'Pending' ? 'text-red-600 font-medium' : ''}>{STATUS_LABEL[st]}</span>
                        </td>
                      )
                    })}
                    <td className="p-3">
                      {l.complete ? <Badge>Complete</Badge> : <Badge variant="destructive">{l.resolved} / {l.total}</Badge>}
                    </td>
                    <td className="p-3">
                      {l.complete && l.completedAt ? (
                        <>
                          {l.completedAt.toLocaleDateString('en-GB')}
                          <div className="text-muted-foreground">{l.completedBy}</div>
                        </>
                      ) : (
                        '-'
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

function SummaryCard({ title, value, highlight }: { title: string; value: number | string; highlight?: boolean }) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className={`text-2xl font-bold ${highlight ? 'text-red-600' : ''}`}>{value}</div>
      </CardContent>
    </Card>
  )
}
