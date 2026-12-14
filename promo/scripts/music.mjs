// Original backing track: bright plucked guitar lines over a soft pad, light kick and shaker. 104 bpm, 90 s.
import fs from 'node:fs'
const SR = 44100, LEN = 91, N = SR * LEN
const L = new Float32Array(N), R = new Float32Array(N)
const bpm = 104, beat = 60 / bpm, bar = beat * 4
const hz = (m) => 440 * 2 ** ((m - 69) / 12)
let seed = 7
const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296)
const add = (t0, buf, gain, pan = 0) => {
  const s0 = Math.floor(t0 * SR), gl = gain * (1 - Math.max(0, pan)), gr = gain * (1 + Math.min(0, pan))
  for (let i = 0; i < buf.length && s0 + i < N; i++) { L[s0 + i] += buf[i] * gl; R[s0 + i] += buf[i] * gr }
}
// Karplus-Strong pluck
function pluck(m, dur, bright = 0.5) {
  const n = Math.floor(SR * dur), p = Math.round(SR / hz(m)), d = new Float32Array(p), out = new Float32Array(n)
  for (let i = 0; i < p; i++) d[i] = rnd() * 2 - 1
  let prev = 0
  for (let i = 0; i < n; i++) {
    const k = i % p, v = d[k]
    const nv = 0.996 * (bright * v + (1 - bright) * prev)
    prev = v; d[k] = nv; out[i] = v
  }
  for (let i = 0; i < 64 && i < n; i++) out[i] *= i / 64
  return out
}
function pad(ms, dur) {
  const n = Math.floor(SR * dur), out = new Float32Array(n)
  for (const m of ms) for (const det of [-0.07, 0.07]) {
    const f = hz(m) * 2 ** (det / 12)
    for (let i = 0; i < n; i++) { const t = i / SR; out[i] += (Math.sin(2 * Math.PI * f * t) + 0.25 * Math.sin(4 * Math.PI * f * t)) / (ms.length * 2) }
  }
  const a = 0.8 * SR, r = 1.2 * SR
  for (let i = 0; i < n; i++) out[i] *= Math.min(1, i / a, (n - i) / r)
  return out
}
function kick() { const n = SR * 0.35, o = new Float32Array(n); let ph = 0; for (let i = 0; i < n; i++) { const t = i / SR; ph += 2 * Math.PI * (48 + 90 * Math.exp(-t * 30)) / SR; o[i] = Math.sin(ph) * Math.exp(-t * 9) } return o }
function shaker() { const n = SR * 0.07, o = new Float32Array(n); let lp = 0; for (let i = 0; i < n; i++) { const w = rnd() * 2 - 1; lp = 0.6 * lp + 0.4 * w; o[i] = (w - lp) * Math.exp(-i / SR * 60) } return o }
function bass(m, dur) { const n = Math.floor(SR * dur), o = new Float32Array(n); for (let i = 0; i < n; i++) { const t = i / SR; o[i] = Math.sin(2 * Math.PI * hz(m) * t) * Math.min(1, t * 200) * Math.exp(-t * 3.2) } return o }

// C - Am - F - G, bright and hopeful
const chords = [[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62]]
const roots = [36, 33, 29, 31]
const bars = Math.ceil(LEN / bar)
const K = kick(), SH = shaker()
for (let b = 0; b < bars; b++) {
  const t = b * bar, c = chords[b % 4], r = roots[b % 4]
  const full = b >= 2 && t < LEN - 6   // groove after an intro, drops for the ending
  add(t, pad(c.map((x) => x - 12 + 12), bar + 0.6), 0.10)
  // two interlocking guitar lines (benga-style 16ths)
  const hi = [c[2] + 12, c[1] + 12, c[0] + 12, c[1] + 12]
  for (let s = 0; s < 16; s++) {
    const tt = t + s * beat / 4
    if (s % 2 === 0) add(tt, pluck(hi[(s / 2) % 4], 0.5, 0.55), 0.16, -0.35)
    else if (full && s % 4 === 3) add(tt, pluck(c[(s >> 2) % 3] + 12, 0.35, 0.6), 0.08, 0.4)
  }
  if (full) {
    for (let q = 0; q < 4; q++) add(t + q * beat, K, q % 2 === 0 ? 0.32 : 0.12)
    for (let e = 0; e < 8; e++) add(t + e * beat / 2 + (e % 2 ? 0.012 : 0), SH, e % 2 ? 0.07 : 0.035, 0.2)
    add(t, bass(r, beat * 1.6), 0.26); add(t + beat * 1.5, bass(r + 7, beat), 0.16); add(t + beat * 2.5, bass(r, beat * 1.4), 0.2)
  }
}
// master: fade in/out, soft clip
let peak = 0
for (let i = 0; i < N; i++) { const t = i / SR; const g = Math.min(1, t / 1.5, (LEN - t) / 3.5); L[i] = Math.tanh(L[i] * g * 1.2); R[i] = Math.tanh(R[i] * g * 1.2); peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i])) }
const buf = Buffer.alloc(44 + N * 4)
buf.write('RIFF', 0); buf.writeUInt32LE(36 + N * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22)
buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(N * 4, 40)
const norm = 0.89 / peak
for (let i = 0; i < N; i++) { buf.writeInt16LE(Math.round(L[i] * norm * 32767), 44 + i * 4); buf.writeInt16LE(Math.round(R[i] * norm * 32767), 46 + i * 4) }
fs.writeFileSync(process.argv[2], buf)
console.log('music written, peak', peak.toFixed(2))
