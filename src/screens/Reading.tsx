import { motion } from 'motion/react'
import type { Timetable } from '../parser/types'
import { guessKind } from '../lib/pdf'
import { easeEnter } from '../ui/motion'

interface Props {
  name: string
  done: number
  total: number
  error?: string
  /** set while waiting for the student to say what kind of timetable it is */
  file?: File
  onKind: (k: Timetable['kind']) => void
  onBack: () => void
}

const KINDS: { kind: Timetable['kind']; title: string; body: string }[] = [
  { kind: 'exam', title: 'Exam timetable', body: 'Papers on set dates, like “TUESDAY 05/01/2027”.' },
  { kind: 'class', title: 'Teaching timetable (TTT)', body: 'Weekly classes under Monday to Friday, often across several hours.' },
]

export function Reading({ name, done, total, error, file, onKind, onBack }: Props) {
  const pct = total ? done / total : 0
  const guess = file ? guessKind(file.name) : null
  const order = guess === 'class' ? [...KINDS].reverse() : KINDS
  return (
    <div className="reading">
      <div className="reading-card" role="status" aria-live="polite">
        <span className="eyebrow">{name}</span>
        {file ? (
          <>
            <h1 className="h2">Which timetable is this?</h1>
            <div className="kinds" role="group" aria-label="Kind of timetable">
              {order.map((k, i) => (
                <motion.button
                  key={k.kind}
                  className="kind"
                  data-guess={guess === k.kind}
                  onClick={() => onKind(k.kind)}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0, transition: { duration: 0.3, delay: 0.05 * i, ease: easeEnter } }}
                  autoFocus={i === 0}
                >
                  <b>{k.title}</b>
                  <span>{k.body}</span>
                  {guess === k.kind && <span className="pill">Looks like this one</span>}
                </motion.button>
              ))}
            </div>
            <div><button className="btn btn--quiet btn--sm" onClick={onBack}>Choose another file</button></div>
          </>
        ) : error ? (
          <>
            <h1 className="h2">{error}</h1>
            <p className="small" style={{ margin: 0 }}>
              e-Ratibu reads PDFs that have real text in them, like the ones exported from Word or Excel. A photo or scan of a printed timetable doesn't have that yet.
            </p>
            <div><button className="btn btn--ghost" onClick={onBack}>Try another file</button></div>
          </>
        ) : (
          <>
            <h1 className="h2">{total ? `Reading page ${done} of ${total}` : 'Opening the PDF'}</h1>
            <div className="bar"><motion.i initial={{ scaleX: 0 }} animate={{ scaleX: pct }} transition={{ duration: 0.25, ease: easeEnter }} /></div>
            {total > 0 && (
              <div className="pages" aria-hidden>
                {Array.from({ length: total }, (_, i) => <i key={i} data-done={i < done} />)}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
