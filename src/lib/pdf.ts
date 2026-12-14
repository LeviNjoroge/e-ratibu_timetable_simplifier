import { parseTimetablePdf } from '../parser'
import type { Timetable } from '../parser/types'

/** Loads pdf.js only when someone actually opens a PDF. */
export async function parsePdfFile(file: File, kind: Timetable['kind'], onProgress: (done: number, total: number) => void): Promise<Timetable> {
  const [pdfjs, worker] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ])
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default
  const data = new Uint8Array(await file.arrayBuffer())
  return parseTimetablePdf(pdfjs as any, data, file.name, onProgress, kind)
}

/** a first guess from the file name, so the likely answer is the highlighted one */
export function guessKind(name: string): Timetable['kind'] | null {
  const n = name.toUpperCase()
  if (/EXAM|\bET\b|_ET_/.test(n)) return 'exam'
  if (/TTT|TEACH|CLASS|LECTURE|TUITION/.test(n)) return 'class'
  return null
}
