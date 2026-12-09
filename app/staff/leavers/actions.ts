'use server'

import { revalidatePath } from 'next/cache'
import { getUser } from '@/lib/auth-simple'
import { prisma } from '@/lib/prisma'
import { LEAVER_CHECK_STATUSES, LeaverCheckStatus } from '@/lib/leavers'

export async function setLeaverCheck(staffId: string, systemId: string, status: LeaverCheckStatus, notes: string) {
  const user = await getUser()
  if (!user) return { error: 'You must be signed in' }
  if (!LEAVER_CHECK_STATUSES.includes(status)) return { error: 'Invalid status' }

  try {
    const [staff, system] = await Promise.all([
      prisma.staff.findUnique({ where: { id: staffId }, select: { id: true } }),
      prisma.leaverSystem.findUnique({ where: { id: systemId }, select: { id: true, isActive: true } }),
    ])
    if (!staff) return { error: 'Staff member not found' }
    if (!system?.isActive) return { error: 'System not found' }

    const resolved = status !== 'Pending'
    const data = {
      status,
      notes: notes.trim() || null,
      completedBy: resolved ? user.username : null,
      completedAt: resolved ? new Date() : null,
    }
    await prisma.leaverCheck.upsert({
      where: { staffId_systemId: { staffId, systemId } },
      create: { staffId, systemId, ...data },
      update: data,
    })

    revalidatePath('/staff/leavers/checklist')
    revalidatePath(`/staff/leavers/checklist/${staffId}`)
    revalidatePath('/staff/leavers/report')
    return { success: true }
  } catch (error) {
    console.error('Failed to save leaver check:', error)
    return { error: 'Failed to save' }
  }
}
