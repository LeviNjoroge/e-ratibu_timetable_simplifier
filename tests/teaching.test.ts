import fs from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'
import { parseCell, parseSlotRow, parseWeekday, parseTimetablePdf, type Timetable } from '../src/parser'
import { buildIcs } from '../src/lib/ics'
import { guessTerm } from '../src/lib/model'
import { nextDate, weekdayOnOrAfter } from '../src/lib/format'
import { isSimilar } from '../shared/similar.mjs'
import { clean } from '../server/index.mjs'

describe('teaching timetable pieces', () => {
  it('reads group letters and wrapped qualifiers', () => {
    expect(parseCell('ENGL 222 K')).toMatchObject({ units: ['ENGL 222'], tags: ['K'] })
    expect(parseCell('MATH 111 A(EDUC-SCI)')).toMatchObject({ units: ['MATH 111'], tags: ['EDUC-SCI', 'A'] })
    expect(parseCell('MEDS 211-P')).toMatchObject({ units: ['MEDS 211'], tags: ['P'] })
    expect(parseCell('MEDS 331- JUNIOR CLERKSHIP')).toMatchObject({ units: ['MEDS 331'], tags: ['JUNIOR CLERKSHIP'] })
    expect(parseCell('CSW 00106').units).toEqual(['CSW 00106'])
    expect(parseCell('BBAM 220/AGEC 231/AGBM 220/222').units).toEqual(['BBAM 220', 'AGEC 231', 'AGBM 220', 'AGBM 222'])
  })
  it('reads weekday labels and slot headers left to right', () => {
    expect(parseWeekday('MONDAY')).toBe(1)
    expect(parseWeekday('FRIDAY')).toBe(5)
    const hourly = parseSlotRow(['7.0-8.0', '11.0-12.0', '12.0-1.0', '1.0-2.0', '6.0-7.0'])
    expect(hourly.map((s) => s!.start)).toEqual(['07:00', '11:00', '12:00', '13:00', '18:00'])
    const diploma = parseSlotRow(['7.00 - 9.00 am', '11.00 am - 1.00 pm', '5.00 - 6.30 pm'])
    expect(diploma.map((s) => `${s!.start}-${s!.end}`)).toEqual(['07:00-09:00', '11:00-13:00', '17:00-18:30'])
  })
})

