import React from 'react'
import { AbsoluteFill, continueRender, delayRender, Easing, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion'
import vo from './vo.json'

/* ---------- brand ---------- */
export const C = {
  bg: '#f2f6f7', surface: '#e6edef', card: '#ffffff', ink: '#1f3038', ink2: '#3e4f56', ink3: '#5c6c73',
  accent: '#0d7480', accentSoft: '#dcecee', night: '#0b1417', warn: '#b4442e', line: '#d7e0e3',
}
export const F = { display: 'Bricolage, sans-serif', body: 'Figtree, sans-serif', mono: '"DM Mono", monospace' }

const fontHandle = delayRender('fonts')
Promise.all(
  ([
    ['Bricolage', 'fonts/bricolage-grotesque-latin-wght-normal.woff2', '200 800'],
    ['Figtree', 'fonts/figtree-latin-wght-normal.woff2', '300 900'],
    ['DM Mono', 'fonts/dm-mono-latin-500-normal.woff2', '500'],
  ] as const).map(([f, file, w]) => new FontFace(f, `url(${staticFile(file)})`, { weight: w }).load().then((ff) => document.fonts.add(ff))),
).then(() => continueRender(fontHandle))

/* ---------- timing ---------- */
export const FPS = 30
export const LEAD = 0.3
export const TAIL = 0.35
export type Key = 'hook' | 'brand' | 'add' | 'tick' | 'plan' | 'remind' | 'table' | 'share' | 'offline' | 'cta'
export const VO = vo as { key: Key; text: string; seconds: number; words: { w: string; t: number; d: number }[] }[]
export const HOOK_EXTRA = 0.6
export const TOTAL = 90 * FPS

export function sceneFrames() {
  const out = VO.map((v) => Math.round((LEAD + v.seconds + TAIL + (v.key === 'hook' ? HOOK_EXTRA : 0)) * FPS))
  out[out.length - 1] += TOTAL - out.reduce((a, b) => a + b, 0)
  return out
}
export const leadOf = (key: Key) => (LEAD + (key === 'hook' ? HOOK_EXTRA : 0)) * FPS

/** frame (inside a scene) when a word is spoken; `nth` picks a repeated word */
export function cue(key: Key, word: string, nth = 0) {
  const v = VO.find((x) => x.key === key)!
  const hits = v.words.filter((w) => w.w.toLowerCase().replace(/[^a-z0-9']/g, '') === word.toLowerCase())
  const w = hits[nth] ?? hits[0]
  if (!w) throw new Error(`no cue "${word}" in ${key}`)
  return Math.round(leadOf(key) + w.t * FPS)
}

export const ease = Easing.bezier(0.22, 1, 0.36, 1)
export const inOut = Easing.bezier(0.65, 0, 0.35, 1)
export const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const
export const fade = (f: number, a: number, len = 12) => interpolate(f, [a, a + len], [0, 1], { ...clamp, easing: ease })

export function useSpring(at: number, cfg = { damping: 200, stiffness: 120, mass: 0.9 }) {
  const f = useCurrentFrame()
  const { fps } = useVideoConfig()
  return spring({ frame: f - at, fps, config: cfg })
}

/* ---------- backgrounds ---------- */
export const LightBg: React.FC<{ tint?: string }> = ({ tint = C.accent }) => {
  const f = useCurrentFrame()
  const x = 30 + Math.sin(f / 90) * 6
  const y = 25 + Math.cos(f / 110) * 6
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      <AbsoluteFill style={{ background: `radial-gradient(900px 700px at ${x}% ${y}%, ${tint}1f, transparent 70%), radial-gradient(800px 600px at ${100 - x}% ${100 - y}%, #b4442e12, transparent 70%)` }} />
      <AbsoluteFill style={{ backgroundImage: `radial-gradient(${C.ink}12 1.2px, transparent 1.2px)`, backgroundSize: '28px 28px', maskImage: 'radial-gradient(1200px 800px at 50% 50%, #000 20%, transparent 85%)' }} />
    </AbsoluteFill>
  )
}
export const DarkBg: React.FC = () => {
  const f = useCurrentFrame()
  return (
    <AbsoluteFill style={{ background: C.night }}>
      <AbsoluteFill style={{ background: `radial-gradient(1000px 700px at ${50 + Math.sin(f / 80) * 10}% 40%, #0d748055, transparent 70%)` }} />
    </AbsoluteFill>
  )
}

/** fade in at the start of a scene and out at its end, so cuts dissolve through the background */
export const SceneFade: React.FC<{ children: React.ReactNode; dur: number; bg?: string }> = ({ children, dur, bg = C.bg }) => {
  const f = useCurrentFrame()
  const o = Math.min(interpolate(f, [0, 9], [0, 1], clamp), interpolate(f, [dur - 8, dur], [1, 0], clamp))
  return (
    <AbsoluteFill style={{ background: bg }}>
      <AbsoluteFill style={{ opacity: o, transform: `scale(${interpolate(f, [0, 14], [1.015, 1], { ...clamp, easing: ease })})` }}>{children}</AbsoluteFill>
    </AbsoluteFill>
  )
}

/* ---------- type ---------- */
/** words rise into place one after another */
export const Kinetic: React.FC<{ text: string; at: number; size?: number; color?: string; weight?: number; stagger?: number; style?: React.CSSProperties; accentWords?: string[]; accent?: string; out?: number }> = ({
  text, at, size = 96, color = C.ink, weight = 650, stagger = 3, style, accentWords = [], accent = C.accent, out,
}) => {
  const f = useCurrentFrame()
  const words = text.split(' ')
  const o = out != null ? interpolate(f, [out, out + 8], [1, 0], clamp) : 1
  return (
    <div style={{ fontFamily: F.display, fontSize: size, fontWeight: weight, letterSpacing: '-0.035em', lineHeight: 1.02, color, display: 'flex', flexWrap: 'wrap', gap: `0 ${size * 0.24}px`, opacity: o, ...style }}>
      {words.map((w, i) => {
        const p = interpolate(f, [at + i * stagger, at + i * stagger + 16], [0, 1], { ...clamp, easing: ease })
        return (
          <span key={i} style={{ display: 'inline-block', overflow: 'hidden', paddingBottom: size * 0.12, marginBottom: -size * 0.12 }}>
            <span style={{ display: 'inline-block', transform: `translateY(${(1 - p) * 105}%)`, opacity: p, color: accentWords.includes(w.replace(/[.,]/g, '')) ? accent : undefined }}>{w}</span>
          </span>
        )
      })}
    </div>
  )
}

export const Eyebrow: React.FC<{ n: string; label: string; at?: number; dark?: boolean }> = ({ n, label, at = 0, dark }) => {
  const f = useCurrentFrame()
  const p = fade(f, at, 14)
  return (
    <div style={{ fontFamily: F.mono, fontSize: 22, letterSpacing: '0.08em', textTransform: 'uppercase', color: dark ? '#7fc4cc' : C.accent, opacity: p, transform: `translateX(${(1 - p) * -16}px)`, display: 'flex', gap: 16, alignItems: 'center' }}>
      <span>{n}</span>
      <span style={{ width: interpolate(p, [0, 1], [0, 48]), height: 2, background: 'currentColor' }} />
      <span>{label}</span>
    </div>
  )
}

/* ---------- phone ---------- */
export type Screen = { src: string; at: number; scroll?: [number, number][]; slide?: boolean }
export const PHONE_W = 390
export const PHONE_H = 844
const STATUS = 40

export const StatusBar: React.FC<{ offline?: boolean; dark?: boolean }> = ({ offline, dark }) => {
  const c = dark ? '#fff' : C.ink
  return (
    <div style={{ height: STATUS, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 26px 0 30px', fontFamily: F.body, fontWeight: 700, fontSize: 15, color: c, background: C.bg }}>
      <span>7:45</span>
      <span style={{ display: 'flex', gap: 7, alignItems: 'center' }}>
        {offline ? (
          <svg width="17" height="17" viewBox="0 0 24 24" fill={c}><path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z" /></svg>
        ) : (
          <>
            <svg width="18" height="12" viewBox="0 0 18 12" fill={c}><rect x="0" y="8" width="3" height="4" rx="1" /><rect x="5" y="5.5" width="3" height="6.5" rx="1" /><rect x="10" y="3" width="3" height="9" rx="1" /><rect x="15" y="0" width="3" height="12" rx="1" /></svg>
            <svg width="16" height="12" viewBox="0 0 16 12" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round"><path d="M1.5 4.2a9.5 9.5 0 0 1 13 0M4 7a6 6 0 0 1 8 0" /><circle cx="8" cy="10" r="1.3" fill={c} stroke="none" /></svg>
          </>
        )}
        <svg width="26" height="13" viewBox="0 0 26 13"><rect x="0.5" y="0.5" width="22" height="12" rx="3.5" fill="none" stroke={c} opacity=".45" /><rect x="2.5" y="2.5" width="16" height="8" rx="2" fill={c} /><rect x="23.5" y="4" width="2" height="5" rx="1" fill={c} opacity=".45" /></svg>
      </span>
    </div>
  )
}

/** a phone showing app screens; children are drawn on top of the screen in app (CSS px) coordinates */
export const Phone: React.FC<{ screens: Screen[]; width?: number; offline?: boolean; children?: React.ReactNode; style?: React.CSSProperties }> = ({ screens, width = 430, offline, children, style }) => {
  const f = useCurrentFrame()
  const k = width / PHONE_W
  const bez = 14 * k
  const h = (PHONE_H + STATUS) * k
  return (
    <div style={{ position: 'relative', width: width + bez * 2, height: h + bez * 2, borderRadius: 62 * k, background: '#0e1518', padding: bez, boxShadow: '0 60px 120px -30px rgba(15,35,42,.45), 0 30px 60px -30px rgba(15,35,42,.35), inset 0 0 0 2px #2a363b', ...style }}>
      <div style={{ position: 'relative', width, height: h, borderRadius: 50 * k, overflow: 'hidden', background: C.bg }}>
        <div style={{ position: 'absolute', top: 0, left: 0, width: PHONE_W, transform: `scale(${k})`, transformOrigin: '0 0' }}>
          <StatusBar offline={offline} />
          <div style={{ position: 'relative', width: PHONE_W, height: PHONE_H, overflow: 'hidden' }}>
            {screens.map((s, i) => {
              if (f < s.at - 1) return null
              const next = screens[i + 1]
              if (next && f > next.at + 12) return null
              const o = interpolate(f, [s.at, s.at + 9], [i === 0 ? 1 : 0, 1], { ...clamp, easing: ease })
              const y = s.scroll ? interpolate(f, s.scroll.map((k) => k[0]), s.scroll.map((k) => k[1]), { ...clamp, easing: inOut }) : 0
              const slide = s.slide ? interpolate(f, [s.at, s.at + 14], [40, 0], { ...clamp, easing: ease }) : 0
              return <Img key={i} src={staticFile(`shots/${s.src}.png`)} style={{ position: 'absolute', top: 0, left: 0, width: PHONE_W, transform: `translateY(${-y + slide}px)`, opacity: o }} />
            })}
            {children}
          </div>
        </div>
        <div style={{ position: 'absolute', top: 10 * k, left: '50%', width: 104 * k, height: 30 * k, marginLeft: -52 * k, borderRadius: 20 * k, background: '#0e1518' }} />
      </div>
    </div>
  )
}

/** a finger tap: dot plus ripple, in app coordinates */
export const Tap: React.FC<{ x: number; y: number; at: number }> = ({ x, y, at }) => {
  const f = useCurrentFrame() - at
  if (f < -2 || f > 26) return null
  const dot = interpolate(f, [0, 4, 10, 18], [0, 1, 1, 0], clamp)
  const ring = interpolate(f, [2, 24], [0.4, 2.2], { ...clamp, easing: ease })
  const ro = interpolate(f, [2, 24], [0.55, 0], clamp)
  const press = interpolate(f, [0, 5, 10], [1.1, 0.85, 1], clamp)
  return (
    <div style={{ position: 'absolute', left: x - 22, top: y - 22, width: 44, height: 44, pointerEvents: 'none' }}>
      <div style={{ position: 'absolute', inset: 0, borderRadius: 99, border: `3px solid ${C.accent}`, transform: `scale(${ring})`, opacity: ro }} />
      <div style={{ position: 'absolute', inset: 0, borderRadius: 99, background: 'rgba(31,48,56,.32)', border: '2px solid rgba(255,255,255,.85)', transform: `scale(${press})`, opacity: dot }} />
    </div>
  )
}

/** a glowing ring that draws attention to part of the screen */
export const Ring: React.FC<{ x: number; y: number; w: number; h: number; at: number; until?: number; color?: string }> = ({ x, y, w, h, at, until = at + 60, color = C.accent }) => {
  const f = useCurrentFrame()
  const o = Math.min(fade(f, at, 8), interpolate(f, [until, until + 8], [1, 0], clamp))
  const s = interpolate(f, [at, at + 12], [1.25, 1], { ...clamp, easing: ease })
  return <div style={{ position: 'absolute', left: x, top: y, width: w, height: h, borderRadius: 14, border: `3px solid ${color}`, boxShadow: `0 0 0 6px ${color}30`, opacity: o, transform: `scale(${s})` }} />
}

/** a label that pops out beside the phone */
export const Callout: React.FC<{ at: number; children: React.ReactNode; style?: React.CSSProperties; until?: number; tone?: 'ink' | 'accent' | 'warn' }> = ({ at, children, style, until, tone = 'ink' }) => {
  const s = useSpring(at, { damping: 14, stiffness: 160, mass: 0.7 })
  const f = useCurrentFrame()
  const o = until != null ? interpolate(f, [until, until + 8], [1, 0], clamp) : 1
  const bg = tone === 'accent' ? C.accent : tone === 'warn' ? C.warn : C.ink
  return (
    <div style={{ position: 'absolute', padding: '18px 26px', borderRadius: 20, background: bg, color: '#fff', fontFamily: F.body, fontWeight: 600, fontSize: 30, boxShadow: '0 24px 50px -20px rgba(15,35,42,.5)', transform: `scale(${s})`, opacity: Math.min(s, o), whiteSpace: 'nowrap', ...style }}>
      {children}
    </div>
  )
}

export const Logo: React.FC<{ size: number; style?: React.CSSProperties }> = ({ size, style }) => <Img src={staticFile('icon.svg')} style={{ width: size, height: size, ...style }} />

/* ---------- captions (for sound-off viewing) ---------- */
type Chunk = { text: string; from: number; to: number }
export function chunks(key: Key, start: number): Chunk[] {
  const v = VO.find((x) => x.key === key)!
  // attach punctuation from the script to each spoken word
  const tokens = v.text.split(/\s+/)
  const out: Chunk[] = []
  let cur: string[] = []
  let from = 0
  v.words.forEach((w, i) => {
    const tok = tokens[i] ?? w.w
    if (!cur.length) from = w.t
    cur.push(tok)
    const end = /[.,?!]$/.test(tok) || cur.length >= 7 || i === v.words.length - 1
    if (end) {
      const next = v.words[i + 1]
      out.push({ text: cur.join(' '), from: start + leadOf(key) + from * FPS, to: start + leadOf(key) + (next ? next.t : w.t + w.d + 0.4) * FPS })
      cur = []
    }
  })
  return out
}

export const Captions: React.FC<{ list: Chunk[]; dark?: boolean }> = ({ list, dark }) => {
  const f = useCurrentFrame()
  const c = list.find((x) => f >= x.from && f < x.to)
  if (!c) return null
  const p = interpolate(f, [c.from, c.from + 6], [0, 1], { ...clamp, easing: ease })
  return (
    <AbsoluteFill style={{ justifyContent: 'flex-end', alignItems: 'center', paddingBottom: 54, pointerEvents: 'none' }}>
      <div style={{ fontFamily: F.body, fontWeight: 600, fontSize: 32, color: dark ? C.night : '#fff', background: dark ? 'rgba(255,255,255,.92)' : 'rgba(17,29,34,.86)', padding: '12px 24px', borderRadius: 14, opacity: p, transform: `translateY(${(1 - p) * 8}px)`, maxWidth: 1300, textAlign: 'center' }}>
        {c.text}
      </div>
    </AbsoluteFill>
  )
}
