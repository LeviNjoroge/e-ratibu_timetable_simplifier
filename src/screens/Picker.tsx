import { useDeferredValue, useMemo, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import type { Timetable, UnitEntry } from '../parser/types'
import { searchKey } from '../parser/codes'
import { pickedSessions, sessionKey, type Plan } from '../lib/model'
import { countItems, dayKey, itemWord, plural, range, time12, whenShort } from '../lib/format'
import { AgendaList, titleVenue } from '../ui/Agenda'
import { ArrowLeft, ArrowRight, Check, Close, Search } from '../ui/icons'
import { ease, easeEnter } from '../ui/motion'

interface Props {
  tt: Timetable
  plan: Plan
  setPlan: (p: Plan) => void
  onBack: () => void
  onDone: () => void
  onCalendar: () => void
}

const CODE_G = /\b([A-Z]{2,5})\s*[-]?\s*(\d{3,5}[A-Z]?|[A-Z]\d{3})\b/g
const LIMIT = 60

export function Picker({ tt, plan, setPlan, onBack, onDone, onCalendar }: Props) {
  const [q, setQ] = useState('')
  const dq = useDeferredValue(q)
  const [open, setOpen] = useState<string | null>(null)
  const [choosing, setChoosing] = useState<string[]>([])
  const inputRef = useRef<HTMLInputElement>(null)

  const byCode = useMemo(() => new Map(tt.units.map((u) => [u.code, u])), [tt])
  const index = useMemo(() => tt.units.map((u) => ({ u, k: searchKey(u.code) })), [tt])
  const prefixes = useMemo(() => {
    const m = new Map<string, number>()
    for (const u of tt.units) { const p = u.code.split(' ')[0]; m.set(p, (m.get(p) ?? 0) + 1) }
    return [...m].sort((a, b) => b[1] - a[1]).slice(0, 30)
  }, [tt])
  const multiSlot = useMemo(() => new Set(tt.units.filter((u) => u.multiSlot).map((u) => u.code)), [tt])

  const pasted = useMemo(() => {
    const found = [...dq.toUpperCase().matchAll(CODE_G)].map((m) => `${m[1]} ${m[2]}`)
    return [...new Set(found)]
  }, [dq])
  const bulk = pasted.length >= 2
  const bulkHits = bulk ? pasted.filter((c) => byCode.has(c)) : []
  const bulkNew = bulkHits.filter((c) => !plan.picks[c])
  const bulkMissing = bulk ? pasted.filter((c) => !byCode.has(c)) : []

  const key = searchKey(dq)
  const picked = Object.keys(plan.picks)
  const results: UnitEntry[] = useMemo(() => {
    if (bulk) return bulkHits.map((c) => byCode.get(c)!)
    if (!key && choosing.length) return choosing.map((c) => byCode.get(c)!)
    if (!key) return picked.map((c) => byCode.get(c)).filter(Boolean) as UnitEntry[]
    const starts: UnitEntry[] = []
    const has: UnitEntry[] = []
    for (const { u, k } of index) {
      if (k.startsWith(key)) starts.push(u)
      else if (key.length >= 3 && k.includes(key)) has.push(u)
    }
    return [...starts, ...has]
  }, [key, bulk, index, plan.picks, choosing])

  const list = pickedSessions(tt, plan)

  function setPicks(code: string, keys: string[] | null) {
    const picks = { ...plan.picks }
    if (keys && keys.length) picks[code] = keys
    else delete picks[code]
    setPlan({ ...plan, picks })
  }

  function toggle(u: UnitEntry) {
    if (u.sessions.length === 1) {
      setPicks(u.code, plan.picks[u.code] ? null : [sessionKey(u.sessions[0])])
      return
    }
    setOpen(open === u.code ? null : u.code)
  }

  /** units split by school or group need the student to choose their sitting */
  const needsChoice = (u: UnitEntry) =>
    u.sessions.length > 1 &&
    (u.sessions.some((s) => s.note || s.tags.length) || new Set(u.sessions.map((s) => dayKey(s) + s.start)).size < u.sessions.length)

  function addAll() {
    const picks = { ...plan.picks }
    const choose: string[] = []
    for (const c of bulkHits) {
      const u = byCode.get(c)!
      if (picks[c]) continue
      if (needsChoice(u)) choose.push(c)
      else picks[c] = u.sessions.map(sessionKey)
    }
    setPlan({ ...plan, picks })
    setQ('')
    setChoosing(choose)
    setOpen(choose[0] ?? null)
  }

  const activePrefix = /^[A-Z]{2,5}$/.test(dq.trim().toUpperCase()) ? dq.trim().toUpperCase() : null

  return (
    <div className="pick">
      <div className="pick-main">
        <div className="subhead">
          <button className="icon-btn" onClick={onBack} aria-label="Back to start"><ArrowLeft /></button>
          <div className="t">
            <span className="eyebrow">{tt.institution}</span>
            <h1>{tt.title}</h1>
          </div>
          {tt.status === 'draft' && <span className="pill pill--draft" style={{ marginLeft: 'auto' }}>Draft</span>}
        </div>

        <div className="search-wrap">
          <label className="search">
            <Search />
            <span className="sr">Search units</span>
            <input
              ref={inputRef}
              value={q}
              onChange={(e) => { setQ(e.target.value); if (choosing.length) setChoosing([]) }}
              placeholder="EAPE 411, or paste your units"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              inputMode="search"
              enterKeyHint="search"
            />
            {q && (
              <button className="clear" onClick={() => { setQ(''); inputRef.current?.focus() }} aria-label="Clear search"><Close size={12} /></button>
            )}
          </label>
          {!bulk && (
            <div className="prefixes" role="group" aria-label="Departments">
              {prefixes.map(([p, n]) => (
                <button key={p} className="chip" aria-pressed={activePrefix === p} onClick={() => setQ(activePrefix === p ? '' : p)}>
                  {p}<span className="c">{n}</span>
                </button>
              ))}
            </div>
          )}
          <AnimatePresence initial={false}>
            {!bulk && !key && choosing.length > 0 && (
              <motion.div className="bulk" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2, ease }}>
                <span>{choosing.length === 1 ? choosing[0] : `${choosing.length} units`} {tt.kind === 'class' ? `${choosing.length === 1 ? 'meets' : 'meet'} at more than one time. Tick the classes you go to.` : `${choosing.length === 1 ? 'is' : 'are'} split by school or group. Pick your sitting below.`}</span>
                <button className="btn btn--sm btn--quiet" onClick={() => { setChoosing([]); setOpen(null) }}>Done</button>
              </motion.div>
            )}
            {bulk && (
              <motion.div className="bulk" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2, ease }}>
                <span>
                  Found <b>{bulkHits.length}</b> of {plural(pasted.length, 'unit')}
                  {bulkMissing.length > 0 && <span className="tiny"> · not on this timetable: {bulkMissing.join(', ')}</span>}
                </span>
                <button className="btn btn--sm" onClick={addAll} disabled={!bulkNew.length}>Add {bulkNew.length}</button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {results.length === 0 ? (
          <div className="empty">
            {key ? (
              <>
                <strong>No unit matches “{dq.trim().toUpperCase()}”</strong>
                <span className="small">Check the code on your registration slip. Some units are listed under a shared code, like BCOM/BBAM.</span>
              </>
            ) : (
              <>
                <strong>Type a unit code to start</strong>
                <span className="small">{plural(tt.units.length, 'unit')} on this timetable. Tap a department above to browse it.</span>
              </>
            )}
          </div>
        ) : (
          <>
            {!key && !bulk && !choosing.length && <p className="eyebrow" style={{ margin: '14px 0 0' }}>Picked</p>}
            <ul className="results">
              {results.slice(0, LIMIT).map((u) => {
                const on = !!plan.picks[u.code]
                const multi = u.sessions.length > 1
                const first = u.sessions[0]
                const sameDay = u.sessions.every((s) => dayKey(s) === dayKey(first))
                const weekly = !first.date
                return (
                  <li key={u.code} data-on={on}>
                    <button className="row" aria-pressed={on} aria-expanded={multi ? open === u.code : undefined} onClick={() => toggle(u)}>
                      <div>
                        <div className="code">{u.code}</div>
                        <div className="when">
                          {multi ? (
                            <span>{weekly ? `${u.sessions.length} classes a week, ${[...new Set(u.sessions.map(whenShort))].join(', ')}` : sameDay ? `${whenShort(first)} · ${u.sessions.length} sittings` : `${u.sessions.length} slots, ${u.sessions.map(whenShort).join(' and ')}`}</span>
                          ) : (
                            <>
                              <span>{whenShort(first)}, {range(first.start, first.end)}</span>
                              <span>{first.online ? 'Online' : first.venue ? titleVenue(first.venue) : ''}</span>
                            </>
                          )}
                          {u.multiSlot && <span style={{ color: 'var(--warn)' }}>Listed twice</span>}
                        </div>
                      </div>
                      <span className="check" aria-hidden>
                        <AnimatePresence initial={false}>
                          {on && (
                            <motion.span initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.4, opacity: 0 }} transition={{ duration: 0.18, ease: easeEnter }} style={{ display: 'grid' }}>
                              <Check />
                            </motion.span>
                          )}
                        </AnimatePresence>
                      </span>
                    </button>
                    <AnimatePresence initial={false}>
                      {multi && open === u.code && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1, transition: { duration: 0.26, ease: easeEnter } }}
                          exit={{ height: 0, opacity: 0, transition: { duration: 0.16, ease } }}
                          style={{ overflow: 'hidden' }}
                        >
                          <div className="sittings" role="group" aria-label={`Sittings for ${u.code}`}>
                            <span className="tiny">{weekly ? 'Tick each class you go to. Groups and modes are listed.' : 'Pick the one for your group or school.'}</span>
                            {u.sessions.map((s) => {
                              const k = sessionKey(s)
                              const sel = plan.picks[u.code]?.includes(k) ?? false
                              const label = weekly
                                ? `${whenShort(s)} ${range(s.start, s.end)}`
                                : s.note ?? (s.tags.join(', ') || (u.sessions.some((o) => o.note || o.tags.length) ? 'Everyone else' : range(s.start, s.end)))
                              const detail = weekly
                                ? [s.tags.join(', '), s.online ? 'Online' : s.venue ? titleVenue(s.venue) : '', s.rooms.join(', ').replace(/KSU\s*/g, '')].filter(Boolean).join(' · ')
                                : `${whenShort(s)}, ${time12(s.start)}${s.venue ? ` · ${titleVenue(s.venue)}` : ''}`
                              return (
                                <button
                                  key={k}
                                  className="sitting"
                                  aria-pressed={sel}
                                  onClick={() => {
                                    const cur = plan.picks[u.code] ?? []
                                    setPicks(u.code, sel ? cur.filter((x) => x !== k) : [...cur, k])
                                  }}
                                >
                                  <span className="box">{sel && <Check size={11} />}</span>
                                  <b>{label}</b>
                                  <span style={{ color: 'var(--ink-2)' }}>{detail}</span>
                                </button>
                              )
                            })}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </li>
                )
              })}
            </ul>
            {results.length > LIMIT && <p className="more">{results.length - LIMIT} more. Keep typing to narrow it down.</p>}
          </>
        )}
      </div>

      <aside className="pick-side" aria-label={`Your ${itemWord(tt.kind)}`}>
        <div className="side-card" style={{ display: 'none' }} data-desktop>
          <div className="panel-head">
            <h2 className="h2">Your {itemWord(tt.kind)}</h2>
            <span className="tiny">{countItems(tt.kind, list.length)}</span>
          </div>
          {list.length ? (
            <AgendaList tt={tt} list={list} compact multiSlot={multiSlot} />
          ) : (
            <p className="small" style={{ margin: 0 }}>Units you tick show up here in date order.</p>
          )}
          <div style={{ display: 'grid', gap: 8 }}>
            <button className="btn btn--block" disabled={!list.length} onClick={onDone}>Open my timetable <ArrowRight /></button>
            <button className="btn btn--ghost btn--block" disabled={!list.length} onClick={onCalendar}>Add to calendar</button>
          </div>
        </div>
      </aside>

      <div className="tray">
        <div className="tray-inner">
          <AnimatePresence initial={false}>
            {picked.length > 0 && (
              <motion.div className="tray-chips" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 30 }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.2, ease }}>
                <AnimatePresence initial={false}>
                  {picked.map((c) => (
                    <motion.button
                      layout
                      key={c}
                      className="tchip"
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.8 }}
                      transition={{ duration: 0.18, ease: easeEnter }}
                      onClick={() => setPicks(c, null)}
                      aria-label={`Remove ${c}`}
                    >
                      {c}<span><Close size={10} /></span>
                    </motion.button>
                  ))}
                </AnimatePresence>
              </motion.div>
            )}
          </AnimatePresence>
          <button className="btn btn--block" disabled={!list.length} onClick={onDone}>
            {list.length ? <>See my timetable · {list.length}</> : 'Tick at least one unit'}
          </button>
        </div>
      </div>
    </div>
  )
}
