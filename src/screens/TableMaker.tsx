import { useMemo, useRef, useState } from 'react'

import { motion, AnimatePresence } from 'motion/react'

import type { Session, Timetable } from '../parser/types'

import { pickedSessions, type Plan, type TableStyle } from '../lib/model'

import { dayKey, dayNum, dayShort, monthShort, span, time12, weekdayLong, weekdayShort } from '../lib/format'

import { titleVenue } from '../ui/Agenda'

import { ArrowLeft } from '../ui/icons'

import { ease } from '../ui/motion'



const ACCENTS = [

  { name: 'Teal', value: '#0d7480' },

  { name: 'Ink', value: '#1f3038' },

  { name: 'Clay', value: '#b4442e' },

  { name: 'Forest', value: '#2f7d4f' },

  { name: 'Cobalt', value: '#2856a8' },

  { name: 'Ochre', value: '#a66a12' },

]



export function defaultStyle(tt: Timetable, plan: Plan): TableStyle {

  const dates = pickedSessions(tt, plan).map((p) => p.session.date).filter(Boolean)

  const when = dates.length ? `${span(dates[0], dates[dates.length - 1])} ${dates[dates.length - 1].slice(0, 4)}` : tt.kind === 'class' ? 'Every week' : ''

  return {

    heading: `My ${tt.kind === 'exam' ? 'exams' : 'classes'}`,

    subheading: [tt.institution, when, tt.status === 'draft' ? 'Draft timetable' : ''].filter(Boolean).join(' · '),

    accent: ACCENTS[0].value,

    layout: 'list',

    clock: '12',

    rooms: true,

    venue: true,

    dark: false,

  }

}



const t24 = (t: string) => t

const fmt = (st: TableStyle) => (t: string) => (st.clock === '24' ? t24(t) : time12(t))

const roomText = (s: Session) => (s.online ? 'Online' : s.rooms.map((r) => r.replace(/^KSU\s*/, '').replace(/ /g, '\u00a0')).join(', '))



const toMin = (t: string) => +t.slice(0, 2) * 60 + +t.slice(3)

const hh = (h: number) => `${String(h % 24).padStart(2, '0')}:00`



/** Days down the side, hours across the top, each class as wide as it is long (like the printed timetable). */

function TimeGrid({ list, st, f }: { list: Session[]; st: TableStyle; f: (t: string) => string }) {

  const h0 = Math.floor(Math.min(...list.map((s) => toMin(s.start))) / 60)

  const h1 = Math.ceil(Math.max(...list.map((s) => toMin(s.end))) / 60)

  const hours = Array.from({ length: Math.max(1, h1 - h0) }, (_, i) => h0 + i)

  const days = [...new Set(list.map(dayKey))]

  const col = (s: Session) => [Math.floor(toMin(s.start) / 60) - h0, Math.max(Math.ceil(toMin(s.end) / 60) - h0, Math.floor(toMin(s.start) / 60) - h0 + 1)]

  return (

    <table className="sd-time-grid" style={{ width: 64 + hours.length * 104 }}>

      <thead>

        <tr>

          <th />

          {hours.map((h) => <th key={h}>{f(hh(h))}</th>)}

        </tr>

      </thead>

      <tbody>

        {days.map((d) => {

          // classes that overlap on the same day go on separate lines

          const lanes: Session[][] = []

          for (const s of list.filter((x) => dayKey(x) === d).sort((a, b) => a.start.localeCompare(b.start))) {

            const lane = lanes.find((l) => col(l[l.length - 1])[1] <= col(s)[0])

            if (lane) lane.push(s)

            else lanes.push([s])

          }

          return lanes.map((lane, li) => {

            const cells: React.ReactNode[] = []

            let c = 0

            for (const s of lane) {

              const [a, b] = col(s)

              for (; c < a; c++) cells.push(<td key={'e' + c} />)

              cells.push(

                <td key={s.unit + s.start} colSpan={b - a}>

                  <div className="sd-cell">

                    <b>{s.unit}</b>

                    <span>{f(s.start)}–{f(s.end)}</span>

                    {st.venue && !s.online && s.venue && <span>{titleVenue(s.venue)}</span>}

                    {st.rooms && <span>{roomText(s)}</span>}

                  </div>

                </td>,

              )

              c = b

            }

            for (; c < hours.length; c++) cells.push(<td key={'e' + c} />)

            const s0 = lane[0]

            return (

              <tr key={d + li} data-first={li === 0}>

                {li === 0 && (

                  <th rowSpan={lanes.length} className="sd-day">

                    {s0.date ? <><b>{dayShort(s0.date)}</b><span>{dayNum(s0.date)} {monthShort(s0.date)}</span></> : <b>{weekdayShort(s0.day!)}</b>}

                  </th>

                )}

                {cells}

              </tr>

            )

          })

        })}

      </tbody>

    </table>

  )

}



