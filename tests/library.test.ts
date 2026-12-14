import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'
import { parseTimetablePdf, type Timetable } from '../src/parser'

let base = ''
let tt: Timetable
let close: () => void

beforeAll(async () => {
  process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'eratibu-'))
  const { server } = await import('../server/index.mjs')
  await new Promise<void>((r) => server.listen(0, r))
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/library`
  close = () => server.close()
  const data = new Uint8Array(fs.readFileSync(new URL('../fixtures/kisii-exams-aug26.pdf', import.meta.url)))
  tt = await parseTimetablePdf(pdfjs as any, data, 'kisii.pdf')
}, 60_000)
afterAll(() => close?.())

const post = (body: unknown) => fetch(base, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })

describe('shared library', () => {
  it('starts empty', async () => {
    expect((await (await fetch(`${base}?q=kisii`)).json()).timetables).toEqual([])
  })
  it('accepts a timetable once and finds it by school', async () => {
    const first = await post(tt)
    expect(first.status).toBe(201)
    const again = await (await post(tt)).json()
    expect(again.existed).toBe(true)
    const found = (await (await fetch(`${base}?q=kisii`)).json()).timetables
    expect(found).toHaveLength(1)
    expect(found[0]).toMatchObject({ institution: 'Kisii University', kind: 'exam', status: 'draft', units: tt.units.length })
    expect((await (await fetch(`${base}?q=nairobi`)).json()).timetables).toEqual([])
  })
  it('serves the full timetable and counts opens', async () => {
    const got = await (await fetch(`${base}/${tt.id}`)).json()
    expect(got.units.find((u: any) => u.code === 'EAPE 411').sessions[0].rooms).toHaveLength(20)
    const [e] = (await (await fetch(`${base}?q=kisii`)).json()).timetables
    expect(e.opens).toBe(1)
  })
  it('rejects things that are not timetables', async () => {
    expect((await post({ hello: 'world' })).status).toBe(422)
    const bad = { ...tt, id: 'abcdef1234567890', units: [{ code: '<script>', sessions: [] }] }
    expect((await post(bad)).status).toBe(422)
  })
  it('drops fields it does not know', async () => {
    const extra = { ...tt, id: '0123456789abcdef', secret: 'x', units: tt.units.slice(0, 3).map((u) => ({ ...u, junk: 1 })) }
    expect((await post(extra)).status).toBe(201)
    const got = await (await fetch(`${base}/0123456789abcdef`)).json()
    expect(got.secret).toBeUndefined()
    expect(got.units[0].junk).toBeUndefined()
  })
})
