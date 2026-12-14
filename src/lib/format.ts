const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const LONG_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export const parseISO = (d: string) => new Date(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10))

export const dayShort = (d: string) => DAYS[parseISO(d).getDay()]
export const dayLong = (d: string) => LONG_DAYS[parseISO(d).getDay()]
export const dayNum = (d: string) => String(+d.slice(8, 10))
export const monthShort = (d: string) => MONTHS[+d.slice(5, 7) - 1]
export const dateShort = (d: string) => `${dayShort(d)} ${dayNum(d)} ${monthShort(d)}`

export function time12(t: string) {
  const h = +t.slice(0, 2)
  const m = t.slice(3)
  const hh = h % 12 || 12
  return m === '00' ? `${hh}${h < 12 ? 'am' : 'pm'}` : `${hh}:${m}${h < 12 ? 'am' : 'pm'}`
}
export const range = (a: string, b: string) => `${time12(a)}–${time12(b)}`

export function span(from: string, to: string) {
  if (from === to) return dateShort(from)
  const sameMonth = from.slice(0, 7) === to.slice(0, 7)
  return sameMonth ? `${dayNum(from)}–${dayNum(to)} ${monthShort(to)}` : `${dayNum(from)} ${monthShort(from)} – ${dayNum(to)} ${monthShort(to)}`
}

/** local wall time of a session in the timetable's zone (EAT, UTC+3) as a UTC Date */
export function sessionInstant(date: string, time: string, offsetMin = 180) {
  const utc = Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10), +time.slice(0, 2), +time.slice(3, 5))
  return new Date(utc - offsetMin * 60_000)
}

export function untilText(target: Date, now = new Date()) {
  const ms = target.getTime() - now.getTime()
  if (ms <= 0) return null
  const h = ms / 3_600_000
  if (h < 1) return { n: Math.max(1, Math.round(ms / 60_000)), unit: 'min' }
  if (h < 36) return { n: Math.round(h), unit: Math.round(h) === 1 ? 'hour' : 'hours' }
  const d = Math.round(h / 24)
  return { n: d, unit: d === 1 ? 'day' : 'days' }
}

export const plural = (n: number, one: string, many = one + 's') => `${n.toLocaleString()} ${n === 1 ? one : many}`

/** "paper"/"papers" for exam timetables, "class"/"classes" otherwise */
export const itemWord = (kind: 'exam' | 'class', n = 2) => (kind === 'exam' ? (n === 1 ? 'paper' : 'papers') : n === 1 ? 'class' : 'classes')
export const countItems = (kind: 'exam' | 'class', n: number) => `${n.toLocaleString()} ${itemWord(kind, n)}`

/* Weekly timetables (teaching timetables) give a weekday, not a date. */
const WD = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const WD_LONG = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
type When = { date: string; day?: number; end?: string }
export const weekdayShort = (n: number) => WD[(n - 1) % 7]
export const weekdayLong = (n: number) => WD_LONG[(n - 1) % 7]
export const isWeekly = (s: When) => !s.date && !!s.day
/** sorts and groups both kinds: "2027-01-05" or "w1" */
export const dayKey = (s: When) => s.date || `w${s.day}`
export const whenShort = (s: When) => (s.date ? dateShort(s.date) : weekdayShort(s.day!))
export const toISO = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/** the first date on or after `from` that falls on weekday `day` (1 = Monday) */
export function weekdayOnOrAfter(day: number, from: string) {
  const d = parseISO(from)
  const iso = ((d.getDay() + 6) % 7) + 1
  d.setDate(d.getDate() + ((day - iso + 7) % 7))
  return toISO(d)
}

/** the date a session happens next: its own date, or the next time a weekly class meets */
export function nextDate(s: When, now = new Date()) {
  if (s.date) return s.date
  const today = toISO(now)
  const d = weekdayOnOrAfter(s.day!, today)
  if (d === today && s.end && sessionInstant(d, s.end) <= now) {
    const t = parseISO(today)
    t.setDate(t.getDate() + 1)
    return weekdayOnOrAfter(s.day!, toISO(t))
  }
  return d
}
