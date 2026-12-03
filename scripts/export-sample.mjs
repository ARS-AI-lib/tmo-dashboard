// Usage: node scripts/export-sample.mjs <out.pptx> [slideId ...]   (builds a deck from the sample fixture)
import { writeFile } from 'node:fs/promises'
import { buildDeck } from '../src/export/pptx.js'
import { sampleView, samplePrev, PNG_1PX } from '../src/export/fixture.js'

const [out, ...ids] = process.argv.slice(2)
if (!out) { console.error('usage: node scripts/export-sample.mjs <out.pptx> [slideId ...]'); process.exit(1) }
import { stressView } from '../src/export/fixture.js'
const view = process.env.STRESS ? stressView({ steps: 10, programs: 12 }) : sampleView()
view.tmoRoadmap = { image: { storagePath: 'roadmap/sample.png', caption: 'TMO Roadmap 2026' } }
const { pptx, skipped } = await buildDeck({
  view, prev: process.env.NO_PREV ? null : samplePrev(), title: 'ล่าสุด', cmpLabel: 'Manual',
  slides: ids.length ? ids : undefined, images: { 'roadmap/sample.png': PNG_1PX },
})
await writeFile(out, await pptx.write({ outputType: 'nodebuffer' }))
console.log(`wrote ${out}: ${pptx.slides.length} slides; skipped ${JSON.stringify(skipped)}`)
