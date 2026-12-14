import type { PageText, TextItem } from './types'

/** Minimal surface of pdf.js we rely on, so the same code runs in the browser, a worker and Node. */
export interface PdfJsLike {
  getDocument(src: { data: Uint8Array; verbosity?: number }): { promise: Promise<any> }
  OPS?: Record<string, number>
}

interface Rect { x0: number; x1: number; y0: number; y1: number }
type M = number[]
const mul = (m: M, n: M): M => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]]
const ap = (m: M, x: number, y: number) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]

/** Cell-sized rectangles the page draws or clips with: they show how far a merged cell really reaches. */
async function cellRects(page: any, OPS: Record<string, number> | undefined, width: number): Promise<Rect[]> {
  if (!OPS) return []
  try {
    const ol = await page.getOperatorList()
    let ctm: M = [1, 0, 0, 1, 0, 0]
    const stack: M[] = []
    const out: Rect[] = []
    for (let i = 0; i < ol.fnArray.length; i++) {
      const f = ol.fnArray[i]
      const a = ol.argsArray[i]
      if (f === OPS.save) stack.push(ctm)
      else if (f === OPS.restore) ctm = stack.pop() ?? ctm
      else if (f === OPS.transform) ctm = mul(ctm, a)
      else if (f === OPS.constructPath) {
        const mm = a?.[2]
        if (!mm || mm.length < 4) continue
        const p1 = ap(ctm, mm[0], mm[1])
        const p2 = ap(ctm, mm[2], mm[3])
        const r = { x0: Math.min(p1[0], p2[0]), x1: Math.max(p1[0], p2[0]), y0: Math.min(p1[1], p2[1]), y1: Math.max(p1[1], p2[1]) }
        const w = r.x1 - r.x0
        const h = r.y1 - r.y0
        if (w > 8 && w < width * 0.6 && h > 3 && h < 60) out.push(r)
      }
    }
    return out
  } catch {
    return []
  }
}

export async function readPdfText(
  pdfjs: PdfJsLike,
  data: Uint8Array,
  onPage?: (done: number, total: number) => void,
  opts: { cells?: boolean } = {},
): Promise<PageText[]> {
  // cell outlines only matter for merged multi-hour cells (teaching timetables); skipping them is much faster
  const ops = opts.cells === false ? undefined : pdfjs.OPS
  const doc = await pdfjs.getDocument({ data: data.slice(), verbosity: 0 }).promise
  const pages: PageText[] = []
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i)
    const vp = page.getViewport({ scale: 1 })
    const [tc, rects] = await Promise.all([page.getTextContent(), cellRects(page, ops, vp.width)])
    const items: TextItem[] = []
    for (const it of tc.items as any[]) {
      const str = (it.str ?? '').replace(/\s+/g, ' ').trim()
      if (!str) continue
      const [a, b, , d, e, f] = it.transform as number[]
      const vertical = Math.abs(a) < 0.01 && Math.abs(b) > 0.01
      const w = it.width as number
      const h = vertical ? Math.abs(b) : Math.abs(d) || (it.height as number)
      const y0 = vertical ? (b > 0 ? f : f - w) : f
      const y1 = vertical ? (b > 0 ? f + w : f) : f + h
      const item: TextItem = { str, x: e, y: f, w: vertical ? h : w, h, vertical, y0, y1 }
      if (!vertical && rects.length) {
        const cx = e + w / 2
        const cy = f + h * 0.35
        let best: Rect | null = null
        for (const r of rects) {
          if (cx < r.x0 || cx > r.x1 || cy < r.y0 || cy > r.y1) continue
          if (!best || (r.x1 - r.x0) * (r.y1 - r.y0) < (best.x1 - best.x0) * (best.y1 - best.y0)) best = r
        }
        // a cell must hold its text; a rectangle much narrower than the text is something else
        if (best && best.x1 - best.x0 >= w * 0.9) item.cell = { x0: best.x0, x1: best.x1 }
      }
      items.push(item)
    }
    pages.push({ index: i, width: vp.width, height: vp.height, items })
    page.cleanup?.()
    onPage?.(i, doc.numPages)
  }
  await doc.destroy?.()
  return pages
}
