// lib/csv.ts
// Minimal RFC 4180 CSV helpers shared by the import and export routines

/** Parses CSV text into rows of cells. Handles quoted cells, escaped quotes, CRLF and a leading BOM. */
export function parseCSV(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let inQuotes = false

  const src = text.replace(/^﻿/, '')
  for (let i = 0; i < src.length; i++) {
    const char = src[i]
    if (inQuotes) {
      if (char === '"') {
        if (src[i + 1] === '"') {
          cell += '"'
          i++
        } else {
          inQuotes = false
        }
      } else {
        cell += char
      }
    } else if (char === '"') {
      inQuotes = true
    } else if (char === ',') {
      row.push(cell.trim())
      cell = ''
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && src[i + 1] === '\n') i++
      row.push(cell.trim())
      cell = ''
      rows.push(row)
      row = []
    } else {
      cell += char
    }
  }
  row.push(cell.trim())
  rows.push(row)

  // Drop blank lines
  return rows.filter((r) => r.some((c) => c !== ''))
}

function escapeCell(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value
}

/** Builds CSV text (CRLF line endings, UTF-8 BOM so Excel reads accents correctly). */
export function toCSV(headers: string[], rows: string[][]): string {
  const lines = [headers, ...rows].map((r) => r.map(escapeCell).join(','))
  return '﻿' + lines.join('\r\n') + '\r\n'
}

export function csvResponse(filename: string, body: string): Response {
  return new Response(body, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Cache-Control': 'no-store',
    },
  })
}
