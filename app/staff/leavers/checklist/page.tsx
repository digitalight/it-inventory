import Link from 'next/link'
import { ArrowLeft, FileText } from 'lucide-react'
import { requireAuth } from '@/lib/auth-simple'
import { getLeaverProgress } from '@/lib/leavers'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'

export const dynamic = 'force-dynamic'

export default async function LeaversChecklistPage({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  await requireAuth()
  const { show } = await searchParams
  const showAll = show === 'all'

  const { systems, leavers } = await getLeaverProgress()
  const outstanding = leavers.filter((l) => !l.complete)
  const rows = showAll ? leavers : outstanding

  return (
    <div className="container mx-auto py-10 space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Link href="/staff/leavers">
            <Button variant="outline" size="sm">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Former Staff
            </Button>
          </Link>
          <div>
            <h1 className="text-4xl font-extrabold">Leavers Checklist</h1>
            <p className="text-gray-600 mt-2">
              Confirm each leaver&apos;s accounts have been deactivated across {systems.length} system{systems.length === 1 ? '' : 's'}
            </p>
          </div>
        </div>
        <Link href="/staff/leavers/report">
          <Button variant="outline" className="gap-2">
            <FileText className="h-4 w-4" />
            Audit Report
          </Button>
        </Link>
      </div>

      <div className="flex items-center gap-2 text-sm">
        <Link href="/staff/leavers/checklist">
          <Button variant={showAll ? 'outline' : 'default'} size="sm">Outstanding ({outstanding.length})</Button>
        </Link>
        <Link href="/staff/leavers/checklist?show=all">
          <Button variant={showAll ? 'default' : 'outline'} size="sm">All leavers ({leavers.length})</Button>
        </Link>
      </div>

      <Card>
        <CardContent className="p-0">
          {rows.length === 0 ? (
            <p className="p-6 text-muted-foreground">
              {showAll ? 'No leavers yet.' : 'All leavers have been fully processed.'}
            </p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-muted-foreground">
                  <th className="p-3">Name</th>
                  <th className="p-3">Department</th>
                  <th className="p-3">Left</th>
                  <th className="p-3">Progress</th>
                  <th className="p-3" />
                </tr>
              </thead>
              <tbody>
                {rows.map((l) => (
                  <tr key={l.id} className="border-b last:border-0">
                    <td className="p-3">
                      <div className="font-medium">{l.firstname} {l.lastname}</div>
                      <div className="text-muted-foreground">{l.email}</div>
                    </td>
                    <td className="p-3">{l.department ?? '-'}</td>
                    <td className="p-3">{l.leavingDate?.toLocaleDateString('en-GB') ?? '-'}</td>
                    <td className="p-3">
                      {l.complete ? (
                        <Badge>Complete</Badge>
                      ) : (
                        <Badge variant="destructive">{l.resolved} / {l.total}</Badge>
                      )}
                    </td>
                    <td className="p-3 text-right">
                      <Link href={`/staff/leavers/checklist/${l.id}`}>
                        <Button size="sm" variant="outline">{l.complete ? 'View' : 'Open checklist'}</Button>
                      </Link>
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
