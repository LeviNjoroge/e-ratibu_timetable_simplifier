// e-Ratibu library: students share processed timetables (never the PDF) so classmates can find them.
// node server/index.mjs   (PORT=8787, DATA_DIR=./server/data)
import http from 'node:http'
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import crypto from 'node:crypto'
import { canonical, isSimilar, newer } from '../shared/similar.mjs'

const PORT = +(process.env.PORT ?? 8787)
const DATA = path.resolve(process.env.DATA_DIR ?? 'server/data')
const MAX_BODY = 3 * 1024 * 1024
const UPLOADS_PER_HOUR = +(process.env.UPLOADS_PER_HOUR ?? 20)

const CODE = /^[A-Z]{2,5} (\d{3,5}[A-Z]?|[A-Z]\d{3})$/
const DATE = /^\d{4}-\d{2}-\d{2}$/
const TIME = /^\d{2}:\d{2}$/
const ID = /^[a-f0-9]{8,64}$/

await fs.mkdir(path.join(DATA, 'tt'), { recursive: true })
const indexFile = path.join(DATA, 'index.json')
let index = []
try { index = JSON.parse(await fs.readFile(indexFile, 'utf8')) } catch {}
let writing = Promise.resolve()
const saveIndex = () => (writing = writing.then(() => fs.writeFile(indexFile, JSON.stringify(index))))

const hits = new Map()
function allowUpload(ip) {
  const now = Date.now()
  const list = (hits.get(ip) ?? []).filter((t) => now - t < 3_600_000)
  if (list.length >= UPLOADS_PER_HOUR) return false
  list.push(now)
  hits.set(ip, list)
  return true
}

const str = (v, max = 200) => typeof v === 'string' && v.length <= max
/** Accept only the shape the app produces, and rebuild it so nothing extra is stored. */
export function clean(tt) {
  if (!tt || typeof tt !== 'object' || !ID.test(tt.id ?? '')) return null
  if (!Array.isArray(tt.units) || tt.units.length < 1 || tt.units.length > 20000) return null
  if (!['exam', 'class'].includes(tt.kind) || !['draft', 'final', 'unknown'].includes(tt.status)) return null
  if (!str(tt.title) || (tt.institution != null && !str(tt.institution)) || (tt.subtitle != null && !str(tt.subtitle))) return null
  const units = []
  for (const u of tt.units) {
    if (!u || !CODE.test(u.code) || !Array.isArray(u.sessions) || !u.sessions.length || u.sessions.length > 50) return null
    const sessions = []
    for (const s of u.sessions) {
      const weekly = s.date === '' && Number.isInteger(s.day) && s.day >= 1 && s.day <= 7
      if ((!weekly && !DATE.test(s.date)) || !TIME.test(s.start) || !TIME.test(s.end)) return null
      const list = (a, max) => (Array.isArray(a) && a.length <= max && a.every((x) => str(x, 60)) ? a : null)
      const rooms = list(s.rooms, 200), tags = list(s.tags, 20), withU = list(s.with, 20)
      if (!rooms || !tags || !withU || (s.venue != null && !str(s.venue, 80)) || (s.note != null && !str(s.note, 80))) return null
      sessions.push({ unit: u.code, date: weekly ? '' : s.date, ...(weekly ? { day: s.day } : {}), start: s.start, end: s.end, rooms, tags, with: withU,
        ...(s.venue ? { venue: s.venue } : {}), ...(s.online ? { online: true } : {}), ...(s.note ? { note: s.note } : {}) })
    }
    units.push({ code: u.code, sessions, ...(u.multiSlot ? { multiSlot: true } : {}) })
  }
  const notices = Array.isArray(tt.notices) ? tt.notices.filter((n) => str(n, 300)).slice(0, 20) : []
  const pages = Number.isInteger(tt.source?.pages) ? tt.source.pages : 0
  return {
    id: tt.id, title: tt.title, institution: tt.institution, subtitle: tt.subtitle, kind: tt.kind, status: tt.status,
    source: { name: str(tt.source?.name) ? tt.source.name : 'timetable.pdf', pages, hash: tt.id },
    parsedAt: str(tt.parsedAt, 40) ? tt.parsedAt : new Date().toISOString(), units, notices, warnings: [],
  }
}

