import { bundle } from '@remotion/bundler'
import { renderStill, selectComposition } from '@remotion/renderer'
import path from 'node:path'
const serveUrl = await bundle({ entryPoint: path.resolve('src/index.ts') })
const composition = await selectComposition({ serveUrl, id: 'Promo' })
const frames = process.argv.slice(2).map(Number)
for (const frame of frames) {
  await renderStill({ serveUrl, composition, frame, output: path.resolve(`out/stills/f${String(frame).padStart(4, '0')}.png`), scale: 0.5 })
  console.log('frame', frame)
}
