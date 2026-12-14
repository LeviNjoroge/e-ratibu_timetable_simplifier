import { motion } from 'motion/react'
import { easeEnter } from '../ui/motion'

export function Reading({ name, done, total, error, onBack }: { name: string; done: number; total: number; error?: string; onBack: () => void }) {
  const pct = total ? done / total : 0
  return (
    <div className="reading">
      <div className="reading-card" role="status" aria-live="polite">
        <span className="eyebrow">{name}</span>
        {error ? (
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
