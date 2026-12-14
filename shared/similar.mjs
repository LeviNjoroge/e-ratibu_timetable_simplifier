// Shared by the app and the library server: when two timetables count as "the same one".

/** Canonical text of a timetable's contents. Identical text means identical timetable, whatever the PDF bytes were. */
export function canonical(tt) {
  const lines = []
  for (const u of tt.units)
    for (const s of u.sessions)
      lines.push([u.code, s.date || `w${s.day}`, s.start, s.end, (s.rooms || []).join(','), (s.tags || []).join(','), s.note || '', s.online ? 'o' : ''].join('|'))
  lines.sort()
  return [(tt.institution || '').toLowerCase(), tt.kind, ...lines].join('\n')
}

const slotKeys = (tt) => new Set(tt.units.flatMap((u) => u.sessions.map((s) => `${u.code}|${s.date || `w${s.day}`}|${s.start}`)))
const unitKeys = (tt) => new Set(tt.units.map((u) => u.code))

function jaccard(a, b) {
  let inter = 0
  for (const x of a) if (b.has(x)) inter++
  return inter / (a.size + b.size - inter || 1)
}

export function dateRange(tt) {
  const d = tt.units.flatMap((u) => u.sessions.map((s) => s.date)).filter(Boolean).sort()
  return { from: d[0], to: d[d.length - 1] }
}

/** Weekly timetables have no dates; the term in their title ("Jan - Apr 2025") tells versions apart. */
export const termOf = (tt) =>
  `${tt.title || ''} ${tt.subtitle || ''}`.toLowerCase().replace(/\b(draft|final|provisional|revised|teaching|timetable|time table)\b/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim()

/**
 * Two timetables are versions of each other (draft and final, a re-export, a corrected upload) when they are for the
 * same school and kind, their dates overlap, and they share most units.
 */
export function isSimilar(a, b) {
  if ((a.institution || '').toLowerCase() !== (b.institution || '').toLowerCase() || a.kind !== b.kind) return false
  const ra = dateRange(a), rb = dateRange(b)
  if (!ra.from !== !rb.from) return false
  if (!ra.from && termOf(a) !== termOf(b)) return false
  if (ra.from && (ra.to < rb.from || rb.to < ra.from)) return false
  return jaccard(unitKeys(a), unitKeys(b)) >= 0.6 || jaccard(slotKeys(a), slotKeys(b)) >= 0.5
}

const STATUS_RANK = { draft: 0, unknown: 1, final: 2 }
/** Which of two similar timetables to keep: final beats draft, then the newer one. */
export function newer(a, b) {
  const r = (STATUS_RANK[a.status] ?? 1) - (STATUS_RANK[b.status] ?? 1)
  if (r) return r > 0 ? a : b
  return (a.parsedAt || '') >= (b.parsedAt || '') ? a : b
}
