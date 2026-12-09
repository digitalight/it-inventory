import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { requireAuth } from '@/lib/auth-simple'
import { prisma } from '@/lib/prisma'
import { getActiveLeaverSystems, LeaverCheckStatus } from '@/lib/leavers'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { LeaverChecklist } from './leaver-checklist'

export const dynamic = 'force-dynamic'

export default async function LeaverChecklistPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAuth()
  const { id } = await params
  const staff = await prisma.staff.findUnique({ where: { id }, include: { leaverChecks: true } })
  if (!staff) notFound()

  const systems = await getActiveLeaverSystems()
  const byId = new Map(staff.leaverChecks.map((c) => [c.systemId, c]))

  const items = systems.map((system) => {
    const check = byId.get(system.id)
    return {
      systemId: system.id,
      name: system.name,
      description: system.description,
      status: (check?.status ?? 'Pending') as LeaverCheckStatus,
      notes: check?.notes ?? '',
      completedBy: check?.completedBy ?? null,
      completedAt: check?.completedAt?.toISOString() ?? null,
    }
  })
  const resolved = items.filter((i) => i.status !== 'Pending').length

  return (
    <div className="container mx-auto py-10 space-y-6 max-w-3xl">
      <div className="flex items-center gap-4">
        <Link href="/staff/leavers/checklist">
          <Button variant="outline" size="sm">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Checklist
          </Button>
        </Link>
        <div>
          <h1 className="text-3xl font-extrabold">{staff.firstname} {staff.lastname}</h1>
          <p className="text-gray-600">
            {staff.email}
            {staff.department ? ` · ${staff.department}` : ''}
            {staff.leavingDate ? ` · left ${staff.leavingDate.toLocaleDateString('en-GB')}` : ''}
          </p>
        </div>
        <Badge variant={resolved === items.length ? 'default' : 'destructive'} className="ml-auto">
          {resolved === items.length ? 'Complete' : `${resolved} / ${items.length}`}
        </Badge>
      </div>

      <LeaverChecklist staffId={staff.id} items={items} />
    </div>
  )
}
