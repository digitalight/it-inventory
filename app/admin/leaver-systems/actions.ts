'use server'

import { revalidatePath } from 'next/cache'
import { getUser } from '@/lib/auth-simple'
import { prisma } from '@/lib/prisma'

async function requireAdminUser() {
  const user = await getUser()
  if (!user || user.role !== 'admin') throw new Error('Admin access required')
}

function refresh() {
  revalidatePath('/admin/leaver-systems')
  revalidatePath('/staff/leavers/checklist', 'layout')
  revalidatePath('/staff/leavers/report')
}

export async function addLeaverSystem(name: string, description: string) {
  try {
    await requireAdminUser()
    if (!name.trim()) return { error: 'Name is required' }
    const last = await prisma.leaverSystem.aggregate({ _max: { sortOrder: true } })
    await prisma.leaverSystem.create({
      data: { name: name.trim(), description: description.trim() || null, sortOrder: (last._max.sortOrder ?? 0) + 1 },
    })
    refresh()
    return { success: true }
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'Failed to add system' }
  }
}

export async function updateLeaverSystem(id: string, name: string, description: string) {
  try {
    await requireAdminUser()
    if (!name.trim()) return { error: 'Name is required' }
    await prisma.leaverSystem.update({
      where: { id },
      data: { name: name.trim(), description: description.trim() || null },
    })
    refresh()
    return { success: true }
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'Failed to update system' }
  }
}

/** Moves a system up or down the list by swapping sort positions with its neighbour. */
export async function moveLeaverSystem(id: string, direction: 'up' | 'down') {
  try {
    await requireAdminUser()
    const systems = await prisma.leaverSystem.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      select: { id: true },
    })
    const index = systems.findIndex((s) => s.id === id)
    const swapWith = direction === 'up' ? index - 1 : index + 1
    if (index < 0 || swapWith < 0 || swapWith >= systems.length) return { success: true }

    // Renumber so equal sort orders can't make the swap a no-op
    const ids = systems.map((s) => s.id)
    ;[ids[index], ids[swapWith]] = [ids[swapWith], ids[index]]
    await prisma.$transaction(
      ids.map((systemId, i) => prisma.leaverSystem.update({ where: { id: systemId }, data: { sortOrder: i + 1 } }))
    )
    refresh()
    return { success: true }
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'Failed to move system' }
  }
}

/** Deletes a system outright if it has no audit history, otherwise archives it so past records are kept. */
export async function removeLeaverSystem(id: string) {
  try {
    await requireAdminUser()
    const used = await prisma.leaverCheck.count({ where: { systemId: id, status: { not: 'Pending' } } })
    if (used > 0) {
      await prisma.leaverSystem.update({ where: { id }, data: { isActive: false } })
      refresh()
      return { success: true, archived: true }
    }
    await prisma.leaverSystem.delete({ where: { id } })
    refresh()
    return { success: true, archived: false }
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'Failed to remove system' }
  }
}

export async function restoreLeaverSystem(id: string) {
  try {
    await requireAdminUser()
    const last = await prisma.leaverSystem.aggregate({ _max: { sortOrder: true } })
    await prisma.leaverSystem.update({ where: { id }, data: { isActive: true, sortOrder: (last._max.sortOrder ?? 0) + 1 } })
    refresh()
    return { success: true }
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'Failed to restore system' }
  }
}
