'use server'

import { headers } from 'next/headers'
import { revalidatePath } from 'next/cache'
import { getUser } from '@/lib/auth-simple'
import { prisma } from '@/lib/prisma'
import { getSetting, trimTrailingSlash } from '@/lib/settings'
import { cancelAgreement, deliverAgreement, requestAgreement, sendToKiosk } from '@/lib/agreements'

async function requireStaffUser() {
  const user = await getUser()
  if (!user) throw new Error('You must be signed in')
  return user
}

async function getAppUrl(): Promise<string> {
  const configured = await getSetting('app.publicUrl')
  if (configured) return trimTrailingSlash(configured)
  const h = await headers()
  const host = h.get('x-forwarded-host') || h.get('host')
  const proto = h.get('x-forwarded-proto') || 'http'
  return `${proto}://${host}`
}

function message(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong'
}

async function laptopIdFor(agreementId: string): Promise<string | null> {
  const agreement = await prisma.laptopAgreement.findUnique({ where: { id: agreementId }, select: { laptopId: true } })
  return agreement?.laptopId ?? null
}

export async function requestAgreementAction(laptopId: string, alsoSendToKiosk: boolean) {
  try {
    const user = await requireStaffUser()
    const agreement = await requestAgreement(laptopId, user.username, await getAppUrl())
    if (alsoSendToKiosk) await sendToKiosk(agreement.id)
    revalidatePath(`/laptops/${laptopId}`)
    return { success: true }
  } catch (error) {
    console.error('requestAgreementAction failed:', error)
    return { error: message(error) }
  }
}

export async function sendToKioskAction(agreementId: string) {
  try {
    await requireStaffUser()
    await sendToKiosk(agreementId)
    const laptopId = await laptopIdFor(agreementId)
    if (laptopId) revalidatePath(`/laptops/${laptopId}`)
    return { success: true }
  } catch (error) {
    return { error: message(error) }
  }
}

export async function cancelAgreementAction(agreementId: string) {
  try {
    await requireStaffUser()
    await cancelAgreement(agreementId)
    const laptopId = await laptopIdFor(agreementId)
    if (laptopId) revalidatePath(`/laptops/${laptopId}`)
    return { success: true }
  } catch (error) {
    return { error: message(error) }
  }
}

export async function retryDeliveryAction(agreementId: string) {
  try {
    await requireStaffUser()
    const { errors } = await deliverAgreement(agreementId)
    const laptopId = await laptopIdFor(agreementId)
    if (laptopId) revalidatePath(`/laptops/${laptopId}`)
    return errors.length ? { error: errors.join(' | ') } : { success: true }
  } catch (error) {
    return { error: message(error) }
  }
}