const fingerprint = (tt) => crypto.createHash('sha256').update(canonical(tt)).digest('hex')
const ttPath = (id) => path.join(DATA, 'tt', `${id}.json`)
const loadTt = async (id) => JSON.parse(await fs.readFile(ttPath(id), 'utf8'))

async function removeEntry(id) {
  index = index.filter((e) => e.id !== id)
  await fs.rm(ttPath(id), { force: true })
}

function entryOf(tt) {
  const dates = tt.units.flatMap((u) => u.sessions.map((s) => s.date)).filter(Boolean).sort()
  return { id: tt.id, fp: fingerprint(tt), institution: tt.institution, title: tt.title, subtitle: tt.subtitle, kind: tt.kind, status: tt.status,
    units: tt.units.length, from: dates[0], to: dates[dates.length - 1], addedAt: new Date().toISOString(), opens: 0 }
}

export function search(list, q) {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean)
  return list
    .filter((e) => { const hay = `${e.institution ?? ''} ${e.title} ${e.subtitle ?? ''}`.toLowerCase(); return words.every((w) => hay.includes(w)) })
    .sort((a, b) => b.opens - a.opens || b.addedAt.localeCompare(a.addedAt))
    .slice(0, 30)
}

const strip = ({ fp, ...e }) => e

function send(res, code, body) {
  res.writeHead(code, { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type', 'cache-control': 'no-store' })
  res.end(JSON.stringify(body))
}

export const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x')
  if (req.method === 'OPTIONS') return send(res, 204, {})
  try {
    if (req.method === 'GET' && url.pathname === '/api/library') {
      return send(res, 200, { timetables: search(index, url.searchParams.get('q') ?? '').map(({ fp, ...e }) => e) })
    }
    const m = url.pathname.match(/^\/api\/library\/([a-f0-9]{8,64})$/)
    if (req.method === 'GET' && m) {
      const e = index.find((x) => x.id === m[1])
      if (!e) return send(res, 404, { error: 'not found' })
      e.opens++
      saveIndex()
      return send(res, 200, JSON.parse(await fs.readFile(path.join(DATA, 'tt', `${e.id}.json`), 'utf8')))
    }
    if (req.method === 'POST' && url.pathname === '/api/library') {
      const ip = req.headers['x-forwarded-for']?.split(',')[0].trim() ?? req.socket.remoteAddress
      if (!allowUpload(ip)) return send(res, 429, { error: 'Too many uploads. Try again later.' })
      let size = 0
      const chunks = []
      for await (const c of req) { size += c.length; if (size > MAX_BODY) return send(res, 413, { error: 'Too big' }); chunks.push(c) }
      let body
      try { body = JSON.parse(Buffer.concat(chunks).toString('utf8')) } catch { return send(res, 400, { error: 'Not JSON' }) }
      const tt = clean(body)
      if (!tt) return send(res, 422, { error: "That doesn't look like a timetable." })
      const fp = fingerprint(tt)
      const same = index.find((x) => x.id === tt.id || x.fp === fp)
      if (same) return send(res, 200, { entry: strip(same), existed: true })
      // a different upload of the same timetable (draft vs final, re-export): keep only one
      const candidates = index.filter((x) => (x.institution ?? '').toLowerCase() === (tt.institution ?? '').toLowerCase() && x.kind === tt.kind)
      const similar = []
      for (const c of candidates) {
        const other = await loadTt(c.id).catch(() => null)
        if (other && isSimilar(tt, other)) similar.push({ entry: c, tt: other })
      }
      for (const o of similar) {
        if (newer(tt, o.tt) === o.tt) return send(res, 200, { entry: strip(o.entry), existed: true, kept: 'existing' })
      }
      const opens = similar.reduce((n, o) => n + o.entry.opens, 0)
      for (const o of similar) await removeEntry(o.entry.id)
      await fs.writeFile(ttPath(tt.id), JSON.stringify(tt))
      const entry = { ...entryOf(tt), opens }
      index.push(entry)
      await saveIndex()
      return send(res, 201, { entry: strip(entry), existed: false, replaced: similar.length })
    }
    send(res, 404, { error: 'not found' })
  } catch (err) {
    console.error(err)
    send(res, 500, { error: 'server error' })
  }
})

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  server.listen(PORT, () => console.log(`library on :${PORT}, data in ${DATA}`))
}
