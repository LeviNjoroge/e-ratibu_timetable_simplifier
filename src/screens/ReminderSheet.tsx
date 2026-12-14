import { useEffect, useRef, useState } from 'react'
import { motion } from 'motion/react'
import type { Timetable } from '../parser/types'
import { guessTerm, pickedSessions, type Offset, type Plan } from '../lib/model'
import { buildIcs, downloadIcs, googleLink, offsetLabel, offsets } from '../lib/ics'
import { countItems, isWeekly, plural, time12, whenShort } from '../lib/format'
import { Chevron, Close, Plus, Trash } from '../ui/icons'
import { ease, easeEnter } from '../ui/motion'

interface Props {
  tt: Timetable
  plan: Plan
  setPlan: (p: Plan) => void
  onClose: () => void
  toast: (s: string) => void
}

export function ReminderSheet({ tt, plan, setPlan, onClose, toast }: Props) {
  const r = plan.reminders
  const set = (next: Partial<typeof r>) => setPlan({ ...plan, reminders: { ...r, ...next } })
  const list = pickedSessions(tt, plan)
  const ref = useRef<HTMLDivElement>(null)
  const [wide] = useState(() => matchMedia('(min-width: 720px)').matches)

  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null
    ref.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
      prev?.focus()
    }
  }, [onClose])

  function updateCustom(i: number, o: Offset | null) {
    const custom = [...r.custom]
    if (o) custom[i] = o
    else custom.splice(i, 1)
    set({ custom })
  }

  const count = offsets(r).length
  const weekly = list.some((p) => isWeekly(p.session))
  const term = plan.term ?? guessTerm(tt)
  const setTerm = (patch: Partial<typeof term>) => setPlan({ ...plan, term: { ...term, ...patch } })
  const termOk = !weekly || (!!term.start && !!term.end && term.start <= term.end)

  function download() {
    const ics = buildIcs(tt, list.map((p) => p.session), r, weekly ? term : undefined)
    const slug = (tt.institution ?? 'timetable').toLowerCase().replace(/\W+/g, '-')
    downloadIcs(`${slug}-${tt.kind === 'exam' ? 'exams' : 'classes'}.ics`, ics)
    toast(`Calendar file saved with ${plural(list.length, weekly ? 'weekly event' : 'event')}. Open it to add them.`)
    onClose()
  }

  return (
    <>
      <motion.div className="scrim" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} />
      <motion.div
        ref={ref}
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="sheet-title"
        tabIndex={-1}
        initial={wide ? { opacity: 0, scale: 0.97 } : { y: '100%' }}
        animate={wide ? { opacity: 1, scale: 1, transition: { duration: 0.26, ease: easeEnter } } : { y: 0, transition: { duration: 0.36, ease: easeEnter } }}
        exit={wide ? { opacity: 0, scale: 0.98, transition: { duration: 0.14, ease } } : { y: '100%', transition: { duration: 0.22, ease } }}
        drag={wide ? false : 'y'}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0, bottom: 0.6 }}
        onDragEnd={(_, info) => { if (info.offset.y > 120 || info.velocity.y > 600) onClose() }}
      >
        <div className="grab" />
        <div className="sheet-body">
          <div className="panel-head">
            <h2 className="h2" id="sheet-title">Add to calendar</h2>
            <button className="x" onClick={onClose} aria-label="Close"><Close /></button>
          </div>
          <p className="small" style={{ margin: 0 }}>
            {countItems(tt.kind, list.length)}, each with {count ? plural(count, 'reminder') : 'no reminders'}.
          </p>

          {weekly && (
            <fieldset className="term">
              <legend className="eyebrow">Classes repeat every week</legend>
              <label>
                <span className="small">From</span>
                <input type="date" value={term.start} max={term.end} onChange={(e) => setTerm({ start: e.target.value })} />
              </label>
              <label>
                <span className="small">Until</span>
                <input type="date" value={term.end} min={term.start} onChange={(e) => setTerm({ end: e.target.value })} />
              </label>
            </fieldset>
          )}

          <div className="opts">
            <div className="opt">
              <label htmlFor="r-day">1 day before</label>
              <span className="switch"><input id="r-day" type="checkbox" checked={r.dayBefore} onChange={(e) => set({ dayBefore: e.target.checked })} /><i /></span>
            </div>
            <div className="opt">
              <label htmlFor="r-hour">1 hour before</label>
              <span className="switch"><input id="r-hour" type="checkbox" checked={r.hourBefore} onChange={(e) => set({ hourBefore: e.target.checked })} /><i /></span>
            </div>
            {r.custom.map((c, i) => (
              <motion.div className="opt" key={i} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.2 }}>
                <div className="custom">
                  <input
                    type="number"
                    min={1}
                    max={60}
                    inputMode="numeric"
                    aria-label="How many"
                    value={c.amount || ''}
                    onChange={(e) => updateCustom(i, { ...c, amount: Math.max(0, Math.min(60, +e.target.value)) })}
                  />
                  <select aria-label="Unit" value={c.unit} onChange={(e) => updateCustom(i, { ...c, unit: e.target.value as Offset['unit'] })}>
                    <option value="m">minutes</option>
                    <option value="h">hours</option>
                    <option value="d">days</option>
                  </select>
                  <span className="small">before</span>
                </div>
                <button className="x" onClick={() => updateCustom(i, null)} aria-label={`Remove ${offsetLabel(c)}`}><Trash /></button>
              </motion.div>
            ))}
          </div>
          <div>
            <button className="btn btn--quiet btn--sm" onClick={() => set({ custom: [...r.custom, { amount: 3, unit: 'd' }] })}>
              <Plus /> Another reminder
            </button>
          </div>

          <button className="btn btn--block" onClick={download} disabled={!list.length || !termOk}>Save calendar file</button>
          <p className="tiny" style={{ margin: '-8px 0 0' }}>
            Opens in Google Calendar, Apple Calendar or Outlook. The reminders go in with each one, so they ring even when this page is closed.
          </p>

          <details>
            <summary><Chevron /> Or add them one at a time to Google Calendar</summary>
            <div className="gcal" style={{ marginTop: 8 }}>
              {list.map(({ session: s, key }) => (
                <a key={key + s.unit} href={googleLink(s, tt, weekly ? term : undefined)} target="_blank" rel="noreferrer">
                  <span><span className="mono">{s.unit}</span> · {whenShort(s)}, {time12(s.start)}</span>
                  <span>Add</span>
                </a>
              ))}
            </div>
            <p className="tiny">Google Calendar adds its own default reminder to these instead of the ones above.</p>
          </details>
        </div>
      </motion.div>
    </>
  )
}
