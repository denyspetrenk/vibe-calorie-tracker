/** Minimal, robust CSV parser (RFC 4180-ish) with delimiter auto-detection. */

function detectDelimiter(text: string): string {
  const firstLine = text.split(/\r?\n/, 1)[0] || ''
  const counts: Record<string, number> = { ',': 0, ';': 0, '\t': 0 }
  let inQuotes = false
  for (const ch of firstLine) {
    if (ch === '"') inQuotes = !inQuotes
    else if (!inQuotes && ch in counts) counts[ch] = (counts[ch] ?? 0) + 1
  }
  const best = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]
  return best && best[1] > 0 ? best[0] : ','
}

export function parseCsv(input: string): string[][] {
  let text = String(input || '')
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1)
  const delim = detectDelimiter(text)
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let inQuotes = false
  let i = 0

  const endField = () => { row.push(field); field = '' }
  const endRow = () => {
    endField()
    if (row.some((c) => c.trim() !== '')) rows.push(row)
    row = []
  }

  while (i < text.length) {
    const ch = text[i]
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') { field += '"'; i += 2; continue }
        inQuotes = false
        i++
        continue
      }
      field += ch
      i++
      continue
    }
    if (ch === '"' && field === '') { inQuotes = true; i++; continue }
    if (ch === delim) { endField(); i++; continue }
    if (ch === '\r') { if (text[i + 1] === '\n') i++; endRow(); i++; continue }
    if (ch === '\n') { endRow(); i++; continue }
    field += ch
    i++
  }
  if (field !== '' || row.length) endRow()
  return rows
}

export function csvEscape(value: unknown): string {
  const s = value === null || value === undefined ? '' : String(value)
  if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`
  return s
}

export function toCsv(rows: Array<Array<unknown>>): string {
  return '\uFEFF' + rows.map((r) => r.map(csvEscape).join(',')).join('\r\n') + '\r\n'
}

export function normHeader(h: string): string {
  return String(h || '')
    .replace(/^\uFEFF/, '')
    .toLowerCase()
    .replace(/[µμ]/g, 'µ')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/[^a-z0-9µ]+/g, ' ')
    .trim()
}

export function parseNumberCell(raw: unknown): number {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : 0
  const s = String(raw ?? '').trim()
  if (!s) return 0
  const cleaned = s.replace(/,/g, '').replace(/[<>≈~]/g, '')
  const direct = Number(cleaned)
  if (Number.isFinite(direct)) return direct
  const m = cleaned.match(/-?\d+(\.\d+)?/)
  return m ? Number(m[0]) : 0
}
