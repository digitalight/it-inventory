// lib/docuseal.ts
// Minimal client for a self-hosted DocuSeal instance (https://www.docuseal.com/docs/api)
import { getSetting, trimTrailingSlash } from '@/lib/settings'

export interface DocuSealConfig {
  baseUrl: string
  publicUrl: string
  apiKey: string
  templateId: number
  signerRole: string
}

export async function getDocuSealConfig(): Promise<DocuSealConfig> {
  const baseUrl = trimTrailingSlash(await getSetting('docuseal.baseUrl'))
  const publicUrl = trimTrailingSlash((await getSetting('docuseal.publicUrl')) || baseUrl)
  const apiKey = await getSetting('docuseal.apiKey')
  const templateId = parseInt(await getSetting('docuseal.templateId'), 10)
  const signerRole = (await getSetting('docuseal.signerRole')) || 'First Party'

  if (!baseUrl) throw new Error('DocuSeal URL is not configured (Settings > DocuSeal)')
  if (!apiKey) throw new Error('DocuSeal API key is not configured (Settings > DocuSeal)')
  if (!Number.isInteger(templateId)) throw new Error('DocuSeal template ID is not configured (Settings > DocuSeal)')

  return { baseUrl, publicUrl, apiKey, templateId, signerRole }
}

async function request(config: DocuSealConfig, path: string, init: RequestInit = {}): Promise<Response> {
  const res = await fetch(`${config.baseUrl}/api${path}`, {
    ...init,
    headers: {
      'X-Auth-Token': config.apiKey,
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
    cache: 'no-store',
    signal: AbortSignal.timeout(20000),
  })
  if (!res.ok) {
    const text = await res.text().catch(() => '')
    throw new Error(`DocuSeal API ${init.method || 'GET'} ${path} failed: ${res.status} ${text.slice(0, 300)}`)
  }
  return res
}

export interface CreateSubmissionInput {
  signerName: string
  signerEmail: string
  externalId: string
  redirectUrl: string
  /** Values for template fields, keyed by field name, e.g. { 'Laptop Serial': 'ABC123' } */
  prefill: Record<string, string>
  metadata: Record<string, string>
}

export interface CreatedSubmission {
  submissionId: number
  signingUrl: string
}

/** Names of the fields defined in the configured template (best effort). */
async function getTemplateFieldNames(config: DocuSealConfig): Promise<string[] | null> {
  const res = await request(config, `/templates/${config.templateId}`)
  const template = (await res.json()) as { fields?: Array<{ name?: string }> }
  if (!Array.isArray(template.fields)) return null
  return Array.from(new Set(template.fields.map((f) => f.name).filter((n): n is string => !!n)))
}

/**
 * Creates a submission for one signer. The signer's emails are switched off because
 * signing happens in person on the kiosk - copies are sent by this app after completion.
 *
 * Values are pre-filled (and locked) only for fields that exist in the template, matched
 * case-insensitively by name, so a template that omits e.g. "Device Name" still works.
 */
export async function createSubmission(input: CreateSubmissionInput): Promise<CreatedSubmission> {
  const config = await getDocuSealConfig()

  const templateFields = await getTemplateFieldNames(config)
  const fields: Array<{ name: string; default_value: string; readonly: boolean }> = []
  if (templateFields) {
    for (const [name, value] of Object.entries(input.prefill)) {
      if (!value) continue
      const match = templateFields.find((f) => f.toLowerCase() === name.toLowerCase())
      if (match) fields.push({ name: match, default_value: value, readonly: true })
    }
  }

  const res = await request(config, '/submissions', {
    method: 'POST',
    body: JSON.stringify({
      template_id: config.templateId,
      send_email: false,
      submitters: [
        {
          role: config.signerRole,
          name: input.signerName,
          email: input.signerEmail,
          external_id: input.externalId,
          completed_redirect_url: input.redirectUrl,
          send_email: false,
          metadata: input.metadata,
          ...(fields.length ? { fields } : {}),
        },
      ],
    }),
  })

  // The create endpoint returns an array of submitters
  const submitters = (await res.json()) as Array<{ submission_id: number; slug: string }>
  const submitter = Array.isArray(submitters) ? submitters[0] : undefined
  if (!submitter?.slug || !submitter.submission_id) {
    throw new Error('Unexpected response from DocuSeal when creating the submission')
  }

  return {
    submissionId: submitter.submission_id,
    signingUrl: `${config.publicUrl}/s/${submitter.slug}`,
  }
}

export interface DocuSealDocument {
  name: string
  url: string
}

export interface SubmissionDetails {
  id: number
  status: string
  completedAt: string | null
  documents: DocuSealDocument[]
  auditLogUrl: string | null
}

export async function getSubmission(submissionId: number): Promise<SubmissionDetails> {
  const config = await getDocuSealConfig()
  const res = await request(config, `/submissions/${submissionId}`)
  const data = await res.json()

  // The documents list can be empty at the top level - fall back to the submitters' documents
  let documents: DocuSealDocument[] = Array.isArray(data.documents) ? data.documents : []
  if (documents.length === 0 && Array.isArray(data.submitters)) {
    documents = data.submitters.flatMap((s: { documents?: DocuSealDocument[] }) => s.documents || [])
  }

  return {
    id: data.id,
    status: data.status,
    completedAt: data.completed_at ?? null,
    documents,
    auditLogUrl: data.audit_log_url ?? null,
  }
}

/**
 * Downloads a file from DocuSeal. DocuSeal may return URLs built from its own public
 * hostname, which this server may not be able to reach, so only the path and query are
 * kept and they are always requested from the configured internal base URL.
 */
export async function downloadFile(url: string): Promise<Buffer> {
  const config = await getDocuSealConfig()
  const parsed = new URL(url, config.baseUrl)
  const target = `${config.baseUrl}${parsed.pathname}${parsed.search}`
  const res = await fetch(target, {
    headers: { 'X-Auth-Token': config.apiKey },
    cache: 'no-store',
    signal: AbortSignal.timeout(60000),
  })
  if (!res.ok) {
    throw new Error(`Downloading signed document from DocuSeal failed: ${res.status}`)
  }
  return Buffer.from(await res.arrayBuffer())
}

export async function archiveSubmission(submissionId: number): Promise<void> {
  const config = await getDocuSealConfig()
  await request(config, `/submissions/${submissionId}`, { method: 'DELETE' })
}

export async function testConnection(): Promise<string> {
  const config = await getDocuSealConfig()
  const res = await request(config, `/templates/${config.templateId}`)
  const template = (await res.json()) as { name?: string; fields?: Array<{ name?: string }> }
  const names = Array.isArray(template.fields)
    ? Array.from(new Set(template.fields.map((f) => f.name).filter(Boolean)))
    : []
  return `Connected. Template "${template.name}" found${names.length ? ` with fields: ${names.join(', ')}` : ''}.`
}
