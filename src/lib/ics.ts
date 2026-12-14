import type { Session, Timetable } from '../parser/types'
import type { Offset, Reminders } from './model'
import { sessionInstant, weekdayOnOrAfter, weekdayLong } from './format'

const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1')

function fold(line: string) {
  const bytes = new TextEncoder().encode(line)
  if (bytes.length <= 75) return line
  const out: string[] = []
  let cur = ''
  let len = 0
  for (const ch of line) {
    const l = new TextEncoder().encode(ch).length
    if (len + l > (out.length ? 74 : 75)) { out.push(cur); cur = ''; len = 0 }
    cur += ch
    len += l
  }
  out.push(cur)
  return out.join('\r\n ')
}

export function offsets(r: Reminders): Offset[] {
  const list: Offset[] = []
  if (r.dayBefore) list.push({ amount: 1, unit: 'd' })
  if (r.hourBefore) list.push({ amount: 1, unit: 'h' })
  list.push(...r.custom.filter((c) => c.amount > 0))
  const seen = new Set<string>()
  return list.filter((o) => {
    const k = o.amount + o.unit
    if (seen.has(k)) return false
    seen.add(k)
    return true
  })
}

const trigger = (o: Offset) => (o.unit === 'd' ? `-P${o.amount}D` : o.unit === 'h' ? `-PT${o.amount}H` : `-PT${o.amount}M`)
export const offsetLabel = (o: Offset) => {
  const u = o.unit === 'd' ? 'day' : o.unit === 'h' ? 'hour' : 'minute'
  return `${o.amount} ${u}${o.amount === 1 ? '' : 's'} before`
}

export function sessionTitle(s: Session, tt: Pick<Timetable, 'kind'>) {
  const what = tt.kind === 'exam' ? 'exam' : 'class'
  return `${s.unit} ${what}${s.note ? ` (${s.note})` : ''}`
}

export function sessionLocation(s: Session) {
  if (s.online) return 'Online'
  const rooms = s.rooms.length > 4 ? `${s.rooms.slice(0, 4).join(', ')} +${s.rooms.length - 4} more` : s.rooms.join(', ')
  return [rooms, s.venue].filter(Boolean).join(' · ')
}

export type Term = { start: string; end: string }

/** first meeting and the repeat rule of a weekly class, inside the term */
function occurrence(s: Session, term?: Term) {
  if (s.date || !s.day) return { date: s.date, rrule: null as string | null }
  const t = term ?? { start: new Date().toISOString().slice(0, 10), end: '' }
  const date = weekdayOnOrAfter(s.day, t.start)
  const until = t.end ? stamp(sessionInstant(t.end, '23:59')) : null
  return { date, rrule: `RRULE:FREQ=WEEKLY${until ? `;UNTIL=${until}` : ';COUNT=14'}` }
}

export function buildIcs(tt: Timetable, sessions: Session[], reminders: Reminders, term?: Term): string {
  const now = stamp(new Date())
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//e-Ratibu//Timetable//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    `X-WR-CALNAME:${esc(`${tt.institution ?? ''} ${tt.kind === 'exam' ? 'exams' : 'classes'}`.trim())}`]
  for (const s of sessions) {
    const desc = [
      s.rooms.length ? `Rooms: ${s.rooms.join(', ')}` : '',
      s.venue ? `Venue: ${s.venue}` : '',
      s.with.length ? `Same paper as ${s.with.join(', ')}` : '',
      s.tags.length ? `For: ${s.tags.join(', ')}` : '',
      tt.status === 'draft' ? 'From a DRAFT timetable. Check the final version.' : '',
      `Source: ${tt.title}${tt.institution ? `, ${tt.institution}` : ''}`,
    ].filter(Boolean).join('\n')
    const { date, rrule } = occurrence(s, term)
    const tag = [s.note, ...s.tags, s.venue].filter(Boolean).join('-').replace(/\W/g, '')
    lines.push(
      'BEGIN:VEVENT',
      `UID:${tt.id}-${s.unit.replace(/\s/g, '')}-${s.date || `w${s.day}`}-${s.start.replace(':', '')}${tag ? '-' + tag : ''}@eratibu`,
      `DTSTAMP:${now}`,
      `DTSTART:${stamp(sessionInstant(date, s.start))}`,
      `DTEND:${stamp(sessionInstant(date, s.end))}`,
      ...(rrule ? [rrule] : []),
      `SUMMARY:${esc(sessionTitle(s, tt))}`,
      `LOCATION:${esc(sessionLocation(s))}`,
      `DESCRIPTION:${esc(desc)}`,
    )
    for (const o of offsets(reminders)) {
      lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `TRIGGER:${trigger(o)}`, `DESCRIPTION:${esc(`${s.unit} ${offsetLabel(o).replace(' before', '')} from now`)}`, 'END:VALARM')
    }
    lines.push('END:VEVENT')
  }
  lines.push('END:VCALENDAR')
  return lines.map(fold).join('\r\n') + '\r\n'
}

export function downloadIcs(name: string, body: string) {
  const blob = new Blob([body], { type: 'text/calendar;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 4000)
}

/** Google Calendar template link for one session (handy on Android when .ics opening is awkward) */
export function googleLink(s: Session, tt: Timetable, term?: Term) {
  const { date, rrule } = occurrence(s, term)
  const p = new URLSearchParams({
    action: 'TEMPLATE',
    text: sessionTitle(s, tt),
    dates: `${stamp(sessionInstant(date, s.start))}/${stamp(sessionInstant(date, s.end))}`,
    location: sessionLocation(s),
    details: [s.day && !s.date ? `Every ${weekdayLong(s.day)}` : '', s.rooms.length ? `Rooms: ${s.rooms.join(', ')}` : ''].filter(Boolean).join('\n'),
  })
  if (rrule) p.set('recur', rrule)
  return `https://calendar.google.com/calendar/render?${p}`
}
