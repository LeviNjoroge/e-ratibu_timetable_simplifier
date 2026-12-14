/** Unit code handling: BCOM/BBAM 240, LING/ENGL 311, COMS 101B (SANRM), CIMS 0121E, MEDS E200, CSW 00106,
 *  COMP 0101/0100, MEDS 211-P, ENGL 222 K, MATH 111 A(EDUC-SCI) */

const NUM = String.raw`(?:\d{3,5}[A-Z]?|[A-Z]\d{3})`
const FULL = new RegExp(String.raw`^([A-Z]{2,5})\s*(${NUM})$`)
const TRAIL = new RegExp(String.raw`^([A-Z]{2,5})\s*(${NUM})\s+([A-Z0-9][A-Z0-9 .&-]{0,30})$`)
const NUM_ONLY = new RegExp(String.raw`^(${NUM})$`)
const PREFIX_ONLY = /^[A-Z]{2,5}$/
const NOT_TAGS = /^(ONLINE|AND|PRACTICALS?)$/

export function normaliseCode(prefix: string, num: string): string {
  return `${prefix} ${num}`
}

export interface CellParse {
  units: string[]
  tags: string[]
  online: boolean
  /** leftover text with no code in it (e.g. a school name in a merged block) */
  text: string
}

export function parseCell(raw: string): CellParse {
  let s = raw.replace(/\s+/g, ' ').trim().toUpperCase()
  const tags: string[] = []
  let online = false
  s = s.replace(/\(([^)]*)\)/g, (_, inner: string) => {
    const t = inner.trim()
    if (/ONLINE/.test(t)) online = true
    else if (t) tags.push(t)
    return ' '
  })
  // "MEDS 211-P", "MEDS 331- JUNIOR CLERKSHIP": a hyphen after the number starts a qualifier
  s = s.replace(new RegExp(String.raw`\b([A-Z]{2,5}\s*${NUM})\s*-\s*(?=[A-Z0-9])`, 'g'), '$1 ')
  s = s.replace(/\s+/g, ' ').trim()
  const parts = s.split(/\s*[/&,]\s*|\s+AND\s+/).map((p) => p.trim()).filter(Boolean)
  const units: string[] = []
  const pending: string[] = []
  const leftovers: string[] = []
  let lastPrefix: string | null = null
  for (const part of parts) {
    let m = part.match(FULL)
    const trail = m ? null : part.match(TRAIL)
    if (trail) {
      m = trail
      const t = trail[3].trim()
      if (!NOT_TAGS.test(t)) tags.push(t)
    }
    if (m) {
      for (const p of pending) units.push(normaliseCode(p, m[2]))
      pending.length = 0
      units.push(normaliseCode(m[1], m[2]))
      lastPrefix = m[1]
    } else if (lastPrefix && NUM_ONLY.test(part)) {
      units.push(normaliseCode(lastPrefix, part))
    } else if (PREFIX_ONLY.test(part) && !/^(SESSION|ONLINE|AND)$/.test(part)) {
      pending.push(part)
    } else {
      leftovers.push(part)
    }
  }
  leftovers.push(...pending)
  return { units: [...new Set(units)], tags: [...new Set(tags)], online, text: leftovers.join(' ') }
}

export function looksLikeCodeText(raw: string): boolean {
  return parseCell(raw).units.length > 0
}

/** Loose search key: "eape411" matches "EAPE 411" */
export function searchKey(s: string): string {
  return s.toUpperCase().replace(/[^A-Z0-9]/g, '')
}
