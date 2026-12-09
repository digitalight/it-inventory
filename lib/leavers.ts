// lib/leavers.ts
// Leavers checklist: which leavers still have systems to deactivate, for the checklist and audit report
import { prisma } from '@/lib/prisma'

export type LeaverCheckStatus = 'Pending' | 'Done' | 'NotApplicable'

export const LEAVER_CHECK_STATUSES: LeaverCheckStatus[] = ['Pending', 'Done', 'NotApplicable']

export interface LeaverSystemRow {
  id: string
  name: string
  description: string | null
}

export interface LeaverCheckRow {
  status: LeaverCheckStatus
  notes: string | null
  completedBy: string | null
  completedAt: Date | null
}

export interface LeaverProgress {
  id: string
  email: string
  firstname: string
  lastname: string
  department: string | null
  leavingDate: Date | null
  checks: Record<string, LeaverCheckRow> // keyed by system id
  resolved: number
  total: number
  complete: boolean
  completedAt: Date | null
  completedBy: string | null
}

export interface LeaverFilters {
  /** Inclusive range on the leaving date */
  from?: Date
  to?: Date
}

export async function getActiveLeaverSystems(): Promise<LeaverSystemRow[]> {
  return prisma.leaverSystem.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    select: { id: true, name: true, description: true },
  })
}

function isResolved(status: string): boolean {
  return status === 'Done' || status === 'NotApplicable'
}

/** Everyone whose leaving date has passed, with their progress against the active systems. */
export async function getLeaverProgress(filters: LeaverFilters = {}) {
  const systems = await getActiveLeaverSystems()
  const activeIds = new Set(systems.map((s) => s.id))

  const leavingDate: { lt?: Date; gte?: Date; lte?: Date } = { lt: new Date() }
  if (filters.from) leavingDate.gte = filters.from
  if (filters.to) leavingDate.lte = filters.to

  const staff = await prisma.staff.findMany({
    where: { leavingDate },
    include: { leaverChecks: true },
    orderBy: { leavingDate: 'desc' },
  })

  const leavers: LeaverProgress[] = staff.map((s) => {
    const checks: Record<string, LeaverCheckRow> = {}
    for (const c of s.leaverChecks) {
      if (!activeIds.has(c.systemId)) continue // archived systems are ignored
      checks[c.systemId] = {
        status: c.status as LeaverCheckStatus,
        notes: c.notes,
        completedBy: c.completedBy,
        completedAt: c.completedAt,
      }
    }

    const resolvedChecks = Object.values(checks).filter((c) => isResolved(c.status))
    const complete = resolvedChecks.length === systems.length

    let completedAt: Date | null = null
    let completedBy: string | null = null
    if (complete) {
      for (const c of resolvedChecks) {
        if (c.completedAt && (!completedAt || c.completedAt > completedAt)) {
          completedAt = c.completedAt
          completedBy = c.completedBy
        }
      }
    }

    return {
      id: s.id,
      email: s.email,
      firstname: s.firstname,
      lastname: s.lastname,
      department: s.department,
      leavingDate: s.leavingDate,
      checks,
      resolved: resolvedChecks.length,
      total: systems.length,
      complete,
      completedAt,
      completedBy,
    }
  })

  return { systems, leavers }
}

/** Parses a yyyy-mm-dd query/form value; returns undefined for blank or invalid input. */
export function parseDateInput(value: string | null | undefined, endOfDay = false): Date | undefined {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined
  const date = new Date(`${value}T${endOfDay ? '23:59:59.999' : '00:00:00'}`)
  return isNaN(date.getTime()) ? undefined : date
}
