'use server'

import { revalidatePath } from 'next/cache'
import { requireAdmin } from '@/lib/auth-simple'
import {
  SETTING_DEFINITIONS,
  SettingKey,
  isEncryptionConfigured,
  setSetting,
} from '@/lib/settings'
import { generateKioskToken } from '@/lib/kiosk'
import { testConnection as testDocuSeal } from '@/lib/docuseal'
import { testMail, testSharePoint } from '@/lib/graph'

// Settings that can be edited from the form (the kiosk token hash is managed separately)
const EDITABLE: SettingKey[] = (Object.keys(SETTING_DEFINITIONS) as SettingKey[]).filter(
  (key) => key !== 'kiosk.tokenHash'
)

export async function saveSettings(formData: FormData): Promise<{ success?: true; error?: string }> {
  await requireAdmin()

  try {
    for (const key of EDITABLE) {
      const def = SETTING_DEFINITIONS[key]
      const raw = formData.get(key)

      if (def.default === 'false') {
        // Checkbox settings: unchecked boxes are missing from the form data
        await setSetting(key, raw === 'on' ? 'true' : 'false')
        continue
      }

      if (typeof raw !== 'string') continue
      const value = raw.trim()

      if (def.secret) {
        // Blank = keep the current value, explicit clear checkbox = remove it
        if (formData.get(`${key}.clear`) === 'on') {
          await setSetting(key, '')
        } else if (value) {
          if (!isEncryptionConfigured()) {
            return {
              error: 'Set SETTINGS_ENCRYPTION_KEY (16+ characters) in the server environment before saving secrets, or supply them as environment variables instead.',
            }
          }
          await setSetting(key, value)
        }
        continue
      }

      await setSetting(key, value)
    }
    revalidatePath('/admin/settings')
    return { success: true }
  } catch (error) {
    console.error('Saving settings failed:', error)
    return { error: error instanceof Error ? error.message : 'Failed to save settings' }
  }
}

type TestResult = { ok: boolean; message: string }

async function runTest(fn: () => Promise<string>): Promise<TestResult> {
  await requireAdmin()
  try {
    return { ok: true, message: await fn() }
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : String(error) }
  }
}

export async function testDocuSealAction(): Promise<TestResult> {
  return runTest(testDocuSeal)
}

export async function testSharePointAction(): Promise<TestResult> {
  return runTest(testSharePoint)
}

export async function testMailAction(): Promise<TestResult> {
  return runTest(testMail)
}

/** Generates a new kiosk token. The token (and activation link) is only ever returned here. */
export async function generateKioskTokenAction(): Promise<{ token?: string; error?: string }> {
  await requireAdmin()
  try {
    const token = await generateKioskToken()
    revalidatePath('/admin/settings')
    return { token }
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'Failed to generate token' }
  }
}
