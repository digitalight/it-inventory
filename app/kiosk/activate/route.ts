import { NextRequest, NextResponse } from 'next/server'
import { KIOSK_COOKIE, verifyKioskToken } from '@/lib/kiosk'

// Open https://<inventory>/kiosk/activate?token=... once on the kiosk device
export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get('token')
  if (!(await verifyKioskToken(token))) {
    return new NextResponse('Invalid or expired kiosk token', { status: 403 })
  }

  const secure = (request.headers.get('x-forwarded-proto') || request.nextUrl.protocol.replace(':', '')) === 'https'
  const response = new NextResponse(null, { status: 302, headers: { Location: '/kiosk' } })
  response.cookies.set(KIOSK_COOKIE, token as string, {
    httpOnly: true,
    sameSite: 'lax',
    secure,
    path: '/',
    maxAge: 60 * 60 * 24 * 365,
  })
  return response
}
