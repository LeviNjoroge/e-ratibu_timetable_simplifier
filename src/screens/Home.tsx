import { useEffect, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import type { Timetable } from '../parser/types'
import type { Plan } from '../lib/model'
import { pickedSessions } from '../lib/model'
import { searchLibrary, type LibraryEntry } from '../lib/library'
import { listSaved } from '../lib/store'
import { dateShort, nextDate, plural, sessionInstant, span, time12 } from '../lib/format'
import { ArrowRight, Search, Upload } from '../ui/icons'
import { ease, easeEnter } from '../ui/motion'

interface Props {
  online: boolean
  onLibrary: (e: LibraryEntry) => void
  onFile: (f: File) => void
  onOpen: (ttId: string) => void
}

const enter = (i: number) => ({
  initial: { opacity: 0, y: 14 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.6, delay: 0.08 * i, ease: easeEnter } },
})

function LibrarySearch({ online, onPick }: { online: boolean; onPick: (e: LibraryEntry) => void }) {
  const [q, setQ] = useState('')
  const [state, setState] = useState<{ q: string; list: LibraryEntry[] } | 'error' | null>(null)
  const timer = useRef(0)

  useEffect(() => {
    clearTimeout(timer.current)
    const term = q.trim()
    if (term.length < 2 || !online) { setState(null); return }
    const ctl = new AbortController()
    timer.current = window.setTimeout(() => {
      searchLibrary(term, ctl.signal).then((list) => setState({ q: term, list })).catch((e) => e.name !== 'AbortError' && setState('error'))
    }, 220)
    return () => ctl.abort()
  }, [q, online])

  return (
    <div style={{ display: 'grid', gap: 12 }}>
      <label className="search">
        <Search />
        <span className="sr">Search shared timetables by school</span>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={online ? 'School or campus, e.g. Kisii' : 'You’re offline'}
          disabled={!online}
          style={{ textTransform: 'none', fontFamily: 'var(--f-text)' }}
          autoComplete="off"
          enterKeyHint="search"
        />
      </label>
      <AnimatePresence mode="popLayout" initial={false}>
        {!online ? (
          <motion.p key="off" className="small" style={{ margin: 0 }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            Searching needs a connection. Timetables you’ve opened before are saved on this phone.
          </motion.p>
        ) : state === 'error' ? (
          <motion.p key="err" className="small" style={{ margin: 0 }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            Can’t reach the shared timetables right now. You can still add the PDF yourself.
          </motion.p>
        ) : state && state.list.length === 0 ? (
          <motion.p key="none" className="small" style={{ margin: 0 }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            Nobody has shared a timetable for “{state.q}” yet. Add the PDF, and you can share it so the rest of your class finds it here.
          </motion.p>
        ) : state ? (
          <motion.div key={'r' + state.q} style={{ display: 'grid', gap: 8 }} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2, ease }}>
            {state.list.map((e) => (
              <button className="tt-card" key={e.id} onClick={() => onPick(e)}>
                <strong>{e.institution ?? e.title}</strong>
                <span className="meta">
                  <span className={`pill pill--${e.status === 'draft' ? 'draft' : 'final'}`}>{e.status === 'draft' ? 'Draft' : e.status === 'final' ? 'Final' : 'Timetable'}</span>
                  <span>{e.kind === 'exam' ? 'Exams' : 'Classes'}{e.from && e.to ? <>, {span(e.from, e.to)} {e.to.slice(0, 4)}</> : ', every week'}</span>
                  <span>{plural(e.units, 'unit')}</span>
                  {e.opens > 0 && <span>opened {plural(e.opens, 'time')}</span>}
                </span>
                <span className="go"><ArrowRight /></span>
              </button>
            ))}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  )
}

export function Home({ online, onLibrary, onFile, onOpen }: Props) {
  const [saved, setSaved] = useState<{ tt: Timetable; plan: Plan | undefined }[]>([])
  const [over, setOver] = useState(false)

  useEffect(() => { listSaved().then(setSaved) }, [])
  const yours = saved.filter((s) => s.plan && Object.keys(s.plan.picks).length)

  return (
    <div className="home">
      <header className="hero">
        <motion.h1 className="h1" {...enter(0)}>The whole timetable, cut down to your units.</motion.h1>
        <motion.p className="lead" {...enter(1)}>
          Add the timetable PDF your school sent, tick the units you take, and get one short list with days, times and rooms. Send it to
          your calendar with reminders. The PDF is read on your phone, so it works offline.
        </motion.p>
      </header>

      {yours.length > 0 && (
        <motion.section className="panel" {...enter(2)} aria-labelledby="yours">
          <h2 className="h2" id="yours">Your timetables</h2>
          {yours.map(({ tt, plan }) => {
            const list = pickedSessions(tt, plan!)
            const now = new Date()
            const next = list
              .map((p) => ({ ...p, on: nextDate(p.session, now) }))
              .filter((p) => sessionInstant(p.on, p.session.end) > now)
              .sort((a, b) => (a.on + a.session.start).localeCompare(b.on + b.session.start))[0]
            return (
              <button className="tt-card" key={tt.id} onClick={() => onOpen(tt.id)}>
                <strong>{tt.institution ?? tt.title}</strong>
                <span className="meta">
                  <span>{plural(list.length, tt.kind === 'exam' ? 'paper' : 'class', tt.kind === 'exam' ? 'papers' : 'classes')}</span>
                  {next && <span>Next: <span className="mono">{next.session.unit}</span>, {dateShort(next.on)} {time12(next.session.start)}</span>}
                </span>
                <span className="go"><ArrowRight /></span>
              </button>
            )
          })}
        </motion.section>
      )}

      <motion.div className="choices" {...enter(yours.length ? 3 : 2)}>
        <section className="panel" aria-labelledby="own">
          <h2 className="h2" id="own">Add your timetable</h2>
          <div
            className="drop"
            data-over={over}
            onDragOver={(e) => { e.preventDefault(); setOver(true) }}
            onDragLeave={() => setOver(false)}
            onDrop={(e) => {
              e.preventDefault()
              setOver(false)
              const f = e.dataTransfer.files[0]
              if (f) onFile(f)
            }}
          >
            <input
              id="pdf-input"
              type="file"
              accept="application/pdf,.pdf"
              onChange={(e) => { const f = e.target.files?.[0]; if (f) onFile(f); e.target.value = '' }}
            />
            <span className="drop-icon"><Upload /></span>
            <div>
              <label htmlFor="pdf-input" style={{ fontWeight: 700 }}>Choose the PDF</label>
              <p className="small" style={{ margin: '4px 0 0' }}>From WhatsApp, email or the portal. It stays on this device.</p>
            </div>
          </div>
        </section>

        <section className="panel" aria-labelledby="shared">
          <div className="panel-head">
            <h2 className="h2" id="shared">Shared by classmates</h2>
            <span className="top-meta"><i className={`dot-live${online ? '' : ' dot-off'}`} />{online ? 'Online' : 'Offline'}</span>
          </div>
          <p className="small" style={{ margin: 0 }}>Someone in your class may already have added it. Search by school.</p>
          <LibrarySearch online={online} onPick={onLibrary} />
        </section>
      </motion.div>

      <section aria-labelledby="how">
        <h2 className="sr" id="how">How it works</h2>
        <ol className="how" style={{ padding: 0, margin: 0 }}>
          <li><span className="n">01</span><div><strong>Add the timetable</strong><p>Open the PDF, or pick one a classmate already shared.</p></div></li>
          <li><span className="n">02</span><div><strong>Tick your units</strong><p>Search by code, or paste your whole unit list at once.</p></div></li>
          <li><span className="n">03</span><div><strong>Get reminded</strong><p>A day before and an hour before by default. Set your own if you like.</p></div></li>
        </ol>
      </section>
    </div>
  )
}