function Sheet({ tt, list, st }: { tt: Timetable; list: Session[]; st: TableStyle }) {

  const f = fmt(st)

  const dates = [...new Set(list.map(dayKey))]

  const weekly = list.some((s) => !s.date)

  const starts = [...new Set(list.map((s) => s.start))].sort()

  return (

    <div className="sheet-doc" data-layout={st.layout} data-dark={st.dark} style={{ ['--a' as string]: st.accent }}>

      <header className="sd-head">

        <h2>{st.heading || ' '}</h2>

        {st.subheading && <p>{st.subheading}</p>}

      </header>

      {st.layout === 'time' && list.length ? (

        <TimeGrid list={list} st={st} f={f} />

      ) : st.layout === 'list' ? (

        <table className="sd-table">

          <thead>

            <tr>

              <th>{weekly ? 'Day' : 'Date'}</th>

              <th>Time</th>

              <th>Unit</th>

              {st.venue && <th>Venue</th>}

              {st.rooms && <th>Rooms</th>}

            </tr>

          </thead>

          <tbody>

            {list.map((s, i) => {

              const first = i === 0 || dayKey(list[i - 1]) !== dayKey(s)

              return (

                <tr key={s.unit + dayKey(s) + s.start + (s.note ?? '') + s.tags.join()} data-first={first}>

                  <td className="sd-date">{first ? (s.date ? <><b>{dayShort(s.date)} {dayNum(s.date)}</b> {monthShort(s.date)}</> : <b>{weekdayLong(s.day!)}</b>) : ''}</td>

                  <td className="sd-time">{f(s.start)}–{f(s.end)}</td>

                  <td className="sd-unit">{s.unit}{s.note ? <span> {s.note}</span> : s.tags.length ? <span> {s.tags.join(', ')}</span> : null}</td>

                  {st.venue && <td>{s.online ? '—' : s.venue ? titleVenue(s.venue) : ''}</td>}

                  {st.rooms && <td className="sd-rooms">{roomText(s)}</td>}

                </tr>

              )

            })}

          </tbody>

        </table>

      ) : (

        <table className="sd-grid">

          <thead>

            <tr>

              <th />

              {dates.map((d) => (

                <th key={d}>{d.startsWith('w') ? <b>{weekdayShort(+d.slice(1))}</b> : <><b>{dayShort(d)}</b><span>{dayNum(d)} {monthShort(d)}</span></>}</th>

              ))}

            </tr>

          </thead>

          <tbody>

            {starts.map((t) => (

              <tr key={t}>

                <th className="sd-time">{f(t)}</th>

                {dates.map((d) => {

                  const here = list.filter((s) => dayKey(s) === d && s.start === t)

                  return (

                    <td key={d}>

                      {here.map((s) => (

                        <div className="sd-cell" key={s.unit + (s.note ?? '') + s.tags.join()}>

                          <b>{s.unit}</b>

                          <span>{f(s.start)}–{f(s.end)}</span>

                          {st.venue && !s.online && s.venue && <span>{titleVenue(s.venue)}</span>}

                          {st.rooms && <span>{roomText(s)}</span>}

                        </div>

                      ))}

                    </td>

                  )

                })}

              </tr>

            ))}

          </tbody>

        </table>

      )}

      <footer className="sd-foot">Made with e-Ratibu · check the official timetable before the day</footer>

    </div>

  )

}



