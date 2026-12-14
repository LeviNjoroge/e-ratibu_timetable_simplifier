import type { PageText, Session, Timetable, UnitEntry } from './types'
import { extractPage, newState, type RawEntry } from './grid'
import { readPdfText, type PdfJsLike } from './pdfText'

export * from './types'
export { parseCell, searchKey } from './codes'
export { parseSlot, parseSlotRow, parseDayDate, parseWeekday } from './time'

async function hash(data: Uint8Array): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', data.slice())
  return [...new Uint8Array(buf)].slice(0, 8).map((b) => b.toString(16).padStart(2, '0')).join('')
}

function titleCase(s: string) {
  return s.toLowerCase().replace(/\b([a-z])/g, (m) => m.toUpperCase()).replace(/\b(Of|And|The|For)\b/g, (m) => m.toLowerCase())
}

function describe(pages: PageText[]) {
  const first = pages[0]?.items.filter((i) => !i.vertical) ?? []
  const big = first.filter((i) => i.h >= 14).sort((a, b) => b.y - a.y)
  const lines = big.map((i) => i.str)
  const all = first.map((i) => i.str).join(' ').toUpperCase()
  const institution = big.slice().sort((a, b) => b.h - a.h)[0]?.str
  const heading = lines.find((l) => /TIME ?TABLE/i.test(l)) ?? lines[lines.length - 1] ?? 'Timetable'
  const extra = lines.filter((l) => l !== institution && l !== heading)
  const kind: Timetable['kind'] = /EXAM/.test(all) ? 'exam' : 'class'
  const status: Timetable['status'] = /\bDRAFT\b/.test(all) ? 'draft' : /\bFINAL\b/.test(all) ? 'final' : 'unknown'
  return {
    institution: institution ? titleCase(institution) : undefined,
    title: titleCase(heading.split(';')[0].trim()),
    subtitle: titleCase([...extra, ...heading.split(';').slice(1)].map((x) => x.trim()).filter(Boolean).join(' · ')) || undefined,
    kind,
    status,
  }
}

const sortKey = (s: Session) => (s.date || `w${s.day}`) + s.start

export function buildUnits(entries: RawEntry[]): UnitEntry[] {
  const byUnit = new Map<string, Map<string, Session>>()
  for (const e of entries) {
    if (!e.date && !e.day) continue
    const key = [e.date ?? `d${e.day}`, e.start, e.end, e.online ? 'o' : '', e.note ?? '', e.tags.join(',')].join('|')
    if (!byUnit.has(e.unit)) byUnit.set(e.unit, new Map())
    const m = byUnit.get(e.unit)!
    let s = m.get(key)
    if (!s) {
      s = { unit: e.unit, date: e.date ?? '', ...(e.date ? {} : { day: e.day }), start: e.start, end: e.end, rooms: [], tags: [], with: [], online: e.online || undefined, note: e.note }
      m.set(key, s)
    }
    if (e.room && !s.rooms.includes(e.room)) s.rooms.push(e.room)
    if (e.venue) {
      const v = e.venue
      s.venue = s.venue && !s.venue.split(' · ').includes(v) ? `${s.venue} · ${v}` : v
    }
    for (const t of e.tags) if (!s.tags.includes(t)) s.tags.push(t)
    for (const w of e.with) if (!s.with.includes(w)) s.with.push(w)
  }
  const units: UnitEntry[] = []
  for (const [code, m] of byUnit) {
    const sessions = [...m.values()].sort((a, b) => sortKey(a).localeCompare(sortKey(b)))
    for (const s of sessions) s.rooms.sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
    // a weekly class meeting more than once a week is normal, not a choice between sittings
    const weekly = sessions.every((s) => !s.date)
    const slots = new Set(sessions.map(sortKey))
    units.push({ code, sessions, multiSlot: !weekly && slots.size > 1 && !sessions.every((s) => s.note) ? true : undefined })
  }
  return units.sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }))
}

export function parsePages(pages: PageText[], meta: { name: string; hash: string; kind?: Timetable['kind'] }): Timetable {
  const st = newState()
  const warnings: string[] = []
  const entries: RawEntry[] = []
  const notices: string[] = []
  for (const p of pages) entries.push(...extractPage(p, st, warnings, notices))
  const d = describe(pages)
  if (meta.kind) d.kind = meta.kind
  return {
    id: meta.hash,
    ...d,
    source: { name: meta.name, pages: pages.length, hash: meta.hash },
    parsedAt: new Date().toISOString(),
    units: buildUnits(entries),
    notices: [...new Set(notices)],
    warnings,
  }
}

export async function parseTimetablePdf(
  pdfjs: PdfJsLike,
  data: Uint8Array,
  name: string,
  onProgress?: (done: number, total: number) => void,
  /** what the student said it is; exam timetables skip the slower cell-outline pass */
  kind?: Timetable['kind'],
): Promise<Timetable> {
  const [pages, h] = await Promise.all([readPdfText(pdfjs, data, onProgress, { cells: kind !== 'exam' }), hash(data)])
  return parsePages(pages, { name, hash: h, kind })
}
