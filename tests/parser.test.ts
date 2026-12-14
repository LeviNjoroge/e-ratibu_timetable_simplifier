import fs from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'
import { parseCell, parseDayDate, parseSlot, parseTimetablePdf, type Timetable } from '../src/parser'

describe('cells', () => {
  it('expands shared numbers', () => {
    expect(parseCell('BCOM/BBAM 240').units).toEqual(['BCOM 240', 'BBAM 240'])
    expect(parseCell('LING/ENGL 311').units).toEqual(['LING 311', 'ENGL 311'])
    expect(parseCell('BCOM /BBAM 332').units).toEqual(['BCOM 332', 'BBAM 332'])
    expect(parseCell('MELS 391/ PHES 300').units).toEqual(['MELS 391', 'PHES 300'])
  })
  it('keeps qualifiers and odd codes', () => {
    expect(parseCell('COMS 101B (SANRM)')).toMatchObject({ units: ['COMS 101B'], tags: ['SANRM'] })
    expect(parseCell('COMS 101A SHS')).toMatchObject({ units: ['COMS 101A'], tags: ['SHS'] })
    expect(parseCell('COMP 107 (ONLINE)')).toMatchObject({ units: ['COMP 107'], online: true })
    expect(parseCell('CIMS 0121E').units).toEqual(['CIMS 0121E'])
    expect(parseCell('MEDS E200').units).toEqual(['MEDS E200'])
  })
  it('reads slots and dates', () => {
    expect(parseSlot('12.00-2.00')).toMatchObject({ start: '12:00', end: '14:00' })
    expect(parseSlot('11.00-1.00')).toMatchObject({ start: '11:00', end: '13:00' })
    expect(parseSlot('9.00-12.00')).toMatchObject({ start: '09:00', end: '12:00' })
    expect(parseSlot('5.00-7.00')).toMatchObject({ start: '17:00', end: '19:00' })
    expect(parseDayDate('TUESDAY 05/01/2027')).toBe('2027-01-05')
  })
})

describe('Kisii exam timetable, Aug 2026 draft', () => {
  let tt: Timetable
  const s = (code: string) => tt.units.find((u) => u.code === code)!.sessions
  beforeAll(async () => {
    const data = new Uint8Array(fs.readFileSync(new URL('../fixtures/kisii-exams-aug26.pdf', import.meta.url)))
    tt = await parseTimetablePdf(pdfjs as any, data, 'kisii.pdf')
  }, 60_000)

  it('reads the document', () => {
    expect(tt.institution).toBe('Kisii University')
    expect(tt.kind).toBe('exam')
    expect(tt.status).toBe('draft')
    expect(tt.source.pages).toBe(28)
    expect(tt.units.length).toBeGreaterThan(1300)
    expect(tt.warnings).toEqual([])
  })
  it('groups one paper across many rooms', () => {
    const [e] = s('EAPE 411')
    expect(e).toMatchObject({ date: '2027-01-05', start: '09:00', end: '11:00', venue: 'MAIN' })
    expect(e.rooms).toHaveLength(20)
  })
  it('handles combined papers', () => {
    expect(s('BBAM 240')[0]).toMatchObject({ date: '2027-01-05', start: '15:00', venue: 'ELIMU', with: ['BCOM 240'] })
    expect(s('ENGL 311')[0]).toMatchObject({ date: '2027-01-06', start: '15:00' })
  })
  it('switches slot headers mid-page', () => {
    expect(s('NUR 222')[0]).toMatchObject({ date: '2027-01-11', start: '09:00', end: '12:00', venue: 'ICT CENTRE' })
    expect(s('NURS 337')[0]).toMatchObject({ start: '14:00', end: '17:00' })
  })
  it('reads the online block on the last page', () => {
    const comp = s('COMP 101')
    expect(comp.every((x) => x.online && x.date === '2027-01-22')).toBe(true)
    expect(comp.find((x) => x.note === 'SEDHURED')).toMatchObject({ start: '08:00', end: '10:00' })
    expect(comp.find((x) => x.note === 'SASS')).toMatchObject({ start: '14:00', end: '16:00' })
    expect(s('COMP 107')[0]).toMatchObject({ start: '17:00', end: '19:00', online: true })
  })
  it('splits school-specific sittings', () => {
    const sanrm = s('COMS 101B').find((x) => x.tags.includes('SANRM'))!
    expect(sanrm).toMatchObject({ date: '2027-01-11', start: '15:00' })
  })
  it('collects printed notices', () => {
    expect(tt.notices.some((n) => /Provisional examination timetable/.test(n))).toBe(true)
  })
})
