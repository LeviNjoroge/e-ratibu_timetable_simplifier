import type { PageText, TextItem } from './types'
import { isSlot, parseDayDate, parseSlotRow, parseWeekday } from './time'
import { parseCell } from './codes'

export interface RawEntry {
  unit: string
  date: string | null
  day?: number
  start: string
  end: string
  room: string | null
  venue: string | null
  tags: string[]
  online: boolean
  note?: string
  with: string[]
  page: number
}

interface Slot { cx: number; start: string; end: string; label: string }
interface Label { text: string; x: number; y0: number; y1: number; date: string | null; day: number | null }

const ROW_TOL = 2.6
const cx = (it: TextItem) => it.x + it.w / 2
const IGNORE = /^(SESSION\s*\d+|ROOM|RM|NO\.?|VENUE|CAP\.?|CAPACITY|CPT|TIME|DATE|DAY|DAYS|WK|WEEK|KEY)$/i
const ROOM_HDR = /^(ROOM|RM)$/i
const CAP_HDR = /^(NO\.?|CAP\.?|CAPACITY|CPT)$/i

function clusterRows(items: TextItem[]): TextItem[][] {
  const sorted = [...items].sort((a, b) => b.y - a.y)
  const rows: TextItem[][] = []
  for (const it of sorted) {
    const last = rows[rows.length - 1]
    if (last && Math.abs(last[0].y - it.y) <= ROW_TOL) last.push(it)
    else rows.push([it])
  }
  for (const r of rows) r.sort((a, b) => a.x - b.x)
  return rows
}

function labelFor(labels: Label[], y: number): Label | null {
  if (!labels.length) return null
  const inside = labels.find((l) => y >= l.y0 - 4 && y <= l.y1 + 4)
  if (inside) return inside
  let best: Label | null = null
  let bestD = Infinity
  for (const l of labels) {
    const d = y < l.y0 ? l.y0 - y : y - l.y1
    if (d < bestD) { bestD = d; best = l }
  }
  return best
}

export interface GridState {
  roomX: number | null
  noX: number | null
  slots: Slot[]
  wkX: number | null
  date: string | null
  day: number | null
  venue: string | null
}

export function newState(): GridState {
  return { roomX: null, noX: null, wkX: null, slots: [], date: null, day: null, venue: null }
}

/** Which slot columns a piece of text covers. Merged cells (a 2-hour class) span several. */
function spanOf(it: TextItem, slots: Slot[]): [number, number] {
  const width = slots.length > 1 ? (slots[slots.length - 1].cx - slots[0].cx) / (slots.length - 1) : 200
  const inside = (x0: number, x1: number) => {
    const ids = slots.map((s, i) => (s.cx >= x0 && s.cx <= x1 ? i : -1)).filter((i) => i >= 0)
    return ids.length ? ([ids[0], ids[ids.length - 1]] as [number, number]) : null
  }
  if (it.cell) {
    const r = inside(it.cell.x0 - 1, it.cell.x1 + 1)
    if (r) return r
  }
  const own = inside(it.x - 2, it.x + it.w + 2)
  if (own && own[1] > own[0]) return own
  const c = cx(it)
  let best = 0
  let bestD = Infinity
  slots.forEach((s, i) => {
    const d = Math.abs(s.cx - c)
    if (d < bestD) { bestD = d; best = i }
  })
  // centred on a column boundary: the text belongs to a cell merged over both columns
  if (slots.length > 1 && bestD > width * 0.36) {
    const other = slots[best].cx < c ? best + 1 : best - 1
    if (other >= 0 && other < slots.length) return [Math.min(best, other), Math.max(best, other)]
  }
  return [best, best]
}

