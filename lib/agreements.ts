// lib/agreements.ts
// Laptop agreement + acceptable use policy signing workflow (DocuSeal, SharePoint, email)
import { mkdir, readFile, writeFile } from 'fs/promises'
import { join, basename } from 'path'
import { prisma } from '@/lib/prisma'
import { createSubmission, downloadFile, getSubmission } from '@/lib/docuseal'
import { sendMail, sanitizeName, uploadToSharePoint } from '@/lib/graph'
import { getBooleanSetting, getSetting, trimTrailingSlash } from '@/lib/settings'

export interface StoredDocument {
  name: string
  fileName: string
}

export function agreementDir(agreementId: string): string {
  return join(process.cwd(), 'uploads', 'agreements', agreementId)
}

export function parseDocuments(json: string | null): StoredDocument[] {
  if (!json) return []
  try {
    return JSON.parse(json) as StoredDocument[]
  } catch {
    return []
  }
}

/** Absolute path of a stored document, guarding against path traversal. */
export function documentPath(agreementId: string, fileName: string): string {
  return join(agreementDir(agreementId), basename(fileName))
}

// ---------- creating a request ----------

export async function requestAgreement(laptopId: string, requestedBy: string, appUrl: string) {
  const laptop = await prisma.laptop.findUnique({ where: { id: laptopId }, include: { assignedTo: true } })
  if (!laptop) throw new Error('Laptop not found')
  if (!laptop.assignedTo) throw new Error('Assign the laptop to a member of staff before requesting signatures')

  const staff = laptop.assignedTo

  // Only one open request per laptop/staff pair
  const existing = await prisma.laptopAgreement.findFirst({
    where: { laptopId, staffId: staff.id, status: 'Pending' },
  })
  if (existing) {
    throw new Error('There is already a pending signing request for this laptop. Cancel it first to create a new one.')
  }

  // Create the row first so its id can be used in the redirect URL and as external id
  const agreement = await prisma.laptopAgreement.create({
    data: {
      laptopId,
      staffId: staff.id,
      staffFirstname: staff.firstname,
      staffLastname: staff.lastname,
      staffEmail: staff.email,
      requestedBy,
    },
  })

  try {
    const issueDate = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' })
    const created = await createSubmission({
      signerName: `${staff.firstname} ${staff.lastname}`.trim(),
      signerEmail: staff.email,
      externalId: agreement.id,
      redirectUrl: `${appUrl}/kiosk/thanks?a=${agreement.id}`,
      // Pre-filled (read-only) into template fields with these names, if the template has them
      prefill: {
        'Staff Name': `${staff.firstname} ${staff.lastname}`.trim(),
        'Staff Email': staff.email,
        Department: staff.department || '',
        'Laptop Make': laptop.make,
        'Laptop Model': laptop.model,
        'Serial Number': laptop.serialNumber,
        'Device Name': laptop.deviceName || '',
        'Issue Date': issueDate,
      },
      metadata: { agreementId: agreement.id, laptopId: laptop.id, staffId: staff.id },
    })

    return await prisma.laptopAgreement.update({
      where: { id: agreement.id },
      data: { docusealSubmissionId: created.submissionId, signingUrl: created.signingUrl },
    })
  } catch (error) {
    // Don't leave a half-created request behind
    await prisma.laptopAgreement.delete({ where: { id: agreement.id } }).catch(() => undefined)
    throw error
  }
}

// ---------- completion ----------

/**
 * Called by the DocuSeal webhook. The webhook body is only used to find the submission -
 * the status and documents are always re-fetched from DocuSeal using the API key.
 */
export async function handleSubmissionCompleted(submissionId: number): Promise<'processed' | 'ignored'> {
  const agreement = await prisma.laptopAgreement.findFirst({ where: { docusealSubmissionId: submissionId } })
  if (!agreement) return 'ignored' // not one of ours

  if (agreement.status === 'Signed') {
    // Webhook retry - just make sure any failed deliveries are finished
    await deliverAgreement(agreement.id)
    return 'processed'
  }
  if (agreement.status === 'Cancelled') return 'ignored'

  const submission = await getSubmission(submissionId)
  if (submission.status !== 'completed') return 'ignored'
  if (submission.documents.length === 0) throw new Error('DocuSeal reported the submission complete but returned no documents')

  const dir = agreementDir(agreement.id)
  await mkdir(dir, { recursive: true })

  const stored: StoredDocument[] = []
  const used = new Set<string>()
  for (const doc of submission.documents) {
    let base = sanitizeName(doc.name || 'document') || 'document'
    if (used.has(base.toLowerCase())) base = `${base}-${used.size + 1}`
    used.add(base.toLowerCase())
    const fileName = `${base}.pdf`
    await writeFile(join(dir, fileName), await downloadFile(doc.url))
    stored.push({ name: doc.name, fileName })
  }

  // Keep DocuSeal's audit trail alongside the signed documents when available
  if (submission.auditLogUrl) {
    try {
      await writeFile(join(dir, 'audit-log.pdf'), await downloadFile(submission.auditLogUrl))
      stored.push({ name: 'Audit log', fileName: 'audit-log.pdf' })
    } catch (error) {
      console.error('Could not download DocuSeal audit log:', error)
    }
  }

  await prisma.laptopAgreement.update({
    where: { id: agreement.id },
    data: {
      status: 'Signed',
      signedAt: submission.completedAt ? new Date(submission.completedAt) : new Date(),
      documentsJson: JSON.stringify(stored),
      queuedForKioskAt: null,
      lastError: null,
    },
  })

  await deliverAgreement(agreement.id)
  return 'processed'
}

