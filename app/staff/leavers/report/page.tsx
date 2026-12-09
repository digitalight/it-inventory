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

  const filterLabel = status === 'complete' ? 'completed only' : status === 'outstanding' ? 'outstanding only' : 'all leavers'

  return (
    <div className="leavers-report container mx-auto py-10 space-y-6 print:max-w-none print:w-full print:px-0 print:py-0 print:space-y-3">
      {/* A4 landscape so the full checklist fits on the page; keep colours when printing */}
      <style>{`
        @media print {
          @page { size: A4 landscape; margin: 12mm; }
          .leavers-report, .leavers-report * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          .leavers-report table { border-collapse: collapse; }
          .leavers-report thead { display: table-header-group; }
          .leavers-report tr { break-inside: avoid; page-break-inside: avoid; }
        }
      `}</style>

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

      <div className="hidden print:block border-b-2 border-gray-800 pb-2">
        <h1 className="text-xl font-bold">Leavers Process Audit Report</h1>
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

      <p className="text-sm text-muted-foreground print:text-xs print:text-gray-700">
        Generated {new Date().toLocaleString('en-GB')} by {user.username}
        {from || to ? ` · leaving dates ${from || 'any'} to ${to || 'any'}` : ' · all leaving dates'}
        {` · showing ${filterLabel}`}
        {` · ${systems.length} system${systems.length === 1 ? '' : 's'} on the checklist`}
      </p>

      <div className="grid gap-4 grid-cols-2 md:grid-cols-4 print:grid-cols-4 print:gap-3">
        <SummaryCard title="Leavers" value={leavers.length} />
        <SummaryCard title="Process completed" value={complete} />
        <SummaryCard title="Outstanding" value={outstanding} highlight={outstanding > 0} />
        <SummaryCard title="Completion rate" value={`${percent}%`} />
      </div>

      <Card className="print:shadow-none print:border-gray-400 print:py-0">
        <CardContent className="overflow-x-auto p-0 print:overflow-visible">
          {rows.length === 0 ? (
            <p className="p-6 text-muted-foreground">No leavers match these filters.</p>
          ) : (
            <table className="w-full text-sm print:text-[10px] print:leading-tight">
              <thead>
                <tr className="border-b text-left text-muted-foreground print:border-gray-600 print:text-black print:bg-gray-100">
                  <th className="p-3 print:px-1.5 print:py-1">Leaver</th>
                  <th className="p-3 print:px-1.5 print:py-1">Left</th>
                  {systems.map((s) => (
                    <th key={s.id} className="p-3 print:px-1.5 print:py-1 font-semibold">{s.name}</th>
                  ))}
                  <th className="p-3 print:px-1.5 print:py-1">Status</th>
                  <th className="p-3 print:px-1.5 print:py-1">Completed</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((l) => (
                  <tr key={l.id} className="border-b last:border-0 align-top print:border-gray-300">
                    <td className="p-3 print:px-1.5 print:py-1">
                      <Link href={`/staff/leavers/checklist/${l.id}`} className="font-medium hover:underline print:no-underline">
                        {l.firstname} {l.lastname}
                      </Link>
                      <div className="text-muted-foreground print:text-gray-600">{l.email}</div>
                    </td>
                    <td className="p-3 print:px-1.5 print:py-1">{l.leavingDate?.toLocaleDateString('en-GB') ?? '-'}</td>
                    {systems.map((s) => {
                      const c = l.checks[s.id]
                      const st = c?.status ?? 'Pending'
                      return (
                        <td key={s.id} className="p-3 print:px-1.5 print:py-1">
                          <span className={st === 'Pending' ? 'text-red-600 font-bold' : st === 'Done' ? 'text-green-700' : 'text-gray-500'}>
                            {STATUS_LABEL[st]}
                          </span>
                        </td>
                      )
                    })}
                    <td className="p-3 print:px-1.5 print:py-1">
                      {l.complete ? <Badge>Complete</Badge> : <Badge variant="destructive">{l.resolved} / {l.total}</Badge>}
                    </td>
                    <td className="p-3 print:px-1.5 print:py-1">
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

      <div className="hidden print:flex gap-12 pt-6 text-xs text-gray-700">
        <div className="flex-1 border-t border-gray-500 pt-1">Reviewed by</div>
        <div className="w-48 border-t border-gray-500 pt-1">Date</div>
      </div>
    </div>
  )
}

function SummaryCard({ title, value, highlight }: { title: string; value: number | string; highlight?: boolean }) {
  return (
    <Card className="print:shadow-none print:border-gray-400 print:py-2 print:gap-1">
      <CardHeader className="pb-2 print:py-0 print:px-3">
        <CardTitle className="text-sm font-medium print:text-xs">{title}</CardTitle>
      </CardHeader>
      <CardContent className="print:px-3">
        <div className={`text-2xl font-bold print:text-lg ${highlight ? 'text-red-600' : ''}`}>{value}</div>
      </CardContent>
    </Card>
  )
}