/** Text that wraps inside a cell ("BBAM 220/AGEC 231/AGBM" over "220/222") becomes one piece again. */
function joinWrapped(items: TextItem[]): TextItem[] {
  const open = (s: string) => /[/(&,-]$/.test(s) || (s.match(/\(/g)?.length ?? 0) > (s.match(/\)/g)?.length ?? 0)
  const tail = (s: string) => /^(\d{3,5}[A-Z]?\b|[)/&,-])/.test(s)
  const used = new Set<TextItem>()
  const out: TextItem[] = []
  const sorted = [...items].sort((a, b) => b.y - a.y || a.x - b.x)
  for (const it of sorted) {
    if (used.has(it)) continue
    let cur = it
    for (;;) {
      const next = sorted.find((o) => !used.has(o) && o !== cur && cur.y - o.y > 4 && cur.y - o.y < 12.5 &&
        o.x < cur.x + cur.w && o.x + o.w > cur.x &&
        (cur.cell && o.cell && (Math.abs(cur.cell.x0 - o.cell.x0) < 1 && Math.abs(cur.cell.x1 - o.cell.x1) < 1)))
      if (!next || !(open(cur.str) || tail(next.str))) break
      used.add(next)
      const glue = /[/(-]$/.test(cur.str) || /^[)/]/.test(next.str) ? '' : ' '
      const x0 = Math.min(cur.x, next.x)
      cur = { ...cur, str: cur.str + glue + next.str, x: x0, w: Math.max(cur.x + cur.w, next.x + next.w) - x0 }
    }
    out.push(cur)
  }
  return out
}

const FOOTER = /^(DRAFT|FINAL|PAGE \d+ OF \d+|\d{1,2}\/\d{1,2}\/\d{2,4}|\d{1,2}:\d{2}(:\d{2})?)$/i

