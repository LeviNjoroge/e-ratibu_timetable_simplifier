import React from 'react'
import { AbsoluteFill, Audio, Sequence, interpolate, staticFile } from 'remotion'
import { C, Captions, FPS, SceneFade, TOTAL, VO, chunks, clamp, leadOf, sceneFrames, type Key } from './kit'
import { Add, Brand, Cta, Hook, Offline, Plan, Remind, Share, Table, Tick } from './scenes'

const SCENES: Record<Key, React.FC> = { hook: Hook, brand: Brand, add: Add, tick: Tick, plan: Plan, remind: Remind, table: Table, share: Share, offline: Offline, cta: Cta }
/** the on-screen headlines carry the message; flip this on for a captioned cut */
const CAPTIONS = false
const NO_CAPTIONS: Key[] = ['brand', 'cta']

export const Promo: React.FC = () => {
  const durs = sceneFrames()
  const starts = durs.map((_, i) => durs.slice(0, i).reduce((a, b) => a + b, 0))
  const voiceEnd = starts[starts.length - 1] + leadOf('cta') + VO[VO.length - 1].seconds * FPS
  const caps = VO.flatMap((v, i) => (NO_CAPTIONS.includes(v.key) ? [] : chunks(v.key, starts[i])))
  // music sits under the voice, and opens up at the start and the end
  const music = (f: number) => interpolate(f, [0, 18, 40, voiceEnd, voiceEnd + 20], [0.55, 0.5, 0.15, 0.15, 0.5], clamp)
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      <Audio src={staticFile('music.wav')} volume={music} />
      {VO.map((v, i) => {
        const Scene = SCENES[v.key]
        return (
          <Sequence key={v.key} from={starts[i]} durationInFrames={durs[i]} name={v.key}>
            <SceneFade dur={durs[i]} bg={v.key === 'hook' ? C.night : v.key === 'cta' ? C.accent : C.bg}>
              <Scene />
            </SceneFade>
            <Sequence from={Math.round(leadOf(v.key))} name={`voice ${v.key}`}>
              <Audio src={staticFile(`vo/${v.key}.mp3`)} volume={1} />
            </Sequence>
          </Sequence>
        )
      })}
      {CAPTIONS && <Captions list={caps} />}
    </AbsoluteFill>
  )
}
export const DURATION = TOTAL
