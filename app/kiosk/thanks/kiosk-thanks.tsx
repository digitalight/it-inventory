'use client'

import { useEffect } from 'react'
import { CheckCircle2 } from 'lucide-react'

export function KioskThanks({ agreementId }: { agreementId: string | null }) {
  useEffect(() => {
    if (agreementId) {
      fetch('/api/kiosk/done', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: agreementId }),
      }).catch(() => undefined)
    }
    const timer = setTimeout(() => {
      window.location.href = '/kiosk'
    }, 8000)
    return () => clearTimeout(timer)
  }, [agreementId])

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-gradient-to-br from-green-600 to-emerald-800 p-8 text-center text-white">
      <CheckCircle2 className="h-28 w-28" />
      <h1 className="mt-8 text-5xl font-bold">Thank you</h1>
      <p className="mt-4 text-2xl text-green-100">
        Your agreement is signed. A copy will be emailed to you.
      </p>
    </div>
  )
}
