import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, MotionConfig, motion } from 'motion/react'
import type { Timetable } from './parser/types'
import { sessionKey, type Plan as PlanT } from './lib/model'
import { dedupe, forget, loadPlan, loadTimetable, savePlan, saveTimetable } from './lib/store'
import { getFromLibrary, type LibraryEntry } from './lib/library'
import { parsePdfFile } from './lib/pdf'
import type { Timetable as TimetableT } from './parser/types'
import { plural } from './lib/format'
import { Home } from './screens/Home'
import { Reading } from './screens/Reading'
import { Picker } from './screens/Picker'
import { Plan } from './screens/Plan'
import { ReminderSheet } from './screens/ReminderSheet'
import { TableMaker } from './screens/TableMaker'
import { Mark } from './ui/icons'
import { screen } from './ui/motion'

type Route = { name: 'home' } | { name: 'pick'; id: string } | { name: 'plan'; id: string } | { name: 'table'; id: string }
type Reading = { name: string; done: number; total: number; error?: string; file?: File }

function readHash(): Route {
  const [, a, b] = location.hash.split('/')
  if ((a === 'pick' || a === 'plan' || a === 'table') && b) return { name: a, id: decodeURIComponent(b) }
  return { name: 'home' }
}
const go = (r: Route) => {
  const h = r.name === 'home' ? '#/' : `#/${r.name}/${encodeURIComponent(r.id)}`
  if (location.hash !== h) location.hash = h
}

/** Carry picked units from an earlier version of the same timetable (draft -> final) */
function carryPicks(tt: Timetable, prev: PlanT, plan: PlanT): { plan: PlanT; n: number } {
  const picks: PlanT['picks'] = { ...plan.picks }
  for (const [code, keys] of Object.entries(prev.picks)) {
    if (picks[code]) continue
    const u = tt.units.find((x) => x.code === code)
    if (!u) continue
    const wanted = keys.map((k) => k.split('|').slice(1).join('|'))
    const match = u.sessions.filter((s) => wanted.includes(`${s.note ?? ''}|${s.tags.join(',')}`))
    const chosen = (match.length ? match : u.sessions.length === 1 ? u.sessions : []).map(sessionKey)
    if (chosen.length) picks[code] = chosen
  }
  return { plan: { ...plan, picks, reminders: prev.reminders }, n: Object.keys(picks).length - Object.keys(plan.picks).length }
}

