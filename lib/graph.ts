// lib/graph.ts
// Microsoft Graph helpers (app-only / client credentials) used for:
//   - uploading signed agreements to a SharePoint document library
//   - emailing signed copies to staff
import { getSetting, trimTrailingSlash } from '@/lib/settings'

const GRAPH = 'https://graph.microsoft.com/v1.0'

let cachedToken: { token: string; expiresAt: number; key: string } | null = null
const siteCache = new Map<string, { siteId: string; driveId: string }>()

async function getAccessToken(): Promise<string> {
  const tenantId = await getSetting('m365.tenantId')
  const clientId = await getSetting('m365.clientId')
  const clientSecret = await getSetting('m365.clientSecret')

  if (!tenantId || !clientId || !clientSecret) {
    throw new Error('Microsoft 365 app registration is not configured (Settings > Microsoft 365)')
  }

  const cacheKey = `${tenantId}:${clientId}`
  if (cachedToken && cachedToken.key === cacheKey && cachedToken.expiresAt > Date.now() + 60_000) {
    return cachedToken.token
  }

  const res = await fetch(`https://login.microsoftonline.com/${encodeURIComponent(tenantId)}/oauth2/v2.0/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      scope: 'https://graph.microsoft.com/.default',
      grant_type: 'client_credentials',
    }),
    cache: 'no-store',
    signal: AbortSignal.timeout(20000),
  })

  if (!res.ok) {
    const text = await res.text().catch(() => '')
    throw new Error(`Microsoft sign-in failed: ${res.status} ${text.slice(0, 300)}`)
  }

  const data = (await res.json()) as { access_token: string; expires_in: number }
  cachedToken = { token: data.access_token, expiresAt: Date.now() + data.expires_in * 1000, key: cacheKey }
  return data.access_token
}

async function graphFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const token = await getAccessToken()
  const res = await fetch(path.startsWith('http') ? path : `${GRAPH}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(init.headers || {}),
    },
    cache: 'no-store',
    signal: AbortSignal.timeout(60000),
  })
  if (!res.ok) {
    const text = await res.text().catch(() => '')
    throw new Error(`Microsoft Graph ${init.method || 'GET'} failed: ${res.status} ${text.slice(0, 400)}`)
  }
  return res
}

// ---------- SharePoint ----------

async function resolveDrive(): Promise<{ siteId: string; driveId: string }> {
  const siteUrl = trimTrailingSlash(await getSetting('sharepoint.siteUrl'))
  const library = (await getSetting('sharepoint.library')) || 'Documents'
  if (!siteUrl) throw new Error('SharePoint site URL is not configured (Settings > SharePoint)')

  const cacheKey = `${siteUrl}|${library}`
  const cached = siteCache.get(cacheKey)
  if (cached) return cached

  const url = new URL(siteUrl)
  const sitePath = url.pathname === '/' ? '' : url.pathname
  const siteRes = await graphFetch(`/sites/${url.hostname}:${sitePath}`)
  const site = (await siteRes.json()) as { id: string }

  const drivesRes = await graphFetch(`/sites/${site.id}/drives?$select=id,name`)
  const drives = ((await drivesRes.json()) as { value: Array<{ id: string; name: string }> }).value
  const drive = drives.find((d) => d.name.toLowerCase() === library.toLowerCase())
  if (!drive) {
    throw new Error(
      `Document library "${library}" not found on ${siteUrl}. Found: ${drives.map((d) => d.name).join(', ') || 'none'}`
    )
  }

  const resolved = { siteId: site.id, driveId: drive.id }
  siteCache.set(cacheKey, resolved)
  return resolved
}