describe('Kisii teaching timetable, Jan-Apr 2025 draft', () => {
  let tt: Timetable
  beforeAll(async () => {
    const data = new Uint8Array(fs.readFileSync(new URL('../fixtures/kisii-teaching-jan25.pdf', import.meta.url)))
    tt = await parseTimetablePdf(pdfjs as any, data, 'DRAFT_TTT_JAN-APR_25.pdf')
  }, 60_000)
  const unit = (c: string) => tt.units.find((u) => u.code === c)!

  it('is read as a weekly class timetable', () => {
    expect(tt.kind).toBe('class')
    expect(tt.status).toBe('draft')
    expect(tt.units.length).toBeGreaterThan(1500)
    expect(tt.warnings.length).toBeLessThan(10)
    expect(tt.units.every((u) => u.sessions.every((s) => s.date === '' && s.day! >= 1 && s.day! <= 7))).toBe(true)
  })
  it('spans merged cells across their hours', () => {
    expect(unit('BSMA 443').sessions).toEqual([
      expect.objectContaining({ day: 1, start: '07:00', end: '09:00', rooms: ['KSU T V1'], venue: 'LMS' }),
      expect.objectContaining({ day: 2, start: '13:00', end: '15:00', rooms: ['KSU TC54'], venue: 'INPERSON · MAIN' }),
    ])
    expect(unit('LINS 331').sessions[0]).toMatchObject({ day: 1, start: '07:00', end: '09:00' })
    expect(unit('AGED 435').sessions[0]).toMatchObject({ day: 1, start: '11:00', end: '12:00' })
    expect(unit('MEDS 331').sessions[0]).toMatchObject({ day: 5, start: '08:00', end: '13:00', tags: ['JUNIOR CLERKSHIP'] })
  })
  it('joins codes that wrap onto a second line', () => {
    expect(unit('AGBM 222').sessions[0]).toMatchObject({ day: 5, start: '17:00', end: '19:00' })
  })
  it('keeps the key printed under the tables', () => {
    expect(tt.notices.some((n) => /SEDHURED GROUP/.test(n))).toBe(true)
    expect(tt.notices.some((n) => /WEEKS/.test(n))).toBe(true)
  })
  it('passes the library server checks', () => {
    const c = clean(structuredClone(tt))
    expect(c).not.toBeNull()
    expect(c!.units.find((u: any) => u.code === 'BSMA 443')!.sessions[0]).toMatchObject({ date: '', day: 1 })
  })
  it('tells terms apart when finding duplicates', () => {
    const later = { ...structuredClone(tt), id: 'a1a1a1a1a1a1a1a1', title: 'Timetable Sep - Dec 2025 : Main' }
    expect(isSimilar(tt, structuredClone(tt))).toBe(true)
    expect(isSimilar(tt, later)).toBe(false)
  })
  it('writes weekly repeating calendar events', () => {
    const s = unit('BSMA 443').sessions[0]
    const ics = buildIcs(tt, [s], { dayBefore: false, hourBefore: true, custom: [] }, { start: '2027-01-06', end: '2027-04-30' })
    expect(ics).toContain('DTSTART:20270111T040000Z') // first Monday on or after 6 Jan, 7am EAT
    expect(ics).toContain('RRULE:FREQ=WEEKLY;UNTIL=20270430T205900Z')
    expect(ics).toContain('TRIGGER:-PT1H')
  })
})

describe('weekly dates', () => {
  it('finds the next meeting', () => {
    expect(weekdayOnOrAfter(1, '2026-12-13')).toBe('2026-12-14')
    expect(weekdayOnOrAfter(7, '2026-12-13')).toBe('2026-12-13')
    // Monday 14 Dec 2026, 10:00 EAT: a 7-9am Monday class next meets the week after
    const now = new Date('2026-12-14T07:00:00Z')
    expect(nextDate({ date: '', day: 1, end: '09:00' }, now)).toBe('2026-12-21')
    expect(nextDate({ date: '', day: 1, end: '13:00' }, now)).toBe('2026-12-14')
  })
  it('guesses the term from the title', () => {
    expect(guessTerm({ title: 'Timetable Jan - Apr 2027 : Main' }, new Date('2026-12-13T09:00:00'))).toEqual({ start: '2027-01-01', end: '2027-04-30' })
    expect(guessTerm({ title: 'Timetable Jan - Apr 2025' }, new Date('2026-12-13T09:00:00'))).toEqual({ start: '2026-12-13', end: '2027-03-21' })
  })
})

describe('reading with the kind the student picked', () => {
  it('reads an exam timetable the same without the cell-outline pass', async () => {
    const data = new Uint8Array(fs.readFileSync(new URL('../fixtures/kisii-exams-aug26.pdf', import.meta.url)))
    const full = await parseTimetablePdf(pdfjs as any, data, 'x.pdf')
    const fast = await parseTimetablePdf(pdfjs as any, data, 'x.pdf', undefined, 'exam')
    expect(fast.kind).toBe('exam')
    expect(fast.units).toEqual(full.units)
  }, 60_000)
  it('a teaching timetable read as an exam has no dates, so the app can switch', async () => {
    const data = new Uint8Array(fs.readFileSync(new URL('../fixtures/kisii-teaching-jan25.pdf', import.meta.url)))
    const t = await parseTimetablePdf(pdfjs as any, data, 'x.pdf', undefined, 'exam')
    expect(t.units.length).toBeGreaterThan(0)
    expect(t.units.some((u) => u.sessions.some((s) => s.date))).toBe(false)
  }, 60_000)
})
