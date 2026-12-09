'use client'

import { useEffect } from 'react'
import { Laptop } from 'lucide-react'

export function KioskIdle() {
  useEffect(() => {
    let cancelled = false

    const poll = async () => {
      try {
        const res = await fetch('/api/kiosk/next', { cache: 'no-store' })
        if (res.ok) {
          const data = (await res.json()) as { signingUrl: string | null }
          if (!cancelled && data.signingUrl) {
            window.location.href = data.signingUrl
            return
          }
        }
      } catch {
        // Network blip - just try again
      }
      if (!cancelled) setTimeout(poll, 3000)
    }

    poll()
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-gradient-to-br from-blue-700 to-indigo-900 p-8 text-center text-white">
      <Laptop className="h-24 w-24 opacity-90" />
      <h1 className="mt-8 text-5xl font-bold">Laptop collection</h1>
      <p className="mt-4 text-2xl text-blue-100">Please wait while IT Support prepares your agreement for signing.</p>
    </div>
  )
}
