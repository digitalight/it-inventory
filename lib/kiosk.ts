// lib/kiosk.ts
// The signing kiosk (a dedicated Surface Pro) is not a normal user. It is authorised with a
// long random token: opening /kiosk/activate?token=... stores it in an httpOnly cookie.
// Only a SHA-256 hash of the token is kept in the database, and it can be regenerated
// (which logs out the old kiosk) from Settings.
import { randomBytes, timingSafeEqual } from 'crypto'
import { cookies } from 'next/headers'
import { getSetting, hashToken, setSetting } from '@/lib/settings'

export const KIOSK_COOKIE = 'kiosk-session'

export async function verifyKioskToken(token: string | undefined | null): Promise<boolean> {
  if (!token) return false
  const expected = await getSetting('kiosk.tokenHash')
  if (!expected) return false
  const a = Buffer.from(hashToken(token))
  const b = Buffer.from(expected)
  return a.length === b.length && timingSafeEqual(a, b)
}

export async function isKioskAuthorised(): Promise<boolean> {
  const cookieStore = await cookies()
  return verifyKioskToken(cookieStore.get(KIOSK_COOKIE)?.value)
}

/** Creates a new kiosk token, replacing (and so revoking) any previous one. Shown once. */
export async function generateKioskToken(): Promise<string> {
  const token = randomBytes(32).toString('hex')
  await setSetting('kiosk.tokenHash', hashToken(token))
  return token
}