export function extractPage(page: PageText, st: GridState, warnings: string[], notices: string[] = []): RawEntry[] {
  const out: RawEntry[] = []
  const flat = joinWrapped(page.items.filter((i) => !i.vertical && !FOOTER.test(i.str)))
  const vert = page.items.filter((i) => i.vertical)

  const dateLabels: Label[] = []
  const venueLabels: Label[] = []
  for (const v of vert) {
    const date = parseDayDate(v.str)
    const day = date ? null : parseWeekday(v.str)
    const l = { text: v.str, x: v.x, y0: v.y0, y1: v.y1, date, day }
    if (date || day) dateLabels.push(l)
    else if (/[A-Z]{3,}/i.test(v.str)) venueLabels.push(l)
  }
  // stacked side labels (mode, then campus): every one that covers the row, left to right
  const venueAt = (y: number) => {
    const all = venueLabels.filter((l) => y >= l.y0 - 4 && y <= l.y1 + 4).sort((a, b) => a.x - b.x)
    if (all.length) return [...new Set(all.map((l) => l.text))].join(' · ')
    return venueLabels.length ? labelFor(venueLabels, y)?.text ?? null : null
  }

  const rows = clusterRows(flat)
  type Ctx = { units: string[]; online: boolean; tags: string[] }
  let ctx: Ctx | null = null

  const isHeaderRow = (r: TextItem[]) => r.some((i) => isSlot(i.str))
  const isSessionRow = (r: TextItem[]) => r.some((i) => /^SESSION\s*\d+$/i.test(i.str))
  // running page headers sit above the first table header on the page
  const firstHeader = rows.findIndex(isHeaderRow)
  const tableTop = firstHeader >= 0 ? firstHeader : 0

  for (let ri = tableTop; ri < rows.length; ri++) {
    const row = rows[ri]
    const roomHdr = row.find((i) => ROOM_HDR.test(i.str))
    if (roomHdr) {
      st.roomX = cx(roomHdr)
      const no = row.find((i) => CAP_HDR.test(i.str))
      st.noX = no ? cx(no) : null
      const wk = row.find((i) => /^WK$/i.test(i.str))
      st.wkX = wk ? cx(wk) : null
      ctx = null
    }

    if (isHeaderRow(row)) {
      const fresh: Slot[] = []
      const its = row.filter((i) => isSlot(i.str))
      parseSlotRow(its.map((i) => i.str)).forEach((p, k) => {
        if (p) fresh.push({ cx: cx(its[k]), ...p })
      })
      if (roomHdr || !st.slots.length) {
        st.slots = fresh
      } else {
        const lo = Math.min(...fresh.map((s) => s.cx)) - 30
        const hi = Math.max(...fresh.map((s) => s.cx)) + 30
        st.slots = [...st.slots.filter((s) => s.cx < lo || s.cx > hi), ...fresh].sort((a, b) => a.cx - b.cx)
      }
      continue
    }
    if (!st.slots.length || st.roomX == null) continue
    if (isSessionRow(row)) continue

    // keys under a table: "K - SEDHURED GROUP", "A = WEEKS 1-11", "WEEK 12 = CATS"
    const line = row.map((i) => i.str).join(' ').replace(/\s+/g, ' ').trim()
    if (/^([A-Z]|WEEK \d+)\s*[-=]?\s+\S/.test(line) && /GROUP|WEEK|CAT/i.test(line) && !parseCell(line).units.length) {
      notices.push(line)
      continue
    }

    const y = row[0].y
    const firstSlot = st.slots[0].cx
    const noX = st.noX ?? st.roomX + 45
    const contentMin = (noX + firstSlot) / 2
    const wkItem = st.wkX != null ? row.find((i) => Math.abs(cx(i) - st.wkX!) < 14 && /^[A-Z]$/.test(i.str)) : undefined
    const roomItem = row.find((i) => i !== wkItem && Math.abs(cx(i) - st.roomX!) < 32 && !/^\d+$/.test(i.str) && !IGNORE.test(i.str))
    const room = roomItem ? roomItem.str : null

    // horizontal date banners (other layouts): "MONDAY 11/01/2027" outside the content area
    if (!dateLabels.length) {
      const d = row.map((i) => parseDayDate(i.str)).find(Boolean)
      if (d) { st.date = d; st.day = null; continue }
      const wd = row.length <= 2 ? row.map((i) => parseWeekday(i.str)).find(Boolean) : null
      if (wd) { st.day = wd; st.date = null; continue }
    }

    // group A / B column (weeks the class runs), as on medical school pages
    const groupTag = wkItem ? `Group ${wkItem.str}` : null

    type Cell = { span: [number, number]; items: TextItem[]; ruled: boolean }
    const cells: Cell[] = []
    const content = row.filter((it) => cx(it) >= contentMin && !IGNORE.test(it.str) && it !== wkItem)
    // text drawn inside a ruled cell first, then loose text joins the cell it sits in
    for (const it of [...content].sort((a, b) => Number(!!b.cell) - Number(!!a.cell))) {
      const span = spanOf(it, st.slots)
      const home = cells.find((c) => (c.span[0] === span[0] && c.span[1] === span[1]) || (!it.cell && c.ruled && span[0] >= c.span[0] && span[1] <= c.span[1]))
      if (home) home.items.push(it)
      else cells.push({ span, items: [it], ruled: !!it.cell })
    }
    if (!cells.length) continue

    const lab = dateLabels.length ? labelFor(dateLabels, y) : null
    const date = lab ? lab.date : dateLabels.length ? null : st.date
    const day = lab ? lab.day : dateLabels.length ? null : st.day
    const venue = venueLabels.length ? venueAt(y) ?? st.venue : st.venue
    if (date) st.date = date
    if (day) st.day = day
    if (venue) st.venue = venue

    // a title row with no room that introduces a session block, e.g. "COMP 101 (ONLINE)"
    if (!room) {
      const look = rows.slice(ri + 1, ri + 4)
      const parsedRow = parseCell(row.filter((i) => cx(i) >= contentMin).map((i) => i.str).join(' '))
      if (parsedRow.units.length && look.some((r) => isHeaderRow(r) || isSessionRow(r))) {
        ctx = { units: parsedRow.units, online: parsedRow.online, tags: parsedRow.tags }
        continue
      }
    }

    for (const cell of cells) {
      const slot = { start: st.slots[cell.span[0]].start, end: st.slots[cell.span[1]].end }
      const text = cell.items.sort((a, b) => a.x - b.x).map((i) => i.str).join(' ')
      const p = parseCell(text)
      if (groupTag) p.tags.push(groupTag)
      if (!date && !day) {
        warnings.push(`Page ${page.index}: "${text}" has no date`)
        continue
      }
      if (p.units.length) {
        for (const u of p.units) {
          out.push({
            unit: u, date, day: day ?? undefined, start: slot.start, end: slot.end, room, venue,
            tags: p.tags, online: p.online, with: p.units.filter((x) => x !== u), page: page.index,
          })
        }
      } else if (ctx && p.text) {
        for (const u of ctx.units) {
          out.push({
            unit: u, date, day: day ?? undefined, start: slot.start, end: slot.end, room: null, venue,
            tags: [...ctx.tags, p.text], online: ctx.online, note: p.text, with: [], page: page.index,
          })
        }
      } else if (!room && p.text.length > 24 && /[a-z]/.test(text)) {
        notices.push(row.filter((i) => !/^\d{1,2}$/.test(i.str)).map((i) => i.str).join(' '))
        break
      } else if (!room) {
        break
      } else if (p.text && p.text.length > 2) {
        warnings.push(`Page ${page.index}: could not read "${text}"`)
      }
    }
  }
  return out
}
