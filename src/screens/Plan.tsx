import { useEffect, useMemo, useState } from 'react'
import { motion } from 'motion/react'
import type { Timetable } from '../parser/types'
import { pickedSessions, type Plan as PlanT } from '../lib/model'
import { countItems, dateShort, isWeekly, nextDate, sessionInstant, span, time12, untilText, whenShort } from '../lib/format'
import { isShared, markShared, shareToLibrary } from '../lib/library'
import { sessionLocation } from '../lib/ics'
import { AgendaList } from '../ui/Agenda'
import { Alert, ArrowLeft, Calendar, Pencil, Share, Table } from '../ui/icons'
import { easeEnter } from '../ui/motion'

interface Props {
  tt: Timetable
  online: boolean
  plan: PlanT
  onBack: () => void
  onEdit: () => void
  onTable: () => void
  onCalendar: () => void
  toast: (s: string) => void
}

export function Plan({ tt, online, plan, onBack, onEdit, onTable, onCalendar, toast }: Props) {
  const list = pickedSessions(tt, plan)
  const multiSlot = useMemo(() => new Set(tt.units.filter((u) => u.multiSlot).map((u) => u.code)), [tt])
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60_000)
    return () => clearInterval(t)
  }, [])

  const [shared, setShared] = useState(() => isShared(tt.id))
  const [sending, setSending] = useState(false)
  async function toLibrary() {
    setSending(true)
    try {
      const r = await shareToLibrary(tt)
      markShared(tt.id)
      setShared(true)
      toast(r.existed ? (r.kept === 'existing' ? 'A newer version is already shared, so that one stays.' : 'A classmate already shared this one. It’s in the library.') : r.replaced ? 'Shared. It replaced an older version in the library.' : 'Shared. Classmates can now find it by searching for your school.')
    } catch (e) {
      toast(e instanceof Error && e.message !== 'library' ? e.message : 'Couldn’t share it right now. Try again when you’re online.')
    } finally {
      setSending(false)
    }
  }

  const weekly = list.some((p) => isWeekly(p.session))
  const upcoming = list
    .map((p) => ({ ...p, on: nextDate(p.session, now) }))
    .filter((p) => sessionInstant(p.on, p.session.end) > now)
    .sort((a, b) => (a.on + a.session.start).localeCompare(b.on + b.session.start))
  const next = upcoming[0]
  const until = next ? untilText(sessionInstant(next.on, next.session.start), now) : null
  const dates = list.map((p) => p.session.date).filter(Boolean)
  const spread = weekly ? `${countItems(tt.kind, list.length)} a week` : dates.length ? `${countItems(tt.kind, list.length)} over ${span(dates[0], dates[dates.length - 1])}` : ''

  async function share() {
    const text = [
      `My ${tt.kind === 'exam' ? 'exams' : 'classes'}${tt.institution ? `, ${tt.institution}` : ''}${tt.status === 'draft' ? ' (draft timetable)' : ''}`,
      '',
      ...list.map(({ session: s }) => `${whenShort(s)}  ${time12(s.start)}  ${s.unit}  ${sessionLocation(s)}`),
    ].join('\n')
    try {
      if (navigator.share) await navigator.share({ text })
      else {
        await navigator.clipboard.writeText(text)
        toast('Copied. Paste it anywhere.')
      }
    } catch {
      /* closed the share sheet */
    }
  }

  return (
    <div className="agenda">
      <div className="subhead">
        <button className="icon-btn" onClick={onBack} aria-label="Back to start"><ArrowLeft /></button>
        <div className="t">
          <span className="eyebrow">{tt.institution}</span>
          <h1>My {tt.kind === 'exam' ? 'exams' : 'classes'}</h1>
        </div>
      </div>

      <div style={{ display: 'grid', gap: 28, maxWidth: 720 }}>
        <motion.div className="next" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: easeEnter }}>
          {next && until ? (
            <>
              <div className="big">
                <span className="num">{until.n}</span>
                <span className="unit">{until.unit} to<br /><span className="mono" style={{ fontSize: 20 }}>{next.session.unit}</span></span>
              </div>
              <span className="small">{dateShort(next.on)} at {time12(next.session.start)} · {spread}</span>
            </>
          ) : next ? (
            <>
              <div className="big"><span className="unit">Happening now: <span className="mono">{next.session.unit}</span></span></div>
            </>
          ) : !list.length ? (
            <div className="big"><span className="unit">Nothing picked yet.</span></div>
          ) : (
            <div className="big"><span className="unit">All done. Everything on this list is behind you.</span></div>
          )}
        </motion.div>

        {tt.status === 'draft' && (
          <div className="banner">
            <Alert />
            <span>This is a draft timetable. Days, times and rooms can still move. When the final version is out, open it here and your units carry over.</span>
          </div>
        )}

        <div className="actions">
          <button className="btn" onClick={onCalendar}><Calendar /> Add to calendar</button>
          <button className="icon-btn" style={{ width: 48, height: 48 }} onClick={share} aria-label="Share list"><Share /></button>
          <button className="icon-btn" style={{ width: 48, height: 48 }} onClick={onEdit} aria-label="Change units"><Pencil /></button>
          <button className="btn btn--ghost" style={{ gridColumn: '1 / -1' }} onClick={onTable}><Table /> Make a table to print or share</button>
        </div>

        <AgendaList tt={tt} list={list} multiSlot={multiSlot} />

        {!shared && (
          <section className="share-card" aria-labelledby="share-h">
            <div>
              <h2 className="h2" id="share-h" style={{ fontSize: 19 }}>Save your class the trouble</h2>
              <p className="small" style={{ margin: '4px 0 0' }}>
                Share this timetable so classmates can find it by school name. Only the timetable is shared, not your units.
              </p>
            </div>
            <button className="btn btn--ghost btn--sm" onClick={toLibrary} disabled={!online || sending}>
              {sending ? 'Sharing…' : online ? 'Share timetable' : 'Offline'}
            </button>
          </section>
        )}

        {tt.notices.length > 0 && (
          <section className="notices" aria-label="Printed on the timetable">
            <span className="eyebrow">Printed on the timetable</span>
            {tt.notices.map((n) => <p key={n}>{n}</p>)}
          </section>
        )}
        <p className="tiny" style={{ margin: 0 }}>
          From “{tt.source.name}”, {tt.source.pages} pages. Always check the official timetable before the day.
        </p>
      </div>
    </div>
  )
}
