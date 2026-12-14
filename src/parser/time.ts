const SLOT_RE = /^\s*(\d{1,2})[.:](\d{1,2})\s*(AM|PM)?\s*[-–—]\s*(\d{1,2})[.:](\d{1,2})\s*(AM|PM)?\s*$/i

export function isSlot(s: string): boolean {
  return SLOT_RE.test(s)
}

const pad = (n: number) => String(n).padStart(2, '0')
const hm = (m: number) => `${pad(Math.floor(m / 60) % 24)}:${pad(m % 60)}`

interface RawSlot { sh: number; sm: number; smer?: string; eh: number; em: number; emer?: string; label: string }
function raw(s: string): RawSlot | null {
  const m = s.match(SLOT_RE)
  if (!m) return null
  const min = (x: string) => (x.length === 1 ? +x * 10 : +x)
  return { sh: +m[1], sm: min(m[2]), smer: m[3]?.toUpperCase(), eh: +m[4], em: min(m[5]), emer: m[6]?.toUpperCase(), label: s.trim() }
}
const withMer = (h: number, mer: string) => (mer === 'PM' ? (h % 12) + 12 : h % 12)

/**
 * Resolve a header row of slots left to right, so times only move forward:
 * "7.0-8.0 ... 12.0-1.0, 1.0-2.0 ... 6.0-7.0" reads 07:00 to 19:00, and "9.00-11.00, 12.00-2.00, 3.00-5.00" 09:00 to 17:00.
 */
export function parseSlotRow(labels: string[]): ({ start: string; end: string; label: string } | null)[] {
  let floor = -1
  return labels.map((l) => {
    const r = raw(l)
    if (!r) return null
    let start: number
    let end: number
    const emer = r.emer ?? r.smer
    const smer = r.smer ?? (r.emer && !(r.emer === 'PM' && r.sh > r.eh && r.sh < 12) ? r.emer : undefined)
    if (smer) start = withMer(r.sh, smer) * 60 + r.sm
    else {
      // no am/pm: the earliest reading at or after the previous slot; a first slot of 1-5 o'clock is afternoon
      start = (r.sh % 12) * 60 + r.sm
      if (floor < 0 ? r.sh >= 1 && r.sh <= 5 : start < floor - 30) start += 12 * 60
      if (floor < 0 && r.sh === 12) start = 12 * 60 + r.sm
    }
    if (emer) end = withMer(r.eh, emer) * 60 + r.em
    else end = (r.eh % 12) * 60 + r.em
    while (end <= start) end += 12 * 60
    floor = start
    return { start: hm(start), end: hm(end), label: r.label }
  })
}

/** "12.00-2.00" -> {start:"12:00", end:"14:00"} on its own (see parseSlotRow for a whole header) */
export function parseSlot(s: string): { start: string; end: string; label: string } | null {
  return parseSlotRow([s])[0]
}

const DATE_RE = /(MON|TUE|TUES|WED|WEDNES|THU|THUR|THURS|FRI|SAT|SATUR|SUN)(?:DAY)?\.?,?\s*(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/i

/** "TUESDAY 05/01/2027" -> "2027-01-05" (day-first) */
export function parseDayDate(s: string): string | null {
  const m = s.replace(/\s+/g, ' ').match(DATE_RE)
  if (!m) return null
  let y = +m[4]
  if (y < 100) y += 2000
  return `${y}-${pad(+m[3])}-${pad(+m[2])}`
}

const DAYS = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY']
/** "MONDAY" -> 1 ... "SUNDAY" -> 7, for weekly timetables with no dates */
export function parseWeekday(s: string): number | null {
  const t = s.replace(/[^A-Z]/gi, '').toUpperCase()
  const i = DAYS.indexOf(t)
  if (i >= 0) return i + 1
  const short = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'].indexOf(t)
  return short >= 0 ? short + 1 : null
}
