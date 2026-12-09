import { isKioskAuthorised } from '@/lib/kiosk'
import { KioskThanks } from './kiosk-thanks'

export const dynamic = 'force-dynamic'

export default async function KioskThanksPage({
  searchParams,
}: {
  searchParams: Promise<{ a?: string }>
}) {
  const { a } = await searchParams
  const authorised = await isKioskAuthorised()
  return <KioskThanks agreementId={authorised ? a ?? null : null} />
}
