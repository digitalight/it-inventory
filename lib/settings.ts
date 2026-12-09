// lib/settings.ts
// Application settings stored in the database (AppSetting), with environment
// variable fallbacks. Secret values are encrypted with AES-256-GCM using
// SETTINGS_ENCRYPTION_KEY, so they are never stored in plain text.
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'crypto'
import { prisma } from '@/lib/prisma'

export type SettingKey =
  | 'app.publicUrl'
  | 'docuseal.baseUrl'
  | 'docuseal.publicUrl'
  | 'docuseal.apiKey'
  | 'docuseal.webhookSecret'
  | 'docuseal.templateId'
  | 'docuseal.signerRole'
  | 'm365.tenantId'
  | 'm365.clientId'
  | 'm365.clientSecret'
  | 'sharepoint.enabled'
  | 'sharepoint.siteUrl'
  | 'sharepoint.library'
  | 'sharepoint.folder'
  | 'mail.enabled'
  | 'mail.sender'
  | 'mail.bcc'
  | 'kiosk.tokenHash'

export interface SettingDefinition {
  key: SettingKey
  env?: string
  secret?: boolean
  default?: string
}

export const SETTING_DEFINITIONS: Record<SettingKey, SettingDefinition> = {
  'app.publicUrl': { key: 'app.publicUrl', env: 'APP_PUBLIC_URL' },
  'docuseal.baseUrl': { key: 'docuseal.baseUrl', env: 'DOCUSEAL_URL', default: 'http://localhost:3001' },
  'docuseal.publicUrl': { key: 'docuseal.publicUrl', env: 'DOCUSEAL_PUBLIC_URL' },
  'docuseal.apiKey': { key: 'docuseal.apiKey', env: 'DOCUSEAL_API_KEY', secret: true },
  'docuseal.webhookSecret': { key: 'docuseal.webhookSecret', env: 'DOCUSEAL_WEBHOOK_SECRET', secret: true },
  'docuseal.templateId': { key: 'docuseal.templateId', env: 'DOCUSEAL_TEMPLATE_ID' },
  'docuseal.signerRole': { key: 'docuseal.signerRole', env: 'DOCUSEAL_SIGNER_ROLE', default: 'First Party' },
  'm365.tenantId': { key: 'm365.tenantId', env: 'M365_TENANT_ID' },
  'm365.clientId': { key: 'm365.clientId', env: 'M365_CLIENT_ID' },
  'm365.clientSecret': { key: 'm365.clientSecret', env: 'M365_CLIENT_SECRET', secret: true },
  'sharepoint.enabled': { key: 'sharepoint.enabled', env: 'SHAREPOINT_ENABLED', default: 'false' },
  'sharepoint.siteUrl': { key: 'sharepoint.siteUrl', env: 'SHAREPOINT_SITE_URL' },
  'sharepoint.library': { key: 'sharepoint.library', env: 'SHAREPOINT_LIBRARY', default: 'Documents' },
  'sharepoint.folder': { key: 'sharepoint.folder', env: 'SHAREPOINT_FOLDER', default: 'Laptop Agreements/{year}' },
  'mail.enabled': { key: 'mail.enabled', env: 'MAIL_ENABLED', default: 'false' },
  'mail.sender': { key: 'mail.sender', env: 'MAIL_SENDER' },
  'mail.bcc': { key: 'mail.bcc', env: 'MAIL_BCC' },
  // SHA-256 hash of the kiosk token - the token itself is only shown once when generated
  'kiosk.tokenHash': { key: 'kiosk.tokenHash' },
}

// ---------- encryption ----------

export function isEncryptionConfigured(): boolean {
  return !!process.env.SETTINGS_ENCRYPTION_KEY && process.env.SETTINGS_ENCRYPTION_KEY.length >= 16
}

function getEncryptionKey(): Buffer {
  const raw = process.env.SETTINGS_ENCRYPTION_KEY
  if (!raw || raw.length < 16) {
    throw new Error('SETTINGS_ENCRYPTION_KEY (at least 16 characters) is required to store secret settings')
  }
  return createHash('sha256').update(raw).digest()
}

function encrypt(plain: string): string {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', getEncryptionKey(), iv)
  const ct = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()])
  const tag = cipher.getAuthTag()
  return `enc:v1:${iv.toString('base64')}:${tag.toString('base64')}:${ct.toString('base64')}`
}

function decrypt(stored: string): string {
  const [, , ivB64, tagB64, ctB64] = stored.split(':')
  const decipher = createDecipheriv('aes-256-gcm', getEncryptionKey(), Buffer.from(ivB64, 'base64'))
  decipher.setAuthTag(Buffer.from(tagB64, 'base64'))
  return Buffer.concat([decipher.update(Buffer.from(ctB64, 'base64')), decipher.final()]).toString('utf8')
}

// ---------- read / write ----------

/** Value from the database (decrypted), or null if not set there. */
async function getStored(key: SettingKey): Promise<string | null> {
  const row = await prisma.appSetting.findUnique({ where: { key } })
  if (!row || row.value === '') return null
  if (row.isSecret) {
    try {
      return decrypt(row.value)
    } catch (error) {
      console.error(`Could not decrypt setting ${key} (wrong SETTINGS_ENCRYPTION_KEY?)`, error)
      return null
    }
  }
  return row.value
}

/** Effective value: database value, else environment variable, else default, else ''. */
export async function getSetting(key: SettingKey): Promise<string> {
  const def = SETTING_DEFINITIONS[key]
  const stored = await getStored(key)
  if (stored !== null) return stored
  if (def.env && process.env[def.env]) return process.env[def.env] as string
  return def.default ?? ''
}

export async function getBooleanSetting(key: SettingKey): Promise<boolean> {
  return (await getSetting(key)).toLowerCase() === 'true'
}

export async function setSetting(key: SettingKey, value: string): Promise<void> {
  const def = SETTING_DEFINITIONS[key]
  if (value === '') {
    await prisma.appSetting.deleteMany({ where: { key } })
    return
  }
  const stored = def.secret ? encrypt(value) : value
  await prisma.appSetting.upsert({
    where: { key },
    create: { key, value: stored, isSecret: !!def.secret },
    update: { value: stored, isSecret: !!def.secret },
  })
}

export type SettingSource = 'database' | 'environment' | 'default' | 'unset'

/** For the settings UI: never returns secret values, only where the value comes from. */
export async function getSettingSource(key: SettingKey): Promise<SettingSource> {
  const def = SETTING_DEFINITIONS[key]
  if ((await getStored(key)) !== null) return 'database'
  if (def.env && process.env[def.env]) return 'environment'
  if (def.default !== undefined) return 'default'
  return 'unset'
}

// ---------- helpers ----------

export function trimTrailingSlash(url: string): string {
  return url.replace(/\/+$/, '')
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}
