import React from 'react'
import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame } from 'remotion'
import { C, F, Callout, DarkBg, Eyebrow, Kinetic, LightBg, Logo, Phone, Ring, Tap, clamp, cue, ease, fade, inOut, useSpring } from './kit'

const at = (x: number, y: number, extra: React.CSSProperties = {}): React.CSSProperties => ({ position: 'absolute', left: x, top: y, ...extra })

/* 1. Hook: the timetable drops in the group chat, and it's huge */
export const Hook: React.FC = () => {
  const f = useCurrentFrame()
  const tThe = cue('hook', 'the'), tTwenty = cue('hook', 'twenty'), tHundreds = cue('hook', 'hundreds'), tSome = cue('hook', 'somewhere'), tYours = cue('hook', 'yours')
  const bubble = useSpring(tThe, { damping: 15, stiffness: 140, mass: 0.8 })
  const bubbleOut = interpolate(f, [tTwenty - 2, tTwenty + 10], [1, 0], { ...clamp, easing: ease })
  const zoom = interpolate(f, [tHundreds - 4, tHundreds + 40, tSome, tSome + 120], [1, 2.3, 2.3, 2.6], { ...clamp, easing: inOut })
  const dim = interpolate(f, [tSome, tSome + 14], [0, 0.62], clamp)
  const pages: [string, number, number, number][] = [['pdf-1', -520, -60, -9], ['pdf-6', 470, 40, 7], ['pdf-13', -150, 120, -3], ['pdf-2', 40, -40, 2]]
  const lx = interpolate(f, [tSome, tSome + 90], [620, 1220], { ...clamp, easing: inOut })
  const ly = 470 + Math.sin(f / 14) * 40
  return (
    <AbsoluteFill>
      <DarkBg />
      {/* the pages */}
      <AbsoluteFill style={{ transform: `scale(${zoom})`, transformOrigin: '52% 46%' }}>
        {pages.map(([src, x, y, r], i) => {
          const p = interpolate(f, [tTwenty + i * 4, tTwenty + i * 4 + 22], [0, 1], { ...clamp, easing: ease })
          return (
            <Img key={src} src={staticFile(`shots/${src}.png`)}
              style={at(960 - 380 + x * p, 540 - 294 + y * p + (1 - p) * 300, { width: 760, borderRadius: 6, boxShadow: '0 40px 90px -20px rgba(0,0,0,.7)', transform: `rotate(${r * p}deg) scale(${0.6 + 0.4 * p})`, opacity: p })} />
          )
        })}
      </AbsoluteFill>
      {/* the spotlight hunting for your units */}
      <AbsoluteFill style={{ background: `radial-gradient(170px 170px at ${lx}px ${ly}px, transparent 60%, rgba(6,12,14,${dim}) 72%)` }} />
      <AbsoluteFill style={{ opacity: dim > 0 ? 1 : 0 }}>
        <div style={at(lx - 160, ly - 160, { width: 320, height: 320, borderRadius: 999, border: `4px solid ${C.accent}`, boxShadow: `0 0 60px ${C.accent}`, opacity: dim / 0.62 })} />
      </AbsoluteFill>

      {/* group-chat message */}
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', opacity: bubbleOut }}>
        <div style={{ transform: `scale(${bubble}) translateY(${(1 - bubble) * 40}px)`, opacity: bubble, width: 620, borderRadius: 30, background: '#16252b', padding: 26, boxShadow: '0 40px 100px -30px rgba(0,0,0,.8)', fontFamily: F.body, color: '#e9f1f3' }}>
          <div style={{ display: 'flex', gap: 14, alignItems: 'center', marginBottom: 18 }}>
            <div style={{ width: 52, height: 52, borderRadius: 99, background: '#2a6a73', display: 'grid', placeItems: 'center', fontWeight: 800, fontSize: 20 }}>CR</div>
            <div><div style={{ fontWeight: 700, fontSize: 24 }}>Class Rep</div><div style={{ fontSize: 18, color: '#8fa7ae' }}>BSc Class of '27</div></div>
            <div style={{ marginLeft: 'auto', fontSize: 18, color: '#8fa7ae' }}>7:02</div>
          </div>
          <div style={{ display: 'flex', gap: 18, alignItems: 'center', background: '#0f1b20', borderRadius: 20, padding: 18 }}>
            <div style={{ width: 64, height: 76, borderRadius: 10, background: '#c8452f', display: 'grid', placeItems: 'center', fontWeight: 800, fontSize: 18, letterSpacing: '.04em' }}>PDF</div>
            <div><div style={{ fontWeight: 700, fontSize: 24 }}>DRAFT_TTT_JAN-APR.pdf</div><div style={{ fontSize: 19, color: '#8fa7ae', marginTop: 4 }}>20 pages · 790 KB</div></div>
          </div>
          <div style={{ fontSize: 26, marginTop: 16 }}>Timetable is out guys. Check your units</div>
        </div>
      </AbsoluteFill>

      {/* words */}
      <AbsoluteFill style={{ background: 'linear-gradient(180deg, transparent 55%, rgba(6,12,14,.85))' }} />
      <div style={at(140, 0, { width: 1640, height: 1080, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center' })}>
        <Kinetic text="It's a new semester." at={6} size={124} color="#fff" out={tThe - 8} style={{ justifyContent: 'center' }} />
      </div>
      <div style={at(140, 760)}>
        {f >= tTwenty - 2 && f < tHundreds - 2 && <Kinetic text="Twenty pages." at={tTwenty} size={120} color="#fff" out={tHundreds - 8} />}
        {f >= tHundreds - 2 && f < tSome - 2 && <Kinetic text="Hundreds of units." at={tHundreds} size={120} color="#fff" out={tSome - 8} />}
        {f >= tSome - 2 && <Kinetic text="Somewhere in there, are yours." at={tSome} size={110} color="#fff" accentWords={['yours']} accent="#5cc3cd" stagger={tYours - tSome > 40 ? 5 : 3} />}
      </div>
    </AbsoluteFill>
  )
}

/* 2. Brand */
export const Brand: React.FC = () => {
  const f = useCurrentFrame()
  const logo = useSpring(2, { damping: 12, stiffness: 120, mass: 0.8 })
  const word = fade(f, 10, 18)
  const codes = ['BSMA 443', 'ENGL 222', 'LINS 331', 'AGED 435', 'COMP 101', 'EAPE 411', 'BCOM 240', 'MATH 111']
  return (
    <AbsoluteFill>
      <LightBg />
      {codes.map((c, i) => {
        const a = (i / codes.length) * Math.PI * 2 + f / 160
        const r = 560 + (i % 2) * 80
        const p = fade(f, 6 + i * 2, 20)
        return <div key={c} style={at(960 + Math.cos(a) * r - 80, 540 + Math.sin(a) * r * 0.62 - 24, { fontFamily: F.mono, fontSize: 26, color: C.ink2, background: '#fff', border: `1px solid ${C.line}`, borderRadius: 999, padding: '10px 20px', opacity: p * 0.75, boxShadow: '0 10px 30px -18px rgba(15,35,42,.4)' })}>{c}</div>
      })}
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', flexDirection: 'column' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 34, transform: `translateY(${interpolate(f, [cue('brand', 'your') - 6, cue('brand', 'your') + 14], [70, 0], { ...clamp, easing: ease })}px)` }}>
          <Logo size={150} style={{ transform: `scale(${logo}) rotate(${(1 - logo) * -20}deg)`, borderRadius: 34, boxShadow: '0 30px 60px -25px rgba(15,35,42,.55)' }} />
          <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 168, letterSpacing: '-0.05em', color: C.ink, opacity: word, transform: `translateX(${(1 - word) * -30}px)` }}>e-Ratibu</div>
        </div>
        <div style={{ height: 140, marginTop: 30 }}>
          <Kinetic text="Your timetable. Just your units." at={cue('brand', 'your')} size={74} weight={560} accentWords={['units']} stagger={cue('brand', 'just') - cue('brand', 'your') > 10 ? 4 : 3} style={{ justifyContent: 'center' }} />
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  )
}

/* 3. Add the PDF */
export const Add: React.FC = () => {
  const f = useCurrentFrame()
  const k = (w: string, n = 0) => cue('add', w, n)
  const tSay = k('say'), tClass = k('class'), tRead = k('read'), tPhone = k('phone')
  const chips: [string, number][] = [['WhatsApp', k('whatsapp')], ['Email', k('email')], ['The portal', k('portal')]]
  // the PDF flies from the chips into the phone
  const fly = interpolate(f, [k('portal') + 8, tSay - 2], [0, 1], { ...clamp, easing: inOut })
  const prog = interpolate(f, [tClass + 8, tPhone + 4], [0.06, 1], { ...clamp, easing: inOut })
  return (
    <AbsoluteFill>
      <LightBg />
      <div style={at(170, 250, { width: 820 })}>
        <Eyebrow n="01" label="Add it" />
        <div style={{ height: 250, marginTop: 34 }}>
          {f < tSay && <Kinetic text="Add the PDF." at={4} size={120} out={tSay - 8} />}
          {f >= tSay - 1 && f < tRead && <Kinetic text="Exam or class?" at={tSay} size={120} out={tRead - 8} accentWords={['class?']} />}
          {f >= tRead - 1 && <Kinetic text="Read in seconds." at={tRead} size={120} accentWords={['seconds.']} />}
        </div>
        <div style={{ display: 'flex', gap: 16, marginTop: 30 }}>
          {chips.map(([c, t]) => {
            const s = interpolate(f, [t, t + 10], [0, 1], { ...clamp, easing: ease })
            return <div key={c} style={{ fontFamily: F.body, fontWeight: 600, fontSize: 30, padding: '14px 26px', borderRadius: 999, background: '#fff', border: `1px solid ${C.line}`, color: C.ink, opacity: s * (f > tSay + 30 ? 0.35 : 1), transform: `translateY(${(1 - s) * 20}px)` }}>{c}</div>
          })}
        </div>
      </div>
      {/* flying file */}
      {fly > 0 && fly < 1 && (
        <div style={at(300 + fly * 960, 700 - Math.sin(fly * Math.PI) * 260 - fly * 120, { width: 120, height: 150, borderRadius: 18, background: '#c8452f', color: '#fff', display: 'grid', placeItems: 'center', fontFamily: F.body, fontWeight: 800, fontSize: 30, transform: `rotate(${(1 - fly) * -16}deg) scale(${1 - fly * 0.5})`, boxShadow: '0 30px 60px -20px rgba(120,40,20,.6)', opacity: interpolate(fly, [0.85, 1], [1, 0]) })}>PDF</div>
      )}
      <Phone width={400} style={at(1180, 58)} screens={[{ src: '01-home', at: 0 }, { src: '02-kind', at: tSay - 4 }, { src: '03-reading', at: tClass + 6 }, { src: '04-picker', at: tPhone + 8 }]}>
        <Tap x={195} y={520} at={k('add') + 2} />
        <Tap x={195} y={397} at={tClass} />
        {f > tClass + 6 && f < tPhone + 20 && <div style={at(20, 425, { width: 350 * prog, height: 6, borderRadius: 4, background: C.accent })} />}
      </Phone>
    </AbsoluteFill>
  )
}

/* 4. Tick your units */
export const Tick: React.FC = () => {
  const f = useCurrentFrame()
  const k = (w: string, n = 0) => cue('tick', w, n)
  const tSearch = k('search'), tPaste = k('paste'), tOnce = k('once'), tDone = k('done')
  const typed = 'BSMA 443, BSMA 413, LINS 331, ENGL 222'
  const chars = Math.floor(interpolate(f, [tSearch, tPaste], [0, typed.length], clamp))
  return (
    <AbsoluteFill>
      <LightBg />
      <Phone width={400} style={at(250, 58)} screens={[{ src: '04-picker', at: 0 }, { src: '05-paste', at: tPaste + 6 }, { src: '06-choose', at: tOnce + 8 }, { src: '07-chosen', at: tOnce + 30 }, { src: '08-plan', at: tDone + 10 }]}>
        {f >= tSearch && f < tPaste + 8 && (
          <div style={at(46, 184, { width: 290, height: 32, background: '#fff', fontFamily: F.mono, fontSize: 16, color: C.ink, display: 'flex', alignItems: 'center', whiteSpace: 'nowrap', overflow: 'hidden', direction: 'rtl' })}>
            <span style={{ direction: 'ltr' }}>{typed.slice(0, chars)}<span style={{ opacity: f % 16 < 8 ? 1 : 0 }}>|</span></span>
          </div>
        )}
        <Tap x={195} y={200} at={tSearch - 6} />
        <Tap x={322} y={265} at={tOnce} />
        <Tap x={195} y={483} at={tOnce + 16} />
        <Tap x={195} y={532} at={tOnce + 24} />
        <Tap x={195} y={808} at={tDone} />
      </Phone>
      <div style={at(860, 290, { width: 960 })}>
        <Eyebrow n="02" label="Tick your units" />
        <div style={{ height: 420, marginTop: 34 }}>
          {f < tPaste && <Kinetic text="Search a code." at={4} size={120} out={tPaste - 8} />}
          {f >= tPaste - 1 && f < tDone && <Kinetic text="Or paste your whole list." at={tPaste} size={108} out={tDone - 8} accentWords={['whole']} />}
          {f >= tDone - 1 && <Kinetic text="Done." at={tDone} size={190} color={C.accent} />}
        </div>
      </div>
    </AbsoluteFill>
  )
}

/* 5. Your timetable */
export const Plan: React.FC = () => {
  const f = useCurrentFrame()
  const k = (w: string, n = 0) => cue('plan', w, n)
  const tEvery = k('every'), tList = k('list'), tCount = k('countdown'), tHeads = k('heads'), tClash = k('clash')
  const lines: [string, number][] = [['Every day.', k('every', 0)], ['Every time.', k('every', 1)], ['Every room.', k('every', 2)]]
  return (
    <AbsoluteFill>
      <LightBg />
      <div style={at(170, 250, { width: 760 })}>
        <Eyebrow n="03" label="Your timetable" />
        <div style={{ marginTop: 34, display: 'grid', gap: 6 }}>
          {lines.map(([t, a], i) => (
            <Kinetic key={t} text={t} at={a} size={112} accentWords={i === 2 ? ['room.'] : []} style={{ opacity: f > tCount ? 0.28 : 1 }} />
          ))}
        </div>
        <div style={{ marginTop: 30, fontFamily: F.body, fontSize: 36, color: C.ink2, opacity: fade(f, tList, 12) * (f > tCount ? 0.4 : 1) }}>One clean list. Nothing else.</div>
      </div>
      <Phone width={400} style={at(1060, 58)} screens={[{ src: '08-plan-full', at: 0, scroll: [[tEvery, 0], [tList + 10, 330], [tCount - 4, 330], [tCount + 14, 0], [tHeads, 0], [tHeads + 18, 420]] }]}>
        <Ring x={12} y={176} w={230} h={110} at={tCount + 8} until={tHeads - 2} />
        <Ring x={196} y={206} w={62} h={34} at={tClash - 2} until={tClash + 60} color={C.warn} />
      </Phone>
      <Callout at={tCount + 10} until={tHeads - 2} tone="accent" style={at(1530, 250)}>Next class: 10 hrs</Callout>
      <Callout at={tClash} tone="warn" style={at(1530, 280)}>Clash spotted</Callout>
    </AbsoluteFill>
  )
}

/* 6. Reminders */
const Notice: React.FC<{ at: number; title: string; body: string; when: string; y: number }> = ({ at: t, title, body, when, y }) => {
  const s = useSpring(t, { damping: 16, stiffness: 150, mass: 0.8 })
  return (
    <div style={at(900, y, { width: 760, borderRadius: 34, background: 'rgba(255,255,255,.92)', boxShadow: '0 30px 70px -30px rgba(15,35,42,.45)', border: `1px solid ${C.line}`, padding: '24px 28px', display: 'flex', gap: 22, alignItems: 'center', opacity: s, transform: `translateY(${(1 - s) * -60}px) scale(${0.94 + 0.06 * s})` })}>
      <Logo size={72} style={{ borderRadius: 18 }} />
      <div style={{ flex: 1, fontFamily: F.body }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', color: C.ink3, fontSize: 22, fontWeight: 600 }}><span>e-Ratibu</span><span>{when}</span></div>
        <div style={{ fontSize: 32, fontWeight: 700, color: C.ink, marginTop: 4 }}>{title}</div>
        <div style={{ fontSize: 26, color: C.ink2, marginTop: 2 }}>{body}</div>
      </div>
    </div>
  )
}
export const Remind: React.FC = () => {
  const k = (w: string, n = 0) => cue('remind', w, n)
  const tDay = k('day'), tHour = k('hour'), tOwn = k('own')
  return (
    <AbsoluteFill>
      <LightBg />
      <Phone width={400} style={at(250, 58)} screens={[{ src: '08-plan', at: 0 }, { src: '09-remind', at: 10, slide: true }]}>
        <Tap x={138} y={479} at={2} />
        <Ring x={20} y={500} w={350} h={54} at={tDay} until={tHour - 2} />
        <Ring x={20} y={557} w={350} h={54} at={tHour} until={tOwn - 2} />
        <Ring x={20} y={628} w={172} h={44} at={tOwn} until={tOwn + 60} />
      </Phone>
      <div style={at(900, 150)}>
        <Eyebrow n="04" label="Reminders" />
        <div style={{ marginTop: 28 }}><Kinetic text="Never miss a class." at={6} size={100} accentWords={['class.']} /></div>
      </div>
      <Notice at={tDay} y={470} when="Mon, 9:00 AM" title="ENGL 222 tomorrow" body="9am · AT · In person" />
      <Notice at={tHour} y={640} when="Tue, 8:00 AM" title="ENGL 222 in 1 hour" body="Starts 9am · AT" />
      <Callout at={tOwn} tone="accent" style={at(900, 830)}>+ Your own: 30 minutes before</Callout>
    </AbsoluteFill>
  )
}

/* 7. Table maker */
export const Table: React.FC = () => {
  const f = useCurrentFrame()
  const k = (w: string, n = 0) => cue('table', w, n)
  const tMake = k('make'), tColour = k('colour'), tLayout = k('layout'), tImage = k('image')
  const sheets: [string, number][] = [['time-teal', 0], ['time-clay', tColour], ['time-cobalt', tColour + 16], ['list-forest', tLayout], ['day-ink', tLayout + 18], ['time-teal', tImage - 10]]
  const sw = ['#0d7480', '#1f3038', '#b4442e', '#2f7d4f', '#2856a8', '#a66a12']
  const cur = [...sheets].reverse().find((s) => f >= s[1])![0]
  const selColour = { 'time-teal': 0, 'day-ink': 1, 'time-clay': 2, 'list-forest': 3, 'time-cobalt': 4 }[cur] ?? 0
  const selLayout = cur.startsWith('list') ? 0 : cur.startsWith('day') ? 1 : 2
  const card = useSpring(6)
  const saved = useSpring(tImage + 4, { damping: 14, stiffness: 160, mass: 0.7 })
  return (
    <AbsoluteFill>
      <LightBg />
      <div style={at(150, 210, { width: 560 })}>
        <Eyebrow n="05" label="Your table" />
        <div style={{ marginTop: 28, height: 230 }}>
          {f < tMake && <Kinetic text="Print it. Post it." at={4} size={104} out={tMake - 8} accentWords={['Post']} />}
          {f >= tMake - 1 && <Kinetic text="Make it yours." at={tMake} size={104} accentWords={['yours.']} />}
        </div>
        <div style={{ marginTop: 10, fontFamily: F.body, fontSize: 24, fontWeight: 600, color: C.ink3, opacity: fade(f, tColour - 6) }}>Colour</div>
        <div style={{ display: 'flex', gap: 16, marginTop: 14, opacity: fade(f, tColour - 6) }}>
          {sw.map((c, i) => <div key={c} style={{ width: 62, height: 62, borderRadius: 99, background: c, boxShadow: i === selColour ? `0 0 0 5px ${C.bg}, 0 0 0 9px ${c}` : 'none', transform: `scale(${i === selColour ? 1.06 : 1})` }} />)}
        </div>
        <div style={{ marginTop: 36, fontFamily: F.body, fontSize: 24, fontWeight: 600, color: C.ink3, opacity: fade(f, tLayout - 6) }}>Layout</div>
        <div style={{ display: 'flex', marginTop: 14, background: C.surface, borderRadius: 18, padding: 6, width: 520, opacity: fade(f, tLayout - 6), fontFamily: F.body, fontSize: 26 }}>
          {['List', 'By day', 'By time'].map((l, i) => <div key={l} style={{ flex: 1, textAlign: 'center', padding: '14px 0', borderRadius: 13, background: i === selLayout ? '#fff' : 'transparent', fontWeight: i === selLayout ? 700 : 500, color: i === selLayout ? C.ink : C.ink2, boxShadow: i === selLayout ? '0 2px 6px rgba(0,0,0,.08)' : 'none' }}>{l}</div>)}
        </div>
      </div>
      <div style={at(800, 120, { width: 1000, height: 780, perspective: 2000 })}>
        <div style={{ width: '100%', height: '100%', borderRadius: 28, background: '#fff', boxShadow: '0 60px 120px -40px rgba(15,35,42,.5)', transform: `rotateY(${-10 + card * 6}deg) rotateX(4deg) translateY(${(1 - card) * 80}px)`, opacity: card, overflow: 'hidden', position: 'relative' }}>
          {sheets.map(([s, t], i) => {
            const next = sheets[i + 1]
            const o = Math.min(interpolate(f, [t, t + 8], [i === 0 ? 1 : 0, 1], clamp), next ? interpolate(f, [next[1] + 8, next[1] + 9], [1, 0], clamp) : 1)
            return <Img key={i} src={staticFile(`shots/15-sheet-${s}.png`)} style={{ position: 'absolute', inset: 24, width: 'calc(100% - 48px)', height: 'calc(100% - 48px)', objectFit: 'contain', opacity: o }} />
          })}
        </div>
      </div>
      <Callout at={tImage + 4} tone="ink" style={at(1430, 860, { display: 'flex', gap: 14, alignItems: 'center', transform: `scale(${saved})` })}>
        <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#7fe0c8" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
        Saved to gallery
      </Callout>
    </AbsoluteFill>
  )
}

/* 8. Share with classmates */
export const Share: React.FC = () => {
  const f = useCurrentFrame()
  const k = (w: string, n = 0) => cue('share', w, n)
  const tShare = k('share'), tSkip = k('skip'), tSearch = k('search')
  const draw = interpolate(f, [tShare + 4, tSkip], [0, 1], { ...clamp, easing: inOut })
  const travel = interpolate(f, [tShare + 10, tSearch], [0, 1], { ...clamp, easing: inOut })
  const P = (t: number) => {
    const x0 = 760, y0 = 430, x1 = 1160, y1 = 430, cx = 960, cy = 170
    return [(1 - t) ** 2 * x0 + 2 * (1 - t) * t * cx + t * t * x1, (1 - t) ** 2 * y0 + 2 * (1 - t) * t * cy + t * t * y1]
  }
  const [tx, ty] = P(travel)
  return (
    <AbsoluteFill>
      <LightBg />
      <div style={at(0, 64, { width: 1920, display: 'flex', justifyContent: 'center' })}>
        <Kinetic text="Sorted? Share it with the class." at={4} size={76} accentWords={['class.']} style={{ justifyContent: 'center' }} />
      </div>
      <Phone width={330} style={at(400, 200)} screens={[{ src: '08-plan', at: 0 }, { src: '10-shared', at: tShare - 2 }]}>
      </Phone>
      <Phone width={330} style={at(1160, 200)} screens={[{ src: '01-home', at: 0 }, { src: '12-search', at: tSearch - 4 }]}>
        <Ring x={18} y={456} w={354} h={118} at={tSearch + 10} until={tSearch + 90} />
      </Phone>
      <svg style={at(0, 0)} width={1920} height={1080}>
        <path d="M760 430 Q960 170 1160 430" fill="none" stroke={C.accent} strokeWidth={4} strokeDasharray="10 14" pathLength={1} strokeDashoffset={0} style={{ strokeDasharray: `${draw} 1` }} />
      </svg>
      {travel > 0 && travel < 1 && (
        <div style={at(tx - 90, ty - 40, { width: 180, height: 80, borderRadius: 18, background: '#fff', boxShadow: '0 20px 40px -16px rgba(15,35,42,.5)', display: 'flex', alignItems: 'center', gap: 12, padding: '0 16px', fontFamily: F.body, fontWeight: 700, fontSize: 20, color: C.ink })}>
          <Logo size={44} style={{ borderRadius: 12 }} /> Kisii TTT
        </div>
      )}
      {[['You', 400 + 179], ['Your classmate', 1160 + 179]].map(([l, x], i) => (
        <div key={l as string} style={at((x as number) - 200, 1000, { width: 400, textAlign: 'center', fontFamily: F.mono, fontSize: 24, letterSpacing: '.06em', textTransform: 'uppercase', color: C.accent, opacity: fade(f, 8 + i * 6) })}>{l}</div>
      ))}
    </AbsoluteFill>
  )
}

/* 9. Offline */
export const Offline: React.FC = () => {
  const f = useCurrentFrame()
  const k = (w: string, n = 0) => cue('offline', w, n)
  const tWorks = k('works'), tBundles = k('bundles'), tStress = k('stress')
  const strike = interpolate(f, [tBundles + 4, tBundles + 16], [0, 1], { ...clamp, easing: ease })
  return (
    <AbsoluteFill>
      <LightBg />
      <div style={at(170, 300, { width: 900 })}>
        <Eyebrow n="06" label="Offline" />
        <div style={{ marginTop: 30 }}><Kinetic text="Works offline." at={tWorks - 2} size={140} accentWords={['offline.']} /></div>
        <div style={{ marginTop: 30, position: 'relative', display: 'inline-block' }}>
          <Kinetic text="No bundles, no stress." at={tBundles - 4} size={72} weight={560} color={C.ink2} />
        </div>
        <div style={{ marginTop: 40, opacity: fade(f, tStress), display: 'inline-flex', gap: 12, alignItems: 'center', fontFamily: F.mono, fontSize: 28, color: C.ink, background: '#fff', border: `1px solid ${C.line}`, borderRadius: 999, padding: '14px 26px' }}>
          <span style={{ width: 14, height: 14, borderRadius: 99, background: C.accent }} /> 0 MB used
        </div>
      </div>
      <Phone width={400} offline style={at(1180, 58)} screens={[{ src: '08-plan', at: 0 }]} />
      <div style={at(1520, 70, { opacity: strike, transform: `scale(${0.8 + strike * 0.2})`, display: 'flex', alignItems: 'center', gap: 12, background: C.ink, color: '#fff', borderRadius: 999, padding: '14px 24px', fontFamily: F.body, fontWeight: 700, fontSize: 26, boxShadow: '0 20px 40px -18px rgba(15,35,42,.6)' })}>
        <svg width="26" height="26" viewBox="0 0 24 24" fill="#fff"><path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z" /></svg>
        Airplane mode
      </div>
    </AbsoluteFill>
  )
}

/* 10. Call to action */
export const Cta: React.FC = () => {
  const f = useCurrentFrame()
  const logo = useSpring(2, { damping: 12, stiffness: 120, mass: 0.8 })
  const tYour = cue('cta', 'your')
  return (
    <AbsoluteFill style={{ background: `radial-gradient(1200px 800px at 50% 40%, #13909c, ${C.accent} 55%, #0a5a63)` }}>
      <AbsoluteFill style={{ backgroundImage: 'radial-gradient(rgba(255,255,255,.08) 1.2px, transparent 1.2px)', backgroundSize: '28px 28px' }} />
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', flexDirection: 'column' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 30 }}>
          <Logo size={140} style={{ transform: `scale(${logo})`, borderRadius: 32, boxShadow: '0 30px 60px -20px rgba(0,0,0,.45)' }} />
          <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 160, letterSpacing: '-0.05em', color: '#fff', opacity: fade(f, 8, 16) }}>e-Ratibu</div>
        </div>
        <div style={{ marginTop: 36 }}>
          <Kinetic text="Your timetable. Just your units." at={tYour} size={70} weight={560} color="#e8f6f7" style={{ justifyContent: 'center' }} />
        </div>
        <div style={{ marginTop: 60, fontFamily: F.mono, fontSize: 26, letterSpacing: '.06em', textTransform: 'uppercase', color: '#bfe6ea', opacity: fade(f, tYour + 50, 18) }}>
          Free for students · Exams & classes · Works offline
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  )
}