// ---------- delivery (SharePoint + email) ----------

/**
 * Sends the signed documents to SharePoint and the member of staff. Each step is only
 * attempted if it has not already succeeded, so this is safe to call again as a retry.
 */
export async function deliverAgreement(agreementId: string): Promise<{ errors: string[] }> {
  const agreement = await prisma.laptopAgreement.findUnique({
    where: { id: agreementId },
    include: { laptop: true },
  })
  if (!agreement || agreement.status !== 'Signed') return { errors: [] }

  const documents = parseDocuments(agreement.documentsJson)
  const errors: string[] = []
  const datePart = (agreement.signedAt || new Date()).toISOString().slice(0, 10)

  // 1) SharePoint
  if ((await getBooleanSetting('sharepoint.enabled')) && !agreement.sharepointUploadedAt) {
    try {
      const folderTemplate = (await getSetting('sharepoint.folder')) || 'Laptop Agreements/{year}'
      const folder = folderTemplate.replace('{year}', String(new Date(agreement.signedAt || Date.now()).getFullYear()))
      let firstUrl = ''
      for (const doc of documents) {
        const content = await readFile(documentPath(agreement.id, doc.fileName))
        const remoteName = `${agreement.staffLastname}, ${agreement.staffFirstname} - ${datePart} - ${doc.name}.pdf`
        const url = await uploadToSharePoint(folder, remoteName, content)
        if (!firstUrl) firstUrl = url
      }
      await prisma.laptopAgreement.update({
        where: { id: agreement.id },
        data: { sharepointUploadedAt: new Date(), sharepointUrl: firstUrl || null },
      })
    } catch (error) {
      console.error('SharePoint upload failed:', error)
      errors.push(`SharePoint: ${error instanceof Error ? error.message : String(error)}`)
    }
  }

  // 2) Email a copy to the member of staff
  if ((await getBooleanSetting('mail.enabled')) && !agreement.emailSentAt) {
    try {
      const attachments = []
      for (const doc of documents) {
        // The audit log is for IT's records, not for the member of staff
        if (doc.fileName === 'audit-log.pdf') continue
        attachments.push({
          name: `${sanitizeName(doc.name)}.pdf`,
          content: await readFile(documentPath(agreement.id, doc.fileName)),
          contentType: 'application/pdf',
        })
      }
      const bcc = (await getSetting('mail.bcc'))
        .split(/[;,]/)
        .map((s) => s.trim())
        .filter(Boolean)

      await sendMail({
        to: agreement.staffEmail,
        bcc,
        subject: 'Your signed laptop agreement and acceptable use policy',
        html: `<p>Hello ${escapeHtml(agreement.staffFirstname)},</p>
<p>Thank you for collecting your laptop (${escapeHtml(agreement.laptop.make)} ${escapeHtml(agreement.laptop.model)}, serial ${escapeHtml(agreement.laptop.serialNumber)}).
Attached are your signed copies of the laptop agreement and the acceptable use policy for your records.</p>
<p>Kind regards,<br/>IT Support</p>`,
        attachments,
      })
      await prisma.laptopAgreement.update({ where: { id: agreement.id }, data: { emailSentAt: new Date() } })
    } catch (error) {
      console.error('Email delivery failed:', error)
      errors.push(`Email: ${error instanceof Error ? error.message : String(error)}`)
    }
  }

  await prisma.laptopAgreement.update({
    where: { id: agreement.id },
    data: { lastError: errors.length ? errors.join(' | ').slice(0, 1000) : null },
  })

  return { errors }
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

// ---------- kiosk queue ----------

export async function sendToKiosk(agreementId: string) {
  const agreement = await prisma.laptopAgreement.findUnique({ where: { id: agreementId } })
  if (!agreement || agreement.status !== 'Pending') throw new Error('Only pending requests can be sent to the kiosk')
  // Only one agreement is shown on the kiosk at a time
  await prisma.laptopAgreement.updateMany({ where: { queuedForKioskAt: { not: null } }, data: { queuedForKioskAt: null } })
  return prisma.laptopAgreement.update({ where: { id: agreementId }, data: { queuedForKioskAt: new Date() } })
}

export async function getNextKioskAgreement() {
  const next = await prisma.laptopAgreement.findFirst({
    where: { status: 'Pending', queuedForKioskAt: { not: null }, signingUrl: { not: null } },
    orderBy: { queuedForKioskAt: 'desc' },
    select: { id: true, signingUrl: true },
  })
  if (!next?.signingUrl) return next

  // The stored URL has the DocuSeal host from when the request was created (possibly
  // localhost), so rebuild it from the currently configured kiosk-facing URL.
  const publicUrl = trimTrailingSlash((await getSetting('docuseal.publicUrl')) || '')
  if (!publicUrl) return next
  const stored = new URL(next.signingUrl)
  return { ...next, signingUrl: `${publicUrl}${stored.pathname}${stored.search}` }
}

export async function cancelAgreement(agreementId: string) {
  return prisma.laptopAgreement.updateMany({
    where: { id: agreementId, status: 'Pending' },
    data: { status: 'Cancelled', queuedForKioskAt: null },
  })
}
