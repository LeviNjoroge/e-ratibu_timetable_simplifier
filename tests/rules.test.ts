import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'
import { parseTimetablePdf, type Timetable } from '../src/parser'
import { canonical, isSimilar, newer } from '../shared/similar.mjs'

let tt: Timetable
let base = ''
let close: () => void

const clone = (t: Timetable, patch: Partial<Timetable> = {}): Timetable => ({ ...structuredClone(t), ...patch })
/** a "final" version: same timetable with one paper moved and a room changed */
function finalOf(t: Timetable): Timetable {
  const f = clone(t, { id: 'f1f1f1f1f1f1f1f1', status: 'final', parsedAt: '2026-12-20T08:00:00Z' })
  const u = f.units.find((x) => x.code === 'EAPE 411')!
  u.sessions[0].date = '2027-01-07'
  f.units.find((x) => x.code === 'COMP 303')!.sessions[0].rooms.push('KSU LH 1')
  return f
}

beforeAll(async () => {
  const data = new Uint8Array(fs.readFileSync(new URL('../fixtures/kisii-exams-aug26.pdf', import.meta.url)))
  tt = await parseTimetablePdf(pdfjs as any, data, 'kisii.pdf')
  process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'eratibu-rules-'))
  // @ts-expect-error plain JS module; a fresh copy with its own data folder
  const mod = await import('../server/index.mjs?rules')
  await new Promise<void>((r) => mod.server.listen(0, r))
  base = `http://127.0.0.1:${(mod.server.address() as AddressInfo).port}/api/library`
  close = () => mod.server.close()
}, 60_000)
afterAll(() => close?.())

const post = (body: unknown) => fetch(base, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
const find = async (q: string) => (await (await fetch(`${base}?q=${q}`)).json()).timetables

describe('similar timetables', () => {
  it('sees the same contents under a different file as identical', () => {
    expect(canonical(clone(tt, { id: 'aaaaaaaaaaaaaaaa', source: { ...tt.source, name: 'renamed.pdf' } }))).toBe(canonical(tt))
  })
  it('treats draft and final as versions of one timetable, and keeps the final', () => {
    const f = finalOf(tt)
    expect(canonical(f)).not.toBe(canonical(tt))
    expect(isSimilar(tt, f)).toBe(true)
    expect(newer(tt, f)).toBe(f)
  })
  it('does not mix up different schools or terms', () => {
    expect(isSimilar(tt, clone(tt, { institution: 'Another University' }))).toBe(false)
    const later = clone(tt)
    for (const u of later.units) for (const s of u.sessions) s.date = s.date.replace('2027-01', '2027-05')
    expect(isSimilar(tt, later)).toBe(false)
  })
})

describe('library keeps one copy', () => {
  it('turns away a re-upload of the same contents from a different file', async () => {
    expect((await post(tt)).status).toBe(201)
    const again = await (await post(clone(tt, { id: 'bbbbbbbbbbbbbbbb', source: { ...tt.source, name: 'copy.pdf' } }))).json()
    expect(again.existed).toBe(true)
    expect(await find('kisii')).toHaveLength(1)
  })
  it('replaces the draft when the final arrives', async () => {
    const r = await (await post(finalOf(tt))).json()
    expect(r.replaced).toBe(1)
    const list = await find('kisii')
    expect(list).toHaveLength(1)
    expect(list[0]).toMatchObject({ id: 'f1f1f1f1f1f1f1f1', status: 'final' })
  })
  it('keeps the final if the draft is uploaded again', async () => {
    const r = await (await post(clone(tt, { id: 'cccccccccccccccc' }))).json()
    expect(r).toMatchObject({ existed: true, kept: 'existing' })
    expect((await find('kisii'))[0].status).toBe('final')
  })
  it('keeps timetables after their dates have passed', async () => {
    const old = clone(tt, { id: 'dddddddddddddddd', institution: 'Old School' })
    for (const u of old.units) for (const s of u.sessions) s.date = s.date.replace('2027-01', '2025-01')
    expect((await post(old)).status).toBe(201)
    expect(await find('old%20school')).toHaveLength(1)
  })
})
