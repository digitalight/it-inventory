import { NextRequest, NextResponse } from 'next/server'
import { readFile } from 'fs/promises'
import { getUser } from '@/lib/auth-simple'
import { prisma } from '@/lib/prisma'
import { documentPath, parseDocuments } from '@/lib/agreements'

export async function GET(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const user = await getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { id } = await context.params
  const fileName = request.nextUrl.searchParams.get('file')

  const agreement = await prisma.laptopAgreement.findUnique({ where: { id } })
  if (!agreement) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  // Only files recorded against this agreement can be downloaded
  const doc = parseDocuments(agreement.documentsJson).find((d) => d.fileName === fileName)
  if (!doc) return NextResponse.json({ error: 'File not found' }, { status: 404 })

  try {
    const buffer = await readFile(documentPath(id, doc.fileName))
    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${doc.fileName.replace(/"/g, '')}"`,
      },
    })
  } catch {
    return NextResponse.json({ error: 'File missing on disk' }, { status: 404 })
  }
}
