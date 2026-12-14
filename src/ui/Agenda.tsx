import { motion, AnimatePresence } from 'motion/react'
import type { Timetable } from '../parser/types'
import { clashes, type Picked } from '../lib/model'
import { dayKey, dayNum, dayShort, monthShort, parseISO, range, weekdayLong, weekdayShort } from '../lib/format'
import { Alert } from './icons'
import { easeEnter } from './motion'

export function groupByDay(list: Picked[]) {
  const days: { date: string; items: Picked[] }[] = []
  for (const p of list) {
    const last = days[days.length - 1]
    const k = dayKey(p.session)
    if (last && last.date === k) last.items.push(p)
    else days.push({ date: k, items: [p] })
  }
  return days
}

export function AgendaList({ tt, list, compact = false, multiSlot }: { tt: Timetable; list: Picked[]; compact?: boolean; multiSlot: Set<string> }) {
  const clash = clashes(list)
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const days = groupByDay(list)
  return (
    <div className={`days${compact ? ' mini' : ''}`}>
      <AnimatePresence initial={false}>
        {days.map(({ date, items }) => (
          <motion.section
            layout="position"
            key={date}
            className="day"
            data-past={!date.startsWith('w') && parseISO(date) < today}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, transition: { duration: 0.24, ease: easeEnter } }}
            exit={{ opacity: 0, transition: { duration: 0.12 } }}
            aria-label={date.startsWith('w') ? `${weekdayLong(+date.slice(1))}s` : `${dayShort(date)} ${dayNum(date)} ${monthShort(date)}`}
          >
            {date.startsWith('w') ? (
              <div className="day-label" data-weekly aria-hidden>
                <span className="d">{weekdayShort(+date.slice(1))}</span>
                <span className="w">every week</span>
              </div>
            ) : (
              <div className="day-label" aria-hidden>
                <span className="d">{dayNum(date).padStart(2, '0')}</span>
                <span className="w">{dayShort(date)} {monthShort(date)}</span>
              </div>
            )}
            <div>
              {items.map(({ session: s, key }) => (
                <motion.article layout="position" className="paper" key={key + s.unit}>
                  <span className="t">{range(s.start, s.end)}</span>
                  <span className="u">
                    {s.unit}
                    {s.online && <span className="pill">Online</span>}
                    {s.note && <span className="pill">{s.note}</span>}
                    {!s.note && s.tags.map((t) => <span className="pill" key={t}>{t}</span>)}
                    {clash.has(key + s.unit) && <span className="pill pill--warn">Clash</span>}
                  </span>
                  {!compact && (
                    <>
                      <span className="where">
                        {s.online ? 'Online' : s.venue ? titleVenue(s.venue) : ''}
                        {s.with.length > 0 && <> · same paper as {s.with.join(', ')}</>}
                      </span>
                      {s.rooms.length > 0 && (
                        <div className="rooms" aria-label="Rooms">
                          {s.rooms.map((r) => <span key={r}>{r.replace(/^KSU\s*/, '')}</span>)}
                        </div>
                      )}
                      {multiSlot.has(s.unit) && (
                        <span className="note"><Alert size={15} /> {s.unit} is listed in more than one slot in this {tt.status === 'draft' ? 'draft' : 'timetable'}. Check with your department which one is yours.</span>
                      )}
                      {clash.has(key + s.unit) && (
                        <span className="note"><Alert size={15} /> Overlaps with another unit you picked.</span>
                      )}
                    </>
                  )}
                </motion.article>
              ))}
            </div>
          </motion.section>
        ))}
      </AnimatePresence>
    </div>
  )
}

export const titleVenue = (v: string) =>
  v.split(' · ').map((x) => x.toLowerCase().replace(/\b(ict|lms)\b/, (m: string) => m.toUpperCase()).replace(/\binperson\b/, 'in person').replace(/(^|\s)([a-z])/g, (_, a, b) => a + b.toUpperCase())).join(' · ')