export function TableMaker({ tt, plan, setPlan, onBack, toast }: { tt: Timetable; plan: Plan; setPlan: (p: Plan) => void; onBack: () => void; toast: (s: string) => void }) {

  const st = plan.table ?? defaultStyle(tt, plan)

  const set = (patch: Partial<TableStyle>) => setPlan({ ...plan, table: { ...st, ...patch } })

  const list = useMemo(() => pickedSessions(tt, plan).map((p) => p.session), [tt, plan])

  const ref = useRef<HTMLDivElement>(null)

  const [busy, setBusy] = useState(false)



  async function saveImage() {

    if (!ref.current) return

    setBusy(true)

    try {

      const { toPng } = await import('html-to-image')

      const node = ref.current.firstElementChild as HTMLElement

      const url = await toPng(node, { pixelRatio: 2, cacheBust: true, width: node.scrollWidth, height: node.scrollHeight })

      const a = document.createElement('a')

      a.href = url

      a.download = `${(st.heading || 'timetable').toLowerCase().replace(/\W+/g, '-')}.png`

      a.click()

      toast('Image saved.')

    } catch {

      toast('Couldn’t make the image. Try Print instead.')

    } finally {

      setBusy(false)

    }

  }



  return (

    <div className="maker">

      <div className="subhead no-print">

        <button className="icon-btn" onClick={onBack} aria-label="Back to my timetable"><ArrowLeft /></button>

        <div className="t">

          <span className="eyebrow">{tt.institution}</span>

          <h1>Make a table</h1>

        </div>

      </div>



      <div className="maker-grid">

        <form className="controls no-print" onSubmit={(e) => e.preventDefault()}>

          <div className="field">

            <label htmlFor="tm-h">Heading</label>

            <input id="tm-h" value={st.heading} maxLength={60} onChange={(e) => set({ heading: e.target.value })} />

          </div>

          <div className="field">

            <label htmlFor="tm-s">Line under it</label>

            <input id="tm-s" value={st.subheading} maxLength={90} onChange={(e) => set({ subheading: e.target.value })} />

          </div>

          <fieldset className="field">

            <legend>Colour</legend>

            <div className="swatches">

              {ACCENTS.map((a) => (

                <label key={a.value} className="swatch" style={{ ['--s' as string]: a.value }}>

                  <input type="radio" name="accent" checked={st.accent === a.value} onChange={() => set({ accent: a.value })} />

                  <i aria-hidden />

                  <span className="sr">{a.name}</span>

                </label>

              ))}

            </div>

          </fieldset>

          <fieldset className="field">

            <legend>Layout</legend>

            <div className="seg">

              {(['list', 'grid', 'time'] as const).map((l) => (

                <label key={l}><input type="radio" name="layout" checked={st.layout === l} onChange={() => set({ layout: l })} /><span>{l === 'list' ? 'List by date' : l === 'grid' ? 'Grid by day' : 'Grid by time'}</span></label>

              ))}

            </div>

          </fieldset>

          <fieldset className="field">

            <legend>Time</legend>

            <div className="seg">

              {(['12', '24'] as const).map((c) => (

                <label key={c}><input type="radio" name="clock" checked={st.clock === c} onChange={() => set({ clock: c })} /><span>{c === '12' ? '3pm' : '15:00'}</span></label>

              ))}

            </div>

          </fieldset>

          <fieldset className="field">

            <legend>Show</legend>

            <div className="checks">

              <label><input type="checkbox" checked={st.venue} onChange={(e) => set({ venue: e.target.checked })} /> Venue</label>

              <label><input type="checkbox" checked={st.rooms} onChange={(e) => set({ rooms: e.target.checked })} /> Rooms</label>

              <label><input type="checkbox" checked={st.dark} onChange={(e) => set({ dark: e.target.checked })} /> Dark paper</label>

            </div>

          </fieldset>

          <div className="maker-actions">

            <button type="button" className="btn" onClick={saveImage} disabled={busy || !list.length}>{busy ? 'Making image…' : 'Save as image'}</button>

            <button type="button" className="btn btn--ghost" onClick={() => print()} disabled={!list.length}>Print or save PDF</button>

            <button type="button" className="link" style={{ justifySelf: 'start' }} onClick={() => setPlan({ ...plan, table: undefined })}>Reset to default</button>

          </div>

        </form>



        <div className="preview" ref={ref}>

          <AnimatePresence mode="wait" initial={false}>

            <motion.div key={st.layout + String(st.dark)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18, ease }}>

              <Sheet tt={tt} list={list} st={st} />

            </motion.div>

          </AnimatePresence>

        </div>

      </div>

    </div>

  )

}