/** Removes characters SharePoint does not allow in file and folder names. */
export function sanitizeName(name: string): string {
  return name
    .replace(/[\\/:*?"<>|#%~&{}]/g, '_')
    .replace(/\s+/g, ' ')
    .replace(/^\.+/, '')
    .trim()
    .slice(0, 120)
}

function encodePath(path: string): string {
  return path
    .split('/')
    .filter(Boolean)
    .map((segment) => encodeURIComponent(segment))
    .join('/')
}

const SIMPLE_UPLOAD_LIMIT = 3_900_000

/** Uploads a file into the configured library/folder and returns its web URL. */
export async function uploadToSharePoint(folderPath: string, fileName: string, content: Buffer): Promise<string> {
  const { driveId } = await resolveDrive()
  const safeFolder = folderPath
    .split('/')
    .map(sanitizeName)
    .filter(Boolean)
    .join('/')
  const itemPath = encodePath(`${safeFolder}/${sanitizeName(fileName)}`)
  const conflict = '@microsoft.graph.conflictBehavior=rename'

  if (content.length <= SIMPLE_UPLOAD_LIMIT) {
    const res = await graphFetch(`/drives/${driveId}/root:/${itemPath}:/content?${conflict}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/pdf' },
      body: new Uint8Array(content),
    })
    const item = (await res.json()) as { webUrl: string }
    return item.webUrl
  }

  // Larger files use an upload session, sent in 3.2MB chunks (must be a multiple of 320KiB)
  const sessionRes = await graphFetch(`/drives/${driveId}/root:/${itemPath}:/createUploadSession`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ item: { '@microsoft.graph.conflictBehavior': 'rename' } }),
  })
  const { uploadUrl } = (await sessionRes.json()) as { uploadUrl: string }
  const chunkSize = 320 * 1024 * 10
  let webUrl = ''
  for (let start = 0; start < content.length; start += chunkSize) {
    const end = Math.min(start + chunkSize, content.length)
    const res = await fetch(uploadUrl, {
      method: 'PUT',
      headers: {
        'Content-Length': String(end - start),
        'Content-Range': `bytes ${start}-${end - 1}/${content.length}`,
      },
      body: new Uint8Array(content.subarray(start, end)),
      signal: AbortSignal.timeout(120000),
    })
    if (!res.ok && res.status !== 202) {
      throw new Error(`SharePoint chunk upload failed: ${res.status}`)
    }
    if (res.status === 200 || res.status === 201) {
      webUrl = ((await res.json()) as { webUrl: string }).webUrl
    }
  }
  return webUrl
}

export async function testSharePoint(): Promise<string> {
  const { driveId } = await resolveDrive()
  const library = (await getSetting('sharepoint.library')) || 'Documents'
  return `Connected. Library "${library}" found (drive ${driveId.slice(0, 12)}...).`
}

// ---------- Mail ----------

export interface MailAttachment {
  name: string
  content: Buffer
  contentType: string
}

const MAX_ATTACHMENT_BYTES = 3_000_000

export async function sendMail(options: {
  to: string
  bcc?: string[]
  subject: string
  html: string
  attachments: MailAttachment[]
}): Promise<void> {
  const sender = await getSetting('mail.sender')
  if (!sender) throw new Error('Mail sender mailbox is not configured (Settings > Email)')

  const total = options.attachments.reduce((sum, a) => sum + a.content.length, 0)
  if (total > MAX_ATTACHMENT_BYTES) {
    throw new Error(`Signed documents are ${(total / 1_000_000).toFixed(1)}MB - too large to attach to one email`)
  }

  await graphFetch(`/users/${encodeURIComponent(sender)}/sendMail`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message: {
        subject: options.subject,
        body: { contentType: 'HTML', content: options.html },
        toRecipients: [{ emailAddress: { address: options.to } }],
        bccRecipients: (options.bcc || []).map((address) => ({ emailAddress: { address } })),
        attachments: options.attachments.map((a) => ({
          '@odata.type': '#microsoft.graph.fileAttachment',
          name: a.name,
          contentType: a.contentType,
          contentBytes: a.content.toString('base64'),
        })),
      },
      saveToSentItems: true,
    }),
  })
}

/** Checks the sender mailbox is reachable without sending anything. */
export async function testMail(): Promise<string> {
  const sender = await getSetting('mail.sender')
  if (!sender) throw new Error('Mail sender mailbox is not configured (Settings > Email)')
  const res = await graphFetch(`/users/${encodeURIComponent(sender)}?$select=displayName,mail`)
  const user = (await res.json()) as { displayName?: string; mail?: string }
  return `Mailbox found: ${user.displayName || user.mail || sender}. (Sending permission is checked when a real agreement is delivered.)`
}
