// Usage: npx tsx scripts/parse.ts <file.pdf> [out.json]
import fs from 'node:fs'
import path from 'node:path'
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'
import { parseTimetablePdf } from '../src/parser'

const [file, out] = process.argv.slice(2)
const data = new Uint8Array(fs.readFileSync(file))
const tt = await parseTimetablePdf(pdfjs as any, data, path.basename(file))
const json = JSON.stringify(tt)
if (out) fs.writeFileSync(out, json)
const sessions = tt.units.reduce((n, u) => n + u.sessions.length, 0)
console.log(`${tt.institution} | ${tt.title} | ${tt.subtitle ?? ''} | ${tt.kind}/${tt.status}`)
console.log(`units ${tt.units.length}, sessions ${sessions}, warnings ${tt.warnings.length}, ${(json.length / 1024).toFixed(0)} KB`)
for (const w of tt.warnings.slice(0, 15)) console.log('  !', w)
const multi = tt.units.filter((u) => u.multiSlot)
console.log('multi-slot:', multi.map((u) => `${u.code} [${u.sessions.map((s) => s.date.slice(5) + ' ' + s.start).join(', ')}]`).join('; '))
