import { requireAdmin } from '@/lib/auth-simple'
import {
  SETTING_DEFINITIONS,
  SettingKey,
  SettingSource,
  getSetting,
  getSettingSource,
  isEncryptionConfigured,
} from '@/lib/settings'
import { SettingsForm } from './settings-form'

export const dynamic = 'force-dynamic'

export default async function SettingsPage() {
  await requireAdmin()

  const keys = (Object.keys(SETTING_DEFINITIONS) as SettingKey[]).filter((k) => k !== 'kiosk.tokenHash')

  const values: Record<string, string> = {}
  const sources: Record<string, SettingSource> = {}
  for (const key of keys) {
    sources[key] = await getSettingSource(key)
    // Secret values are never sent to the browser
    values[key] = SETTING_DEFINITIONS[key].secret ? '' : await getSetting(key)
  }

  const kioskConfigured = (await getSettingSource('kiosk.tokenHash')) === 'database'

  return (
    <div className="p-6 space-y-6 max-w-4xl">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
        <p className="text-muted-foreground">
          Document signing (DocuSeal), Microsoft 365 delivery and the signing kiosk
        </p>
      </div>
      <SettingsForm
        values={values}
        sources={sources}
        encryptionConfigured={isEncryptionConfigured()}
        kioskConfigured={kioskConfigured}
      />
    </div>
  )
}
