import type { Session, Timetable } from '../parser/types'
import { dayKey } from './format'

export type Offset = { amount: number; unit: 'm' | 'h' | 'd' }

export interface Reminders {
  dayBefore: boolean
  hourBefore: boolean
  custom: Offset[]
}

export interface TableStyle {
  heading: string
  subheading: string
  accent: string
  layout: 'list' | 'grid' | 'time'
  clock: '12' | '24'
  rooms: boolean
  venue: boolean
  dark: boolean
}

export interface Plan {
  ttId: string
  table?: TableStyle
  /** unit code -> chosen session keys */
  picks: Record<string, string[]>
  reminders: Reminders
  /** weekly timetables: the dates classes run between, for calendar repeats */
  term?: { start: string; end: string }
  updatedAt: string
}

export const defaultReminders = (): Reminders => ({ dayBefore: true, hourBefore: true, custom: [] })

export const sessionKey = (s: Session) => `${dayKey(s)}T${s.start}|${s.note ?? ''}|${s.tags.join(',')}`

export interface Picked { session: Session; key: string }

export function pickedSessions(tt: Timetable, plan: Plan): Picked[] {
  const out: Picked[] = []
  for (const u of tt.units) {
    const keys = plan.picks[u.code]
    if (!keys) continue
    for (const s of u.sessions) {
      const k = sessionKey(s)
      if (keys.includes(k)) out.push({ session: s, key: k })
    }
  }
  return out.sort((a, b) => (dayKey(a.session) + a.session.start).localeCompare(dayKey(b.session) + b.session.start))
}

const mins = (t: string) => +t.slice(0, 2) * 60 + +t.slice(3)

/** pairs of picked sessions that overlap in time */
export function clashes(list: Picked[]): Set<string> {
  const hit = new Set<string>()
  for (let i = 0; i < list.length; i++)
    for (let j = i + 1; j < list.length; j++) {
      const a = list[i].session
      const b = list[j].session
      if (dayKey(a) !== dayKey(b) || a.unit === b.unit) continue
      if (a.with.includes(b.unit)) continue
      if (mins(a.start) < mins(b.end) && mins(b.start) < mins(a.end)) {
        hit.add(list[i].key + a.unit)
        hit.add(list[j].key + b.unit)
      }
    }
  return hit
}

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']

/** Term dates for weekly classes: read "Jan - Apr 2025" from the title when it is current, else the next 14 weeks. */
export function guessTerm(tt: Pick<Timetable, 'title' | 'subtitle'>, now = new Date()): { start: string; end: string } {
  const text = `${tt.title} ${tt.subtitle ?? ''}`.toUpperCase()
  const m = text.match(/\b(JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)[A-Z]*\.?\s*[-–]\s*(JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)[A-Z]*\.?,?\s*(\d{4})/)
  const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  if (m) {
    const a = MONTHS.indexOf(m[1])
    const b = MONTHS.indexOf(m[2])
    const y = +m[3]
    const start = new Date(b < a ? y - 1 : y, a, 1)
    const end = new Date(y, b + 1, 0)
    if (end >= now) return { start: iso(start > now ? start : now), end: iso(end) }
  }
  const end = new Date(now)
  end.setDate(end.getDate() + 14 * 7)
  return { start: iso(now), end: iso(end) }
}
