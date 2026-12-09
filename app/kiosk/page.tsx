import { isKioskAuthorised } from '@/lib/kiosk'
import { KioskIdle } from './kiosk-idle'

export const dynamic = 'force-dynamic'

export default async function KioskPage() {
  if (!(await isKioskAuthorised())) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900 p-8 text-center text-white">
        <div>
          <h1 className="text-3xl font-bold">Signing kiosk not activated</h1>
          <p className="mt-4 text-gray-300">
            An administrator needs to open the kiosk activation link on this device
            (Settings &gt; Signing kiosk).
          </p>
        </div>
      </div>
    )
  }

  return <KioskIdle />
}