export default function App() {
  const [route, setRoute] = useState<Route>(readHash)
  const [tt, setTt] = useState<Timetable | null>(null)
  const [plan, setPlanState] = useState<PlanT | null>(null)
  const [reading, setReading] = useState<Reading | null>(null)
  const [sheet, setSheet] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const [online, setOnline] = useState(navigator.onLine)
  const [stuck, setStuck] = useState(false)
  const toastTimer = useRef<number>(0)

  const toast = useCallback((s: string) => {
    setMsg(s)
    clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setMsg(null), 3600)
  }, [])

  useEffect(() => {
    const onHash = () => setRoute(readHash())
    const on = () => setOnline(true)
    const off = () => setOnline(false)
    const onScroll = () => setStuck(scrollY > 4)
    addEventListener('hashchange', onHash)
    addEventListener('online', on)
    addEventListener('offline', off)
    addEventListener('scroll', onScroll, { passive: true })
    return () => {
      removeEventListener('hashchange', onHash)
      removeEventListener('online', on)
      removeEventListener('offline', off)
      removeEventListener('scroll', onScroll)
    }
  }, [])

  // load the timetable a route points at
  useEffect(() => {
    if (route.name === 'home') return
    if (tt?.id === route.id && plan?.ttId === route.id) return
    let live = true
    ;(async () => {
      const t = await loadTimetable(route.id)
      if (!live) return
      if (!t) return go({ name: 'home' })
      setTt(t)
      setPlanState(await loadPlan(t.id))
    })()
    return () => { live = false }
  }, [route])

  useEffect(() => { scrollTo({ top: 0 }) }, [route.name])

  const setPlan = useCallback((p: PlanT) => {
    setPlanState(p)
    savePlan(p)
  }, [])

  async function openTimetable(incoming: Timetable) {
    let t = incoming
    const d = await dedupe(incoming)
    let p = await loadPlan(t.id)
    if (d.kind === 'same') {
      t = d.existing
      p = await loadPlan(t.id)
      toast('You already have this timetable. Opened your saved copy.')
    } else if (d.kind === 'older') {
      t = d.existing
      p = await loadPlan(t.id)
      toast(`You already have a newer version of this timetable${t.status === 'final' ? ' (the final one)' : ''}. Opened that instead.`)
    } else {
      await saveTimetable(t)
      if (d.kind === 'replaces') {
        let moved = 0
        for (const old of d.previous) {
          const r = carryPicks(t, await loadPlan(old.id), p)
          p = r.plan
          moved += r.n
          await forget(old.id)
        }
        await savePlan(p)
        toast(moved ? `Replaced your older copy and brought over ${plural(moved, 'unit')}.` : 'Replaced your older copy of this timetable.')
      }
    }
    setTt(t)
    setPlanState(p)
    go({ name: Object.keys(p.picks).length ? 'plan' : 'pick', id: t.id })
  }

  async function onLibrary(e: LibraryEntry) {
    try {
      const cached = await loadTimetable(e.id)
      await openTimetable(cached ?? (await getFromLibrary(e.id)))
    } catch {
      toast('Couldn’t download that timetable. Check your connection, or add the PDF yourself.')
    }
  }

  /** ask first: exam or teaching timetable. Exam timetables can skip the slower teaching-timetable pass. */
  function onFile(f: File) {
    scrollTo({ top: 0 })
    if (!/\.pdf$/i.test(f.name) && f.type !== 'application/pdf') {
      setReading({ name: f.name, done: 0, total: 0, error: 'That file isn’t a PDF.' })
      return
    }
    setReading({ name: f.name, done: 0, total: 0, file: f })
  }

  async function readAs(f: File, kind: TimetableT['kind']) {
    setReading({ name: f.name, done: 0, total: 0 })
    try {
      const progress = (done: number, total: number) => setReading({ name: f.name, done, total })
      let switched = false
      let t = await parsePdfFile(f, kind, progress)
      const dated = t.units.some((u) => u.sessions.some((s) => s.date))
      if (kind === 'exam' && t.units.length && !dated) {
        // weekdays only, so it is a teaching timetable after all: read it again properly
        switched = true
        t = await parsePdfFile(f, 'class', progress)
      } else if (kind === 'class' && dated) t = { ...t, kind: 'exam' }
      if (!t.units.length) throw new Error('No unit codes found in this PDF.')
      const days = new Set(t.units.flatMap((u) => u.sessions.map((s) => s.date || `w${s.day}`))).size
      const weekly = t.units.some((u) => u.sessions.some((s) => !s.date))
      toast(switched ? `No dates in it, so it’s read as a teaching timetable: ${plural(t.units.length, 'unit')}.` : weekly ? `Found ${plural(t.units.length, 'unit')}, taught across ${plural(days, 'weekday')}.` : `Found ${plural(t.units.length, 'unit')} across ${plural(days, 'day')}.`)
      await openTimetable(t)
      setReading(null)
    } catch (err) {
      const message = err instanceof Error && /PDF|unit codes/.test(err.message) ? err.message : 'This PDF couldn’t be read.'
      setReading({ name: f.name, done: 0, total: 0, error: message })
    }
  }

  const view: { key: string; node: React.ReactNode } = reading
    ? { key: 'reading', node: <Reading {...reading} onKind={(k) => reading.file && readAs(reading.file, k)} onBack={() => setReading(null)} /> }
    : route.name === 'home' || !tt || !plan || tt.id !== route.id
      ? { key: route.name === 'home' ? 'home' : 'loading', node: route.name === 'home' ? <Home online={online} onLibrary={onLibrary} onFile={onFile} onOpen={(id) => go({ name: 'plan', id })} /> : null }
      : route.name === 'pick'
        ? { key: 'pick', node: <Picker tt={tt} plan={plan} setPlan={setPlan} onBack={() => go({ name: 'home' })} onDone={() => go({ name: 'plan', id: tt.id })} onCalendar={() => setSheet(true)} /> }
        : route.name === 'table'
          ? { key: 'table', node: <TableMaker tt={tt} plan={plan} setPlan={setPlan} onBack={() => go({ name: 'plan', id: tt.id })} toast={toast} /> }
          : { key: 'plan', node: <Plan tt={tt} plan={plan} online={online} onBack={() => go({ name: 'home' })} onEdit={() => go({ name: 'pick', id: tt.id })} onTable={() => go({ name: 'table', id: tt.id })} onCalendar={() => setSheet(true)} toast={toast} /> }

  return (
    <MotionConfig reducedMotion="user">
      <div className="shell">
        <header className="top" data-stuck={stuck}>
          <button className="mark" onClick={() => { setReading(null); go({ name: 'home' }) }} aria-label="e-Ratibu, start page">
            <Mark /> e-ratibu
          </button>
          {!online && <span className="top-meta"><i className="dot-live dot-off" />Offline</span>}
        </header>
        <main style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={view.key} {...screen} style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
              {view.node}
            </motion.div>
          </AnimatePresence>
        </main>
        {route.name === 'home' && !reading && (
          <footer className="foot">
            <span>e-Ratibu isn’t run by any school. Check the official timetable before the day.</span>
            <span>Works offline once opened</span>
          </footer>
        )}
      </div>
      <AnimatePresence>
        {sheet && tt && plan && <ReminderSheet tt={tt} plan={plan} setPlan={setPlan} onClose={() => setSheet(false)} toast={toast} />}
      </AnimatePresence>
      <AnimatePresence>
        {msg && (
          <motion.div className="toast" role="status" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 4 }} transition={{ duration: 0.2 }}>
            {msg}
          </motion.div>
        )}
      </AnimatePresence>
    </MotionConfig>
  )
}
