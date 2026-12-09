import { requireAdmin } from '@/lib/auth-simple'
import { prisma } from '@/lib/prisma'
import { LeaverSystemsManager } from './leaver-systems-manager'

export const dynamic = 'force-dynamic'

export default async function LeaverSystemsPage() {
  await requireAdmin()

  const systems = await prisma.leaverSystem.findMany({
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    select: { id: true, name: true, description: true, isActive: true },
  })

  return (
    <div className="p-6 space-y-6 max-w-4xl">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Leaver Systems</h1>
        <p className="text-muted-foreground">
          The systems and accounts that must be deactivated when someone leaves. Every leaver&apos;s checklist is built from this list.
        </p>
      </div>
      <LeaverSystemsManager systems={systems} />
    </div>
  )
}
