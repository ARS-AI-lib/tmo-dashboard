import { describe, expect, it } from 'vitest'
import JSZip from 'jszip'
import { SLIDE_IDS, exportDeck, buildDeck, collectImagePaths, countSlides, exportFileName, loadImages, planSlides, slideAvailability, slugLabel } from './pptx.js'
import { imageSize } from './imageSize.js'
import { PNG_1PX, sampleView, samplePrev, stressView } from './fixture.js'
import { FONT as DECK_FONT, addText } from './theme.js'
import { EMBEDDED_FONT, embedFonts } from './embedFonts.js'

const FONT = 'Google Sans'
const NOW = new Date('2026-12-14T05:00:00Z')
const FOOT = 'TMO Performance Report · ข้อมูล ณ 14 ธ.ค. 2569'
const opts = (o = {}) => ({ now: NOW, ...o })
async function xmls(pptx) {
  const buf = await pptx.write({ outputType: 'nodebuffer' })
  const zip = await JSZip.loadAsync(buf)
  const names = Object.keys(zip.files).filter((n) => /^ppt\/slides\/slide\d+\.xml$/.test(n)).sort((a, b) => parseInt(a.match(/(\d+)\.xml/)[1]) - parseInt(b.match(/(\d+)\.xml/)[1]))
  return Promise.all(names.map((n) => zip.file(n).async('string')))
}
const texts = (x) => [...x.matchAll(/<a:t>([^<]*)<\/a:t>/g)].map((m) => m[1].replace(/&amp;/g, '&'))
const count = async (o) => (await buildDeck(opts(o))).pptx.slides.length
const deck = async (o) => xmls((await buildDeck(opts(o))).pptx)

// a fake Tech coach capture (tmoCaptureTechCoach result) with 1x1 PNGs, captured 14 Dec 2026 17:31 Bangkok
const b64 = PNG_1PX.replace(/^data:image\/png;base64,/, '')
// new contract: sections overview / calendar / validation / holidays, each 0 or 1 PNG; capture() has all four (one collage slide)
const capture = (keys = ['overview', 'calendar', 'validation', 'holidays']) => ({ capturedAt: '2026-12-14T10:31:00.000Z', url: 'https://example.test/', width: 1280, sections: Object.fromEntries(['overview', 'calendar', 'validation', 'holidays'].map((k) => [k, keys.includes(k) ? [b64] : []])) })
const withRoadmap = (view) => { view.tmoRoadmap = { image: { storagePath: 'roadmap/a.png', caption: 'แผนงาน' } }; return view }

describe('slide list', () => {
  it('has the cover and contents first; the Training ids are a coach pair, Agile before Tech', () => {
    expect(SLIDE_IDS).toEqual(['cover', 'contents', 'overview', 'pilot', 'contribution', 'training-overall', 'training-agile', 'training-tech', 'wolfy', 'roadmap', 'certificates'])
  })
  it('cover and contents are available whenever there is a view', () => {
    expect(slideAvailability(sampleView(), 'cover').ok).toBe(true)
    expect(slideAvailability(sampleView(), 'contents').ok).toBe(true)
    expect(slideAvailability(null, 'cover').ok).toBe(false)
  })
})

describe('buildDeck slide counts', () => {
  it('full fixture without a capture: cover, contents, overview, pilot, Agile coach (grid + overview), wolfy, certificates; Tech coach and roadmap skipped', async () => {
    const { pptx, skipped } = await buildDeck(opts({ view: sampleView(), title: 'ล่าสุด' }))
    expect(pptx.slides.length).toBe(10) // + contribution + training overall
    expect(skipped).toEqual([{ id: 'training-tech', reason: 'ไม่มีภาพแผนอบรม Tech coach' }, { id: 'roadmap', reason: 'ยังไม่มีรูป roadmap' }])
  })
  it('with a full Tech coach capture: one collage slide right after the Agile coach slides', async () => {
    expect(await count({ view: sampleView(), techCapture: capture() })).toBe(11)
  })
  it('adds the roadmap slide when the image is loaded', async () => {
    expect(await count({ view: withRoadmap(sampleView()), images: { 'roadmap/a.png': PNG_1PX } })).toBe(11)
  })
  it('a roadmap image path with failed download is skipped with a reason', async () => {
    const { skipped } = await buildDeck(opts({ view: withRoadmap(sampleView()), slides: ['roadmap'], images: {} }))
    expect(skipped[0].id).toBe('roadmap')
  })
  it('slides:[pilot] gives exactly one slide', async () => {
    expect(await count({ view: sampleView(), slides: ['pilot'] })).toBe(1)
  })
  it('follows the slide order given', async () => {
    const x = await deck({ view: sampleView(), slides: ['wolfy', 'overview'] })
    expect(texts(x[0])).toContain('Wolfy Roadmap')
    expect(texts(x[1])).toContain('ภาพรวม AI-SDLC')
  })
  it('prev null does not throw', async () => {
    await expect(buildDeck(opts({ view: sampleView(), prev: null }))).resolves.toBeTruthy()
  })
  it('null sections are skipped with reasons (cover and contents still render only when they can)', async () => {
    const view = sampleView()
    view.pilot = null; view.contribution = null; view.wolfy = null; view.certificates = null; view.training = null; view.aiSdlc = null
    const { pptx, skipped } = await buildDeck(opts({ view }))
    expect(pptx.slides.length).toBe(1) // the cover; contents has nothing to list
    expect(skipped.length).toBe(10)
    expect(skipped.every((s) => s.reason)).toBe(true)
    expect(skipped.find((s) => s.id === 'contents').reason).toBeTruthy()
  })
  it('null view does not throw and skips everything', async () => {
    const { pptx, skipped } = await buildDeck(opts({ view: null }))
    expect(pptx.slides.length).toBe(0)
    expect(skipped.length).toBeGreaterThan(0)
  })
})

describe('countSlides', () => {
  it('matches what buildDeck produces', async () => {
    const view = withRoadmap(sampleView())
    for (const tc of [null, capture(), capture(['overview']), capture(['calendar', 'holidays'])]) {
      for (const slides of [undefined, ['pilot'], ['training-tech', 'certificates'], ['cover', 'contents'], ['contents', 'wolfy']]) {
        const { pptx } = await buildDeck(opts({ view, slides, images: { 'roadmap/a.png': PNG_1PX }, techCapture: tc }))
        expect(countSlides(view, slides, { 'roadmap/a.png': PNG_1PX }, tc)).toBe(pptx.slides.length)
      }
    }
  })
  it('a roadmap whose image did not load counts zero when the image map is given', () => {
    const view = withRoadmap(sampleView())
    expect(countSlides(view, ['roadmap'])).toBe(1)
    expect(countSlides(view, ['roadmap'], {})).toBe(0)
  })
  it('a program with a schedule rule gets NO schedule slide (schedule slides built from our data are gone)', async () => {
    const view = sampleView()
    expect(view.training.programs[0].schedule.rule).toBeTruthy()
    const { pptx } = await buildDeck(opts({ view, slides: ['training-agile'] }))
    expect(pptx.slides.length).toBe(2) // grid + overview only
    expect(countSlides(view, ['training-agile'])).toBe(2)
    for (const x of await xmls(pptx)) expect(texts(x).some((t) => t.startsWith('ตารางเรียน'))).toBe(false)
  })
  it('contents is dropped when nothing else is selected', () => {
    expect(planSlides(sampleView(), ['contents']).find((p) => p.id === 'contents').count).toBe(0)
  })
})

describe('cover', () => {
  it('shows the eyebrow, Thai title, English title, subtitle, period and data date; no footer, no app logo', async () => {
    const [x] = await deck({ view: sampleView(), slides: ['cover'], title: 'W50 · ธันวาคม 2569', asOf: '2026-12-14' })
    const t = texts(x)
    expect(t).toEqual(expect.arrayContaining(['AI-SDLC ADOPTION REPORT', 'รายงานผลการดำเนินงาน', 'TMO Performance', 'Transformation Management Office', 'งวดรายงาน', 'W50 · ธันวาคม 2569', 'ข้อมูล ณ', '14 ธ.ค. 2569']))
    expect(t.join(' ')).not.toMatch(/\d+ \/ \d+/)
    expect(t.join(' ')).not.toContain('Wolfy')
    expect(x.match(/<p:pic>/g).length).toBe(3) // rings + the two brand logos (the gradient is the slide background)
    expect(x).toContain('<p:bg>')
    expect(x).toContain('descr="Arise"')
    expect(x).toContain('descr="Infinitas"')
  })
  it('logos sit at the top right, larger than on content slides', async () => {
    const [x] = await deck({ view: sampleView(), slides: ['cover'] })
    const pics = [...x.matchAll(/<p:pic>[\s\S]*?<a:off x="(\d+)" y="(\d+)"\/>\s*<a:ext cx="(\d+)" cy="(\d+)"\/>[\s\S]*?<\/p:pic>/g)].map((m) => m.slice(1).map(Number))
    const logos = pics.filter(([, , , cy]) => cy / 914400 < 0.6 && cy / 914400 > 0.4)
    expect(logos.length).toBe(2)
    for (const [ox, oy] of logos) { expect(ox / 914400).toBeGreaterThan(9); expect(oy / 914400).toBeLessThan(1) }
  })
})

describe('contents', () => {
  it('lists only the sections in the deck, with English descriptions and no numbers before the titles', async () => {
    const x = await deck({ view: sampleView(), slides: ['contents', 'overview', 'wolfy'] })
    const t = texts(x[0])
    expect(t).toContain('Contents')
    expect(t).toEqual(expect.arrayContaining(['AI-SDLC Overview', 'Wolfy Roadmap', 'Released, Developing, Upcoming']))
    expect(t).not.toContain('AI Package')
    expect(t).not.toContain('AI Certificate')
    for (const s of t.filter((v) => !/^\d+ \/ \d+$/.test(v))) expect(s).not.toMatch(/^\d+[.)]?\s/)
    expect(x[0]).toContain('prst="roundRect"') // icon tiles
    expect((x[0].match(/prst="line"/g) || []).length).toBeGreaterThan(4)
  })
  it('a full deck lists every section once, in deck order', async () => {
    const view = withRoadmap(sampleView())
    const x = await deck({ view, images: { 'roadmap/a.png': PNG_1PX }, techCapture: capture() })
    const t = texts(x[1])
    const order = ['AI-SDLC Overview', 'AI Package', 'Contribution', 'Training · Agile coach', 'Training · Tech coach', 'Wolfy Roadmap', 'TMO Roadmap', 'AI Certificate']
    const items = t.filter((s) => order.includes(s))
    expect(items.sort((a, b) => order.indexOf(a) - order.indexOf(b))).toEqual(order)
    expect(t.filter((s) => s === 'Wolfy Roadmap').length).toBe(1)
  })
  it('a Tech coach section without a capture is not listed', async () => {
    const x = await deck({ view: sampleView(), slides: ['contents', 'training-agile', 'training-agile'] })
    expect(texts(x[0])).toContain('Training · Agile coach')
    expect(texts(x[0])).not.toContain('Training · Tech coach')
  })
  it('does not list a section that was skipped', async () => {
    const view = sampleView()
    view.tmoRoadmap = { image: { storagePath: 'roadmap/a.png' } }
    const x = await deck({ view, slides: ['contents', 'overview', 'roadmap'], images: {} }) // image failed to load
    expect(texts(x[0])).not.toContain('TMO Roadmap')
  })
})

describe('frame: logos, glow, footer', () => {
  it('every slide except the cover has the brand logos, the footer text and "n / N"', async () => {
    const xs = await deck({ view: sampleView(), asOf: '2026-12-14' })
    expect(xs.length).toBe(10)
    xs.forEach((x, i) => {
      const t = texts(x)
      if (i === 0) { expect(t).not.toContain(FOOT); return }
      expect(t).toContain(FOOT)
      expect(t).toContain(`${i + 1} / 10`)
      expect(x).toContain('descr="Arise"')
      expect(x).toContain('descr="Infinitas"')
      expect(x.match(/<p:pic>/g).length).toBeGreaterThanOrEqual(4) // glow, two logos, footer accent line
    })
  })
  it('the data date defaults to today in Bangkok', async () => {
    const xs = await deck({ view: sampleView(), slides: ['overview'], now: new Date('2026-12-14T20:00:00Z') }) // already 15 Dec in Bangkok
    expect(texts(xs[0])).toContain('TMO Performance Report · ข้อมูล ณ 15 ธ.ค. 2569')
  })
  it('numbers count the real deck when slides are skipped or selected', async () => {
    const xs = await deck({ view: sampleView(), slides: ['overview', 'pilot'] })
    expect(texts(xs[1])).toContain('2 / 2')
  })
})

describe('slide content', () => {
  it('uses the deck font everywhere and keeps text as native text', async () => {
    const all = (await deck({ view: sampleView(), prev: samplePrev() })).join('')
    expect(all).toContain(`typeface="${FONT}"`)
    expect(all).not.toMatch(/typeface="(?!Google Sans")/) // no other font leaks in (e.g. a stale hard-coded face)
  })
  it('uses design tokens only: no colour of the pre-v2 palette', async () => {
    const all = (await deck({ view: sampleView(), prev: samplePrev() })).join('')
    for (const old of ['F4F6FB', '3B6FE0', '1F8A5B', 'DDE3F0', '2550B8']) expect(all).not.toContain(`val="${old}"`)
    expect(all).toContain('val="1F5BE0"')
  })
  it('no text contains a sentence with an em dash (a lone dash is the empty-value placeholder)', async () => {
    const { pptx } = await buildDeck(opts({ view: sampleView(), prev: samplePrev() }))
    const all = [...(await xmls(pptx)), ...(await notesOf(pptx))].flatMap(texts)
    for (const t of all) if (t.includes('—')) expect(t.trim()).toBe('—')
  })
  it('shows deltas only in compare mode, in design colours', async () => {
    const view = sampleView()
    const prev = samplePrev()
    const withPrev = (await deck({ view, prev, slides: ['overview'] })).join('')
    const without = (await deck({ view, prev: null, slides: ['overview'] })).join('')
    expect(withPrev).toContain('+15')
    expect(without).not.toContain('+15')
    expect(withPrev).toContain('15803D')
  })
  it('uses the real minus sign for negative deltas', async () => {
    const view = sampleView()
    const prev = samplePrev()
    prev.aiSdlc.agents += 18 // current is now lower than the compared report
    const x = (await deck({ view, prev, slides: ['overview'] })).join('')
    expect(x).toContain('−3')
    expect(x).toContain('D93A40')
  })
  it('stat cards are soft rounded cards with a shadow and a translucent hairline border, not lines between', async () => {
    const [x] = await deck({ view: sampleView(), slides: ['overview'] })
    expect(x).toContain('<a:outerShdw')
    expect(x).toMatch(/<a:srgbClr val="D6DEEA"><a:alpha val="70000"\/>/)
  })
})

describe('compact headers and counter cards', () => {
  const sizeOf = (x, text) => +(([...x.matchAll(/<a:r>([\s\S]*?)<\/a:r>/g)].find((r) => r[1].includes(`<a:t>${text}</a:t>`))?.[1].match(/ sz="(\d+)"/) || [])[1])
  it('the header is only the title: 22pt, accent blue, no eyebrow line above it; the cover title stays big', async () => {
    const [o] = await deck({ view: sampleView(), slides: ['overview'] })
    expect(sizeOf(o, 'ภาพรวม AI-SDLC')).toBe(2200)
    const titleRun = [...o.matchAll(/<a:r>([\s\S]*?)<\/a:r>/g)].find((r) => r[1].includes('<a:t>ภาพรวม AI-SDLC</a:t>'))[1]
    expect(titleRun).toContain('val="1F5BE0"')
    expect(texts(o)).not.toContain('AI AGENT LIBRARY')
    expect(texts(o).some((t) => t.startsWith('ทั้งหมด'))).toBe(true)
    const [c] = await deck({ view: sampleView(), slides: ['cover'] })
    expect(sizeOf(c, 'รายงานผลการดำเนินงาน')).toBe(4200)
    const xs = await deck({ view: sampleView(), slides: ['training-agile'] })
    expect(sizeOf(xs[1], 'ใช้ AI ในงานธุรกิจจริง')).toBe(2200) // xs[0] is the overview grid, xs[1] the program's overview+journey slide
  })
  it('stat cards are small: 0.72in single-line (0.86in with a bar), numbers 22pt', async () => {
    for (const id of ['overview', 'training-agile', 'certificates']) {
      const [x] = await deck({ view: sampleView(), slides: [id] })
      const cards = [...x.matchAll(/<p:sp>(?:(?!<\/p:sp>)[\s\S])*?<a:outerShdw[\s\S]*?<\/p:sp>/g)].map((m) => +/<a:ext cx="\d+" cy="(\d+)"/.exec(m[0])[1] / 914400)
      expect(cards.length).toBeGreaterThan(1)
      for (const h of cards) expect(h).toBeLessThanOrEqual(1.2)
      if (id === 'overview') for (const h of cards) expect(h).toBeCloseTo(0.72, 2)
    }
    const [o] = await deck({ view: sampleView(), slides: ['overview'] })
    expect(sizeOf(o, '120')).toBe(2200)
  })
  it('content starts at about 1.2in (the title sits where the eyebrow was)', async () => {
    const [o] = await deck({ view: sampleView(), slides: ['overview'] })
    const ys = [...o.matchAll(/<p:sp>[\s\S]*?<\/p:sp>/g)].filter((m) => m[0].includes('outerShdw')).map((m) => +/<a:off x="-?\d+" y="(\d+)"/.exec(m[0])[1] / 914400)
    expect(Math.min(...ys)).toBeCloseTo(1.2, 2)
  })
  it('the footer is small: 7pt text, a short thin accent line, below y 7.08', async () => {
    const [o] = await deck({ view: sampleView(), slides: ['overview'], asOf: '2026-12-14' })
    const foot = [...o.matchAll(/<p:sp>[\s\S]*?<\/p:sp>/g)].map((m) => m[0]).find((x) => x.includes('ข้อมูล ณ'))
    expect(foot).toContain('sz="700"')
    expect(+/<a:off x="\d+" y="(\d+)"/.exec(foot)[1] / 914400).toBeGreaterThanOrEqual(7.1)
    const line = [...o.matchAll(/<p:pic>[\s\S]*?<\/p:pic>/g)].map((m) => m[0]).map((x) => /<a:ext cx="(\d+)" cy="(\d+)"/.exec(x).slice(1).map(Number)).find(([cx, cy]) => cy / 914400 < 0.05)
    expect(line[0] / 914400).toBeLessThan(0.35)
  })
  it('the deck font is Google Sans and no other typeface appears', async () => {
    const all = (await deck({ view: sampleView() })).join('')
    const faces = new Set([...all.matchAll(/typeface="([^"]+)"/g)].map((m) => m[1]))
    expect([...faces].filter((f) => !f.startsWith('+') && f !== FONT)).toEqual([])
    expect(all).not.toContain('IBM Plex')
  })
})

describe('a count and its share are separated by " · " (like NumPair on the web)', () => {
  const paragraphs = (x) => [...x.matchAll(/<a:p>([\s\S]*?)<\/a:p>/g)].map((p) => [...p[1].matchAll(/<a:t>([^<]*)<\/a:t>/g)].map((m) => m[1]).join(''))
  it('no paragraph has a digit followed by a space and another digit/percent on overview, pilot, training, wolfy and certificates', async () => {
    const view = sampleView()
    view.training.programs = progs(2)
    for (const prev of [null, samplePrev()]) {
      const xs = await deck({ view, prev, slides: ['overview', 'pilot', 'training-agile', 'wolfy', 'certificates'] })
      for (const x of xs) for (const t of paragraphs(x)) {
        const bad = /\d%?\s+[\d]/.exec(t.replace(/Q\d \d{4}/g, '').replace(/\d+ \/ \d+$/, ''))
        expect({ t, bad: bad?.[0] }).toEqual({ t, bad: undefined })
      }
    }
  })
  it('legend, KPI card, pilot actual adoption and the response rate show the pair with the separator', async () => {
    const view = sampleView()
    view.training.programs = progs(2)
    const o = paragraphs((await deck({ view, slides: ['overview'] }))[0]).join('\n')
    expect(o).toMatch(/60 · 41\.7%/) // status legend
    expect(o).toContain('· 42%')
    const p = paragraphs((await deck({ view, slides: ['pilot'] }))[0]).join('\n')
    expect(p).toMatch(/57% · 8\/14/) // computed: sum Using / sum Committed over the stage rows
    expect(p).toMatch(/23% · \d+\/\d+/) // Package adoption: sum Committed / sum Total skills
    const t = paragraphs((await deck({ view, slides: ['training-agile'] }))[0]).join('\n') // [0] is the overview grid; progs() programs default to Agile coach
    expect(t).toMatch(/ตอบแบบประเมิน \d+\/\d+ · \d+%/)
  })
})

describe('the overview grid layout is computed from content (reused for either coach)', () => {
  const mk = (n, scores) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `Program ${i + 1}`, coach: 'agile', subtitle: 'sub', dateText: '', order: i, scoreMax: 4, sessions: Array.from({ length: scores[i] || 1 }, (_, k) => ({ id: `s${k}`, date: '2026-11-12', attendees: 20, respondents: 10, score: 3.5 + k / 10 })), journey: [], schedule: null }))
  it('rows with a คะแนนรายรอบ line are taller; every text box stays inside its row and above the footer; no rule above the grid', async () => {
    const view = sampleView()
    view.training.programs = mk(6, [4, 1, 1, 1, 1, 1])
    const [x] = await deck({ view, slides: ['training-agile'] }) // [0] is the overview grid (none of these programs has a cover/journey/schedule)
    const boxes = [...x.matchAll(/<p:sp>[\s\S]*?<\/p:sp>/g)].map((m) => m[0]).filter((sp) => /<a:t>/.test(sp)).map((sp) => ({ t: /<a:t>([^<]*)/.exec(sp)[1], y: +/<a:off x="\d+" y="(\d+)"/.exec(sp)[1] / 914400, h: +/<a:ext cx="\d+" cy="(\d+)"/.exec(sp)[1] / 914400 }))
    const scores = boxes.find((b) => b.t.startsWith('คะแนนรายรอบ'))
    expect(scores).toBeTruthy()
    const row2 = boxes.filter((b) => b.t === 'Program 4')[0]
    expect(scores.y + scores.h).toBeLessThanOrEqual(row2.y - 0.05) // inside row 1, not overlapping row 2
    for (const b of boxes.filter((b) => b.y > 2 && b.y < 7)) expect(b.y + b.h).toBeLessThanOrEqual(7.0)
    // no horizontal rule between rows or above the grid (only thin vertical dividers)
    const lines = [...x.matchAll(/<p:sp>[\s\S]*?<\/p:sp>/g)].map((m) => m[0]).filter((sp) => sp.includes('prst="line"')).map((sp) => +/<a:ext cx="(\d+)"/.exec(sp)[1])
    const logoDivider = 0
    expect(lines.filter((cx) => cx > 0 && cx !== logoDivider).length).toBe(0)
  })
})

describe('overview card order, column widths and counter-card secondary text', () => {
  const sp = (x) => [...x.matchAll(/<p:sp>[\s\S]*?<\/p:sp>/g)].map((m) => m[0])
  const geo = (b) => ({ x: +/<a:off x="(\d+)"/.exec(b)[1] / 914400, y: +/<a:off x="\d+" y="(\d+)"/.exec(b)[1] / 914400, w: +/<a:ext cx="(\d+)"/.exec(b)[1] / 914400, h: +/<a:ext cx="\d+" cy="(\d+)"/.exec(b)[1] / 914400 })
  it('cards run AI Agents, Skills, SDLC process, Ready to Use', async () => {
    const [x] = await deck({ view: sampleView(), slides: ['overview'] })
    const labels = ['AI Agents', 'Skills', 'SDLC process ที่ครอบคลุม', 'Ready to Use']
    const xs = labels.map((l) => geo(sp(x).find((b) => b.includes(`<a:t>${l}</a:t>`))).x)
    expect([...xs].sort((a, b) => a - b)).toEqual(xs)
  })
  it('the Portal downloads column is 20% then 5% twice narrower than the old 48.8% share and the left column took the width', async () => {
    const [x] = await deck({ view: sampleView(), slides: ['overview'] })
    const head = geo(sp(x).find((b) => b.includes('<a:t>Portal downloads</a:t>')))
    const left = geo(sp(x).find((b) => b.includes('<a:t>สถานะรวม</a:t>')))
    const CWD = 13.33 * (1 - 0.088)
    const gapIn = 13.33 * 0.034
    const oldRw = (CWD - gapIn) / 2.05
    const rightW = left.x + (CWD) - head.x // right column spans from its x to the right margin
    expect(rightW).toBeCloseTo(oldRw * 0.8 * 0.95 * 0.95, 1)
  })
  it('secondary text in a counter card is right-aligned to the card padding and bottom-aligned with the value row; "/ 4" style continuations stay attached', async () => {
    const xs = await deck({ view: sampleView(), slides: ['training-agile'] })
    const x = xs[1] // the program's overview+journey slide (xs[0] is the grid)
    const sub = sp(x).find((b) => b.includes('<a:t>เรียนแล้ว 0 · คงเหลือ 38</a:t>'))
    expect(sub).toContain('algn="r"')
    expect(sub).toContain('anchor="b"')
    const card = sp(x).filter((b) => b.includes('outerShdw')).map(geo).find((c) => geo(sub).x > c.x && geo(sub).x < c.x + c.w)
    expect(geo(sub).x + geo(sub).w).toBeCloseTo(card.x + card.w - 13.33 * 0.012, 2)
    // "/ 4 · ดีมาก" is a tail: it sits in the same paragraph as the value, on the overview grid slide
    const val = sp(xs[0]).find((b) => b.includes('/ 4 · '))
    expect(val).toMatch(/<a:t>3\.|<a:t>4\./)
  })
})

describe('overview stage order and bar', () => {
  it('stage rows run Initiation, Discovery, Design, Build, Test, Deployment, Post Development; unknown stages come last', async () => {
    const view = sampleView()
    view.aiSdlc.stages = ['Post Development', 'Test', 'Zeta', 'Build', 'Deployment', 'Initiation', 'Design', 'Discovery'].map((stage) => ({ phase: 'DEVELOPMENT', stage, sampleProcess: '', ru: 1, pilot: 1 }))
    const [x] = await deck({ view, slides: ['overview'] })
    const names = texts(x).filter((t) => ['Initiation', 'Discovery', 'Design', 'Build', 'Test', 'Deployment', 'Post Development', 'Zeta'].includes(t))
    expect(names).toEqual(['Initiation', 'Discovery', 'Design', 'Build', 'Test', 'Deployment', 'Post Development', 'Zeta'])
  })
  it('the status bar is 15% lower than before (0.17in instead of 0.2in)', async () => {
    const [x] = await deck({ view: sampleView(), slides: ['overview'] })
    const hs = [...x.matchAll(/<p:sp>[\s\S]*?<\/p:sp>/g)].map((m) => m[0]).filter((s) => s.includes('prst="roundRect"') && s.includes('<a:srgbClr val="15803D"/>')).map((s) => +/<a:ext cx="\d+" cy="(\d+)"/.exec(s)[1] / 914400)
    expect(hs.some((h) => Math.abs(h - 0.17) < 0.005)).toBe(true)
  })
})

describe('overview', () => {
  it('shows Portal downloads by area with the top item of each area, plus the status legend and SDLC stage rows', async () => {
    const [x] = await deck({ view: sampleView(), slides: ['overview'] })
    const t = texts(x)
    expect(t).toContain('Portal downloads')
    expect(t).toEqual(expect.arrayContaining(['Delivery Management', 'Architecture', 'SIT']))
    expect(t.some((s) => s.includes('Daily Scrum') && !s.includes('Detail'))).toBe(true) // อันดับ 1 of Delivery Management
    expect(t).toContain('อันดับ 1 · ')
    expect(t).toEqual(expect.arrayContaining(['Ready to Use', 'Pilot', 'In Progress', 'To Do', 'SDLC Stage', 'Initiation', 'Discovery']))
  })
  it('does not print an "and N more areas" line (removed on purpose)', async () => {
    const view = sampleView()
    view.downloads.items.push(...['A1', 'A2', 'A3'].map((area) => ({ name: `x${area}`, count: 1, area })))
    const [x] = await deck({ view, slides: ['overview'] })
    expect(texts(x).some((s) => /^และอีก \d+ Area$/.test(s))).toBe(false)
  })
  it('no downloads: a plain empty note instead of a broken list', async () => {
    const view = sampleView()
    view.downloads.items = []
    const [x] = await deck({ view, slides: ['overview'] })
    expect(texts(x)).toContain('ยังไม่มีข้อมูลดาวน์โหลด')
  })
})

describe('pilot', () => {
  it('is ONE slide: indicator rows and the SDLC stage heatmap together, with the common Agents/Skills line', async () => {
    const view = sampleView()
    const { pptx } = await buildDeck(opts({ view, slides: ['pilot'] }))
    expect(pptx.slides.length).toBe(1)
    const t = texts((await xmls(pptx))[0])
    expect(t).toEqual(expect.arrayContaining(['AI Package', 'OpenAPI', 'AI Maturity', 'Package adoption', 'Committed / AI Package', 'Actual adoption', 'Skill Used / Skill Committed', 'AI Satisfaction', 'ความคืบหน้า Agile-AI Package', 'Discovery', 'ยังไม่ commit']))
    expect(t).not.toContain('Adoption package')
    expect(t).not.toContain('ใช้จริง / ทั้งหมด')
    expect(t.some((s) => s.includes('Agents และ Skills ที่ถูกนำไปใช้ Pilot'))).toBe(true)
    expect(t.join('')).toMatch(/\d+%/)
  })
  it('metric rows run AI Maturity, Package adoption, Actual adoption, AI Satisfaction; no Contribution row and no totals row in the heatmap', async () => {
    const view = sampleView()
    view.pilot.stages = [...view.pilot.stages.filter((x) => x !== 'Contribution'), 'Contribution']
    const [x] = await deck({ view, slides: ['pilot'] })
    const ys = ['AI Maturity', 'Package adoption', 'Actual adoption', 'AI Satisfaction'].map((l) => +/<a:off x="\d+" y="(\d+)"/.exec([...x.matchAll(/<p:sp>[\s\S]*?<\/p:sp>/g)].map((m) => m[0]).find((sp) => sp.includes(`<a:t>${l}</a:t>`)))[1])
    expect([...ys].sort((a, b) => a - b)).toEqual(ys)
    expect(texts(x)).not.toContain('Contribution')
    expect(texts(x)).not.toContain('รวมทุก stage')
  })
  it('the common line shows the combined count when the view model provides it', async () => {
    const view = sampleView()
    view.pilot.teams.forEach((t) => { t.actualAdoption = { used: 3, total: 10 } })
    const [x] = await deck({ view, slides: ['pilot'] })
    expect(texts(x).some((s) => s.includes('Agents และ Skills ที่ถูกนำไปใช้ Pilot'))).toBe(true)
  })
  it('satisfaction numbers use the level colours of satTone', async () => {
    const view = sampleView()
    view.pilot.teams[0].satisfaction = { score: 3.9, max: 4 } // ดีมาก
    view.pilot.teams[1].satisfaction = { score: 3.5, max: 4 } // ดี
    view.pilot.teams[2].satisfaction = { score: 2.8, max: 4 } // ควรปรับ
    const [x] = await deck({ view, slides: ['pilot'] })
    const colorOf = (txt) => [...x.matchAll(/<a:r>([\s\S]*?)<\/a:r>/g)].find((r) => new RegExp(`<a:t>${txt}</a:t>`).test(r[1]))?.[1].match(/srgbClr val="(\w{6})"/)?.[1]
    expect(colorOf('3.9')).toBe('15803D')
    expect(colorOf('3.5')).toBe('1F5BE0')
    expect(colorOf('2.8')).toBe('9A5B00')
  })
  it('heatmap cells are filled shapes with the heat tokens (darkest for a 100% cell)', async () => {
    const [x] = await deck({ view: sampleView(), slides: ['pilot'] })
    expect(x).toContain('val="1A4FD1"')
    expect(x).toContain('val="EEF2F8"')
  })
  it('maturity is drawn as pills (Team = accent, Individual = soft blue)', async () => {
    const [x] = await deck({ view: sampleView(), slides: ['pilot'] })
    expect(x).toContain('val="D9E8FF"')
    expect(texts(x)).toEqual(expect.arrayContaining(['Team', 'Individual']))
    expect(texts(x).some((t) => t === '→' || t === '↓')).toBe(true)
  })
})

describe('segment legends on the slides', () => {
  it('the overview legend lists every non-zero status once, with value and percentage', async () => {
    const [x] = await deck({ view: sampleView(), slides: ['overview'] })
    const t = texts(x)
    for (const label of ['In Progress', 'To Do']) expect(t.filter((s) => s === label).length).toBe(1)
    expect(t.filter((s) => s === 'Pilot').length).toBe(1)
    expect(t.filter((s) => s === 'Ready to Use').length).toBe(2) // stat card + legend
    expect(t.join(' ')).toContain('41.7%')
  })
})

describe('Tech coach: screenshots of the external learning-plan page', () => {
  const picsOf = (x) => [...x.matchAll(/<p:pic>[\s\S]*?<\/p:pic>/g)].map((m) => ({ x: +/<a:off x="(\d+)" y="(\d+)"/.exec(m[0])[1] / 914400, y: +/<a:off x="\d+" y="(\d+)"/.exec(m[0])[1] / 914400, w: +/<a:ext cx="(\d+)" cy="\d+"/.exec(m[0])[1] / 914400, h: +/<a:ext cx="\d+" cy="(\d+)"/.exec(m[0])[1] / 914400 }))
  const content = (x) => picsOf(x).filter((p) => p.y >= 1.1 && p.y < 7.0 && p.w > 0.5) // skip glow / logos / footer line
  it('a full capture gives ONE "Tech coach" collage slide: overview top-left with validation + holidays side by side under it, the calendar on the right', async () => {
    const xs = await deck({ view: sampleView(), slides: ['training-tech'], techCapture: capture() })
    expect(xs.length).toBe(1)
    expect(texts(xs[0])).toContain('Tech coach')
    expect(texts(xs[0])).not.toContain('Tech coach · AI for Business')
    const imgs = content(xs[0])
    expect(imgs.length).toBe(4)
    const [ov, val, hol, cal] = imgs // drawing order: overview, validation, holidays, calendar
    expect(ov.x).toBeLessThan(cal.x) // overview in the left column, calendar on the right
    expect(ov.y).toBeLessThan(val.y) // validation / holidays under the overview
    expect(val.x).toBeLessThan(hol.x) // side by side
    expect(Math.abs(val.y - hol.y)).toBeLessThan(0.3)
    expect(Math.max(val.x, hol.x)).toBeLessThan(cal.x) // both stay in the left column
  })
  it('falls back to two slides when the overview or the calendar is missing; nothing when empty', async () => {
    const a = await deck({ view: sampleView(), slides: ['training-tech'], techCapture: capture(['overview', 'validation', 'holidays']) })
    expect(a.map((x) => texts(x).includes('Tech coach · ตารางเรียน'))).toEqual([false, true])
    const b = await deck({ view: sampleView(), slides: ['training-tech'], techCapture: capture(['calendar', 'holidays']) })
    expect(b.length).toBe(1)
    expect(texts(b[0])).toContain('Tech coach · ตารางเรียน')
    const { skipped } = await buildDeck(opts({ view: sampleView(), slides: ['training-tech'], techCapture: capture([]) }))
    expect(skipped).toEqual([{ id: 'training-tech', reason: 'ไม่มีภาพแผนอบรม Tech coach' }])
  })
  it('the footer reads "ภาพจากแผนอบรม AI for Business ณ <date time> น." in Bangkok time (instead of the normal footer)', async () => {
    const xs = await deck({ view: sampleView(), slides: ['training-tech'], techCapture: capture(['overview', 'calendar']) })
    for (const x of xs) {
      expect(texts(x)).toContain('ภาพจากแผนอบรม AI for Business ณ 14 ธ.ค. 2569 17:31 น.')
      expect(texts(x)).not.toContain(FOOT)
    }
  })
  it('every image is contain-fitted inside the content area (between the title and the footer, within the side margins)', async () => {
    for (const tc of [capture(), capture(['overview']), capture(['calendar', 'validation', 'holidays'])]) {
      for (const x of await deck({ view: sampleView(), slides: ['training-tech'], techCapture: tc })) {
        for (const img of content(x)) {
          expect(img.y).toBeGreaterThanOrEqual(1.19)
          expect(img.y + img.h).toBeLessThanOrEqual(6.96)
          expect(img.x).toBeGreaterThanOrEqual(0.58)
          expect(img.x + img.w).toBeLessThanOrEqual(12.75)
        }
      }
    }
  })
  it('without a capture the Tech coach section is skipped with a reason and counts 0', async () => {
    const { skipped } = await buildDeck(opts({ view: sampleView(), slides: ['training-tech'] }))
    expect(skipped).toEqual([{ id: 'training-tech', reason: 'ไม่มีภาพแผนอบรม Tech coach' }])
    expect(countSlides(sampleView(), ['training-tech'])).toBe(0)
    expect(countSlides(sampleView(), ['training-tech'], undefined, capture())).toBe(1)
    expect(countSlides(sampleView(), ['training-tech'], undefined, capture(['overview', 'holidays']))).toBe(2)
  })
  it('the Tech coach section is always available (the external page is the source), even without a Tech program', () => {
    const v = sampleView()
    v.training = { programs: [] }
    expect(slideAvailability(v, 'training-tech').ok).toBe(true)
  })
  it('no schedule slide built from our own data exists anywhere, for either coach', async () => {
    const view = sampleView()
    view.training.programs.push({ ...structuredClone(view.training.programs[0]), id: 't2', coach: 'tech', order: 1 })
    for (const x of await deck({ view, techCapture: capture(['overview']) })) {
      expect(texts(x).some((t) => t.startsWith('ตารางเรียน'))).toBe(false)
      expect(texts(x)).not.toContain('เดือนนี้')
    }
  })
})

describe('roadmap', () => {
  it('the image uses the full content width and runs from just under the title to the footer line', async () => {
    const view = withRoadmap(sampleView())
    view.tmoRoadmap.image.caption = ''
    const wide = 'data:image/png;base64,' + b64
    const [x] = await deck({ view, slides: ['roadmap'], images: { 'roadmap/a.png': wide } })
    const img = [...x.matchAll(/<p:pic>[\s\S]*?<\/p:pic>/g)].map((m) => ({ y: +/<a:off x="\d+" y="(\d+)"/.exec(m[0])[1] / 914400, h: +/<a:ext cx="\d+" cy="(\d+)"/.exec(m[0])[1] / 914400 })).find((p) => p.h > 3 && p.y > 0.9)
    expect(img.y).toBeLessThan(1.0)
    expect(img.y + img.h).toBeGreaterThan(6.8)
    expect(img.y + img.h).toBeLessThanOrEqual(7.0)
  })
})

describe('contribution', () => {
  it('summary panel (total, facts, stage distribution bar) and a team x stage matrix with a bold total column and a totals row; 0 shown as a light dash; heat fill by share of the max cell', async () => {
    const [x] = await deck({ view: sampleView(), slides: ['contribution'] })
    const t = texts(x)
    expect(t).toEqual(expect.arrayContaining(['Contribution', 'Contributions ทั้งหมด', 'ทีมที่ contribute', 'Stage ที่มากที่สุด', 'VA', 'OpenAPI', 'Capybara', 'Initiation', 'Deployment', 'รวม', '39', '24', '15']))
    expect(t).toContain('Development') // top stage
    expect(t.filter((s) => s === '—').length).toBeGreaterThanOrEqual(8) // Capybara's 6 zeros + VA Deployment + OpenAPI Initiation
    expect(x).toContain('val="1A4FD1"') // the max cell gets the darkest heat
    expect(overflows(x)).toEqual([])
  })
  it('is skipped with a reason when no team has a number', async () => {
    const view = sampleView()
    view.contribution.teams.forEach((tm) => { for (const k of Object.keys(tm.totals)) tm.totals[k] = null })
    expect(slideAvailability(view, 'contribution')).toEqual({ ok: false, reason: 'ไม่มีข้อมูล Contribution' })
    expect(slideAvailability({ ...sampleView(), contribution: undefined }, 'contribution').ok).toBe(false)
  })
  it('many teams continue on further slides; counts match the build', async () => {
    const view = sampleView()
    view.contribution.teams = Array.from({ length: 30 }, (_, i) => ({ id: `t${i}`, name: `Team ${i}`, order: i, totals: { Development: i + 1 } }))
    const { pptx } = await buildDeck(opts({ view, slides: ['contribution'] }))
    expect(pptx.slides.length).toBeGreaterThan(1)
    expect(countSlides(view, ['contribution'])).toBe(pptx.slides.length)
    for (const x of await xmls(pptx)) expect(overflows(x)).toEqual([])
  })
})

describe('training', () => {
  it('overview+journey slide: KPI cards with the satisfaction word, learning journey steps and chips (only when the program has a cover or a journey)', async () => {
    const xs = await deck({ view: sampleView(), slides: ['training-agile'] })
    const x = xs[1] // xs[0] is the overview grid
    const t = texts(x)
    expect(t).toEqual(expect.arrayContaining(['ผู้เข้าร่วม', 'ระยะเวลา', 'Batch', 'ความพึงพอใจ', 'Learning journey', 'AI Foundations', 'ระยะเวลา 15 สัปดาห์']))
    expect(t.join(' ')).toContain('ดีมาก')
  })
  it('a program with neither a cover nor a journey step gets no overview slide, but its KPIs still appear in the grid', async () => {
    const view = sampleView()
    view.training.programs[0].journey = []
    view.training.programs[0].cover = null
    view.training.programs[0].schedule = null // isolate: grid only
    const xs = await deck({ view, slides: ['training-agile'] })
    expect(xs.length).toBe(1) // the grid only
    expect(texts(xs[0])).toContain(view.training.programs[0].name)
    expect(texts(xs[0])).not.toContain('Learning journey')
  })
  it('overview grid: three columns per row, six per slide, with sessions, attendees and satisfaction', async () => {
    const view = sampleView()
    view.training.programs = shortProgs(7) // no cover/journey/schedule: the bundle is the grid alone
    const xs = await deck({ view, slides: ['training-agile'] })
    expect(xs.length).toBe(2)
    expect(texts(xs[0])).toEqual(expect.arrayContaining(['Sessions', 'ผู้เข้าร่วม', 'ความพึงพอใจ']))
    expect(texts(xs[0]).filter((s) => s === 'Sessions').length).toBe(7) // stat card + 6 program cells
    expect(texts(xs[1]).filter((s) => s === 'Sessions').length).toBe(2)
    // three cells share a row: their x positions repeat in groups of three
    const xsOf = [...xs[0].matchAll(/<p:sp>[\s\S]*?<\/p:sp>/g)].map((m) => m[0]).filter((sp) => sp.includes('<a:t>Sessions</a:t>')).slice(1).map((sp) => Math.round(+/<a:off x="(\d+)" y="(\d+)"/.exec(sp)[1] / 91440))
    const ys = [...xs[0].matchAll(/<p:sp>[\s\S]*?<\/p:sp>/g)].map((m) => m[0]).filter((sp) => sp.includes('<a:t>Sessions</a:t>')).slice(1).map((sp) => +/<a:off x="\d+" y="(\d+)"/.exec(sp)[1])
    expect(new Set(ys.slice(0, 3)).size).toBe(1)
    expect(ys[3]).toBeGreaterThan(ys[0])
    expect(new Set(xsOf.slice(0, 3)).size).toBe(3)
    expect(xsOf[3]).toBe(xsOf[0])
  })
  it('an empty Agile coach is skipped with a reason; the grid is available as soon as the coach has one program', () => {
    const view = sampleView()
    expect(slideAvailability(view, 'training-agile').ok).toBe(true)
    view.training.programs = []
    expect(slideAvailability(view, 'training-agile')).toEqual({ ok: false, reason: 'ไม่มี program ของ Agile coach' })
  })
})

describe('wolfy', () => {
  it('current version strip, progress bar with legend, three status columns grouped by release with quarter tags and descriptions', async () => {
    const view = sampleView()
    const [x] = await deck({ view, slides: ['wolfy'] })
    const t = texts(x)
    expect(t).toEqual(expect.arrayContaining(['Release 1.5', 'เวอร์ชันปัจจุบัน', 'ไฮไลต์รอบนี้', 'Released', 'Developing', 'Upcoming', 'เปิดใช้แล้ว', 'กำลังพัฒนา', 'แผนถัดไป', 'Release 1.0', 'Release 2.0', 'ยังไม่กำหนดเวอร์ชัน', 'Q1 2026', 'Q1 2027', 'Epic & User Story generation']))
    expect(t).not.toContain('สร้าง Epic และ User Story จากเอกสารความต้องการ') // titles only, no descriptions
    expect(t.some((s) => s.startsWith('ความคืบหน้า 4 features'))).toBe(true)
  })
  it('too many features: the columns continue on following slides instead of being cut', async () => {
    const view = stressView()
    const { pptx } = await buildDeck(opts({ view, slides: ['wolfy'] }))
    expect(pptx.slides.length).toBeGreaterThan(1)
    expect(countSlides(view, ['wolfy'])).toBe(pptx.slides.length)
    const xs = await xmls(pptx)
    expect(texts(xs[1])).toContain(`Wolfy Roadmap 2/${xs.length}`)
    expect(texts(xs[1])).not.toContain('เวอร์ชันปัจจุบัน') // the version strip is on the first slide only
  })
})

describe('certificates', () => {
  it('summary cards on top, then one column per course with the holders; no missing-proof counts', async () => {
    const view = sampleView()
    view.certificates.holders[0].proof = { storagePath: 'p.png' }
    const [x] = await deck({ view, slides: ['certificates'] })
    const t = texts(x)
    expect(t).toEqual(expect.arrayContaining(['ผู้ได้รับ Certificate', 'หลักสูตร', 'AWS', 'Google Cloud', 'AWS AI Practitioner', 'Tanyarat Ruedeesirichot', 'Pisit Piamwattanamongkol']))
    const all = t.join(' ')
    expect(all).not.toContain('หลักฐาน')
    expect(all.toLowerCase()).not.toContain('proof')
    expect(all).not.toContain('ยังไม่มี')
  })
  it('certificates carry no credential urls', async () => {
    const view = sampleView()
    view.certificates.holders[0].credentialUrl = 'https://example.com/secret-credential'
    const [x] = await deck({ view, slides: ['certificates'] })
    expect(x).not.toContain('secret-credential')
  })
  it('holder without a photo gets an initials circle; with a photo it is a picture', async () => {
    const view = sampleView()
    view.certificates.holders[0].photo = { storagePath: 'ph.png' }
    view.certificates.types[0].logo = { storagePath: 'lg.png' }
    const none = (await deck({ view, slides: ['certificates'] }))[0]
    expect(texts(none)).toContain('TR')
    expect(texts(none)).toContain('SK')
    const [withImg] = await deck({ view, slides: ['certificates'], images: { 'ph.png': PNG_1PX, 'lg.png': PNG_1PX } })
    expect(texts(withImg)).not.toContain('TR')
    expect(texts(withImg)).toContain('SK')
    expect(withImg.match(/<p:pic>/g).length).toBe(none.match(/<p:pic>/g).length + 2)
  })
  it('holders are listed by date, oldest first, undated last, stable', async () => {
    const view = sampleView()
    view.certificates.holders = [['A', '2026-10-05'], ['B', ''], ['C', '2026-09-01'], ['D', '2026-10-05'], ['E', '2026-01-02']].map(([n, date], i) => ({ id: `h${i}`, typeId: 's-c1', holder: `Person ${n}`, date, credentialUrl: '', photo: null, proof: null }))
    const [x] = await deck({ view, slides: ['certificates'] })
    const names = texts(x).filter((t) => t.startsWith('Person '))
    expect(names).toEqual(['Person E', 'Person C', 'Person A', 'Person D', 'Person B'])
  })
  it('course logo tile ~75% of before, holder avatar +12%, at most 5 taller rows per column', async () => {
    const view = sampleView()
    view.certificates.holders[0].photo = { storagePath: 'ph.png' }
    const [x] = await deck({ view, slides: ['certificates'], images: { 'ph.png': PNG_1PX } })
    const pics = [...x.matchAll(/<p:pic>[\s\S]*?<\/p:pic>/g)].map((m) => +/<a:ext cx="(\d+)"/.exec(m[0])[1] / 914400)
    expect(pics.some((w) => Math.abs(w - 0.62) < 0.01)).toBe(true) // avatar 0.55 -> 0.62
    const tiles = [...x.matchAll(/<p:sp>[\s\S]*?<\/p:sp>/g)].map((m) => m[0]).filter((sp) => sp.includes('prst="roundRect"') && !sp.includes('outerShdw') && sp.includes('val="FFFFFF"')).map((sp) => +/<a:ext cx="(\d+)"/.exec(sp)[1] / 914400)
    expect(tiles.some((w) => Math.abs(w - 13.33 * 0.0446) < 0.02)).toBe(true) // logo tile 0.59in (was 0.79in)
    const v2 = sampleView()
    v2.certificates.holders = Array.from({ length: 7 }, (_, i) => ({ id: `h${i}`, typeId: 's-c1', holder: `Person ${i}`, date: '2026-10-15', credentialUrl: '', photo: null, proof: null }))
    const [y] = await deck({ view: v2, slides: ['certificates'] })
    expect(texts(y).some((s) => s === ' (ต่อ)')).toBe(true) // 7 holders: 5 in the first column, 2 continue
  })
  it('long courses continue in the next column and then the next slide', async () => {
    const view = sampleView()
    view.certificates.holders = Array.from({ length: 40 }, (_, i) => ({ id: `h${i}`, typeId: 's-c1', holder: `Person ${i}`, date: '2026-10-15', credentialUrl: '', photo: null, proof: null }))
    const { pptx } = await buildDeck(opts({ view, slides: ['certificates'] }))
    expect(pptx.slides.length).toBeGreaterThan(1)
    expect(countSlides(view, ['certificates'])).toBe(pptx.slides.length)
    expect(texts((await xmls(pptx))[0]).some((s) => s === ' (ต่อ)')).toBe(true)
  })
})

describe('shapes stay inside the slide', () => {
  it('every shape and picture is within 13.33 x 7.5in', async () => {
    const xs = await deck({ view: sampleView(), prev: samplePrev() })
    for (const x of xs) {
      for (const m of x.matchAll(/<a:off x="(-?\d+)" y="(-?\d+)"\/>\s*<a:ext cx="(\d+)" cy="(\d+)"\/>/g)) {
        const [ox, oy, cx, cy] = m.slice(1).map(Number)
        expect(ox).toBeGreaterThanOrEqual(0)
        expect(oy).toBeGreaterThanOrEqual(0)
        expect(ox + cx).toBeLessThanOrEqual(12192000 + 2000)
        expect(oy + cy).toBeLessThanOrEqual(6858000 + 2000)
      }
    }
  })
  it('no content shape reaches into the footer band (y 7.0 to 7.5) except the footer itself', async () => {
    const xs = await deck({ view: sampleView(), prev: samplePrev() })
    for (const [i, x] of xs.entries()) {
      if (i === 0) continue
      for (const m of x.matchAll(/<p:(?:sp|pic)>[\s\S]*?<\/p:(?:sp|pic)>/g)) {
        const g = /<a:off x="-?\d+" y="(-?\d+)"\/>\s*<a:ext cx="\d+" cy="(\d+)"\/>/.exec(m[0])
        if (!g) continue
        const y = +g[1] / 914400, h = +g[2] / 914400
        const footer = y >= 7.08 || /descr=""/.test(m[0]) // footer text, accent line, glow
        if (!footer) expect(y + h).toBeLessThanOrEqual(7.0)
      }
    }
  })
})

describe('collectImagePaths', () => {
  const view = () => {
    const v = sampleView()
    v.tmoRoadmap = { image: { storagePath: 'rm.png' } }
    v.training.programs[0].cover = { storagePath: 'cover.png' }
    v.training.programs[0].journey[0].image = { storagePath: 'step.png' }
    v.certificates.types[0].logo = { storagePath: 'logo.png' }
    v.certificates.holders[0].photo = { storagePath: 'photo.png' }
    v.certificates.holders[0].proof = { storagePath: 'proof.png' }
    return v
  }
  it('returns only paths of selected slides, never proofs or journey pictures that are not drawn', () => {
    expect(collectImagePaths(view(), ['pilot'])).toEqual([])
    expect(collectImagePaths(view(), ['cover', 'contents'])).toEqual([])
    expect(collectImagePaths(view(), ['roadmap'])).toEqual(['rm.png'])
    expect(collectImagePaths(view(), ['training-agile']).sort()).toEqual(['cover.png'])
    expect(collectImagePaths(view(), ['certificates']).sort()).toEqual(['logo.png', 'photo.png'])
    expect(collectImagePaths(view(), undefined)).not.toContain('proof.png')
  })
  it('only Agile coach programs contribute covers; the Tech coach section has no stored images', () => {
    const v = view()
    v.training.programs.push({ ...structuredClone(v.training.programs[0]), id: 'p2', coach: 'tech', order: 1, cover: { storagePath: 'other.png' } })
    expect(collectImagePaths(v, ['training-tech'])).toEqual([])
    expect(collectImagePaths(v, ['training-agile'])).toEqual(['cover.png'])
  })
  it('a cover image is placed on the program overview slide', async () => {
    const v = view()
    const withImg = await deck({ view: v, slides: ['training-agile'], images: { 'cover.png': PNG_1PX } })
    const plain = await deck({ view: v, slides: ['training-agile'] })
    expect(withImg[1].match(/<p:pic>/g).length).toBe(plain[1].match(/<p:pic>/g).length + 1)
  })
})

describe('loadImages', () => {
  const resp = { ok: true, blob: async () => new Blob([Uint8Array.from([1, 2, 3])], { type: 'image/png' }) }
  it('loads, de-dups and tolerates a failing getUrl', async () => {
    const calls = []
    const getUrl = async (p) => { calls.push(p); if (p === 'bad') throw new Error('nope'); return `u:${p}` }
    const { images, failed } = await loadImages(['a', 'bad', 'a', 'b'], { getUrl, fetchFn: async () => resp })
    expect(Object.keys(images).sort()).toEqual(['a', 'b'])
    expect(images.a).toMatch(/^data:image\/png;base64,/)
    expect(failed).toEqual([{ path: 'bad', error: 'nope' }])
    expect(calls.filter((c) => c === 'a').length).toBe(1)
  })
  it('records HTTP failures and limits concurrency to 4', async () => {
    let live = 0, peak = 0
    const getUrl = async (p) => p
    const fetchFn = async (u) => {
      live++; peak = Math.max(peak, live)
      await new Promise((r) => setTimeout(r, 5))
      live--
      return u === 'x1' ? { ok: false, status: 404 } : resp
    }
    const { images, failed } = await loadImages(Array.from({ length: 10 }, (_, i) => `x${i}`), { getUrl, fetchFn })
    expect(peak).toBeLessThanOrEqual(4)
    expect(Object.keys(images).length).toBe(9)
    expect(failed[0].path).toBe('x1')
  })
})

describe('file names and image size', () => {
  it('strips illegal characters, keeps Thai', () => {
    expect(slugLabel('ล่าสุด')).toBe('ล่าสุด')
    expect(slugLabel('Q4/2026: "final" <v2>?')).toBe('Q42026-final-v2')
    expect(exportFileName('พ.ย. 2026 · Manual', new Date('2026-12-03T05:00:00Z'))).toBe('TMO-Dashboard-พ.ย.-2026-·-Manual-2026-12-03.pptx')
    expect(exportFileName('', new Date('2026-12-03T05:00:00Z'))).toBe('TMO-Dashboard-2026-12-03.pptx')
    expect(exportFileName('a|b*c', new Date('2026-12-03T05:00:00Z'))).not.toMatch(/[|*]/)
  })
  it('reads PNG dimensions from a data url', () => {
    expect(imageSize(PNG_1PX)).toEqual({ w: 1, h: 1 })
    expect(imageSize('data:image/png;base64,AAAA')).toBeNull()
    expect(imageSize('nope')).toBeNull()
  })
  it('uses the Asia/Bangkok calendar date', () => {
    expect(exportFileName('x', new Date('2026-12-02T20:00:00Z'))).toBe('TMO-Dashboard-x-2026-12-03.pptx')
    expect(exportFileName('x', new Date('2026-12-02T16:59:00Z'))).toBe('TMO-Dashboard-x-2026-12-02.pptx')
  })
})

// ---- fitting: no text may overflow its box; nothing below 7pt ----
const EMU = 914400
const THAI_LONG = 'ระบบผู้ช่วยอัจฉริยะสำหรับการพัฒนาซอฟต์แวร์ที่ช่วยวิเคราะห์ความต้องการและสร้างเอกสารอัตโนมัติสำหรับทีมงานทั้งองค์กร '.repeat(6)
const cwOf = (sz) => (0.55 * sz) / 72
function paraHeights(body, widthIn) {
  let h = 0
  for (const p of body.matchAll(/<a:p>([\s\S]*?)<\/a:p>/g)) {
    let w = 0, maxSz = 0
    for (const r of p[1].matchAll(/<a:r>([\s\S]*?)<\/a:r>/g)) {
      const sz = +(/sz="(\d+)"/.exec(r[1])?.[1] || 1800) / 100
      const t = (/<a:t>([\s\S]*?)<\/a:t>/.exec(r[1])?.[1] || '').replace(/&[a-z]+;/g, 'x')
      w += t.length * cwOf(sz); maxSz = Math.max(maxSz, sz)
    }
    if (!maxSz) continue
    h += (Math.max(1, Math.ceil(w / widthIn - 1e-9)) * maxSz * 1.6) / 72
  }
  return h
}
// every text box must hold its text by the estimator
function overflows(xml) {
  const bad = []
  for (const m of xml.matchAll(/<p:sp>[\s\S]*?<\/p:sp>/g)) {
    const sp = m[0]
    const ext = /<a:ext cx="(\d+)" cy="(\d+)"/.exec(sp)
    const body = /<p:txBody>([\s\S]*?)<\/p:txBody>/.exec(sp)
    if (!ext || !body || !/<a:t>/.test(body[1])) continue
    const ins = (k) => +(new RegExp(`${k}="(\\d+)"`).exec(body[1])?.[1] ?? 0) / EMU
    const w = +ext[1] / EMU - ins('lIns') - ins('rIns'), h = +ext[2] / EMU - ins('tIns') - ins('bIns')
    const nowrap = /wrap="none"/.test(body[1])
    const label = (/<a:t>([^<]*)/.exec(body[1])?.[1] || '').slice(0, 30)
    if (nowrap) {
      // a one-line label never wraps: its conservative width (Thai .55em, Latin .58em, bold .62em) must fit the box, and one line (1.4 x size) its height
      for (const p of body[1].matchAll(/<a:p>([\s\S]*?)<\/a:p>/g)) {
        let wd = 0, mx = 0
        for (const r of p[1].matchAll(/<a:r>([\s\S]*?)<\/a:r>/g)) {
          const sz = +(/sz="(\d+)"/.exec(r[1])?.[1] || 1800) / 100
          const bold = /\sb="1"/.test(r[1])
          const t = (/<a:t>([\s\S]*?)<\/a:t>/.exec(r[1])?.[1] || '').replace(/&[a-z]+;/g, 'x')
          for (const ch of t) wd += ((/[\u0E00-\u0E7F]/.test(ch) ? 0.55 : bold ? 0.62 : 0.58) * sz) / 72
          mx = Math.max(mx, sz)
        }
        if (wd > w + 0.02) bad.push(`label width ${wd.toFixed(2)} > ${w.toFixed(2)}: ${label}`)
        if ((mx * 1.4) / 72 > h + 0.02) bad.push(`label height ${((mx * 1.4) / 72).toFixed(2)} > ${h.toFixed(2)}: ${label}`)
      }
      continue
    }
    const need = paraHeights(body[1], w)
    if (need > h + 0.02) bad.push(`box need ${need.toFixed(2)} > ${h.toFixed(2)}: ${label}`)
  }
  return bad
}
const notesOf = async (pptx) => {
  const zip = await JSZip.loadAsync(await pptx.write({ outputType: 'nodebuffer' }))
  return Promise.all(Object.keys(zip.files).filter((n) => /^ppt\/notesSlides\/notesSlide\d+\.xml$/.test(n)).map((n) => zip.file(n).async('string')))
}
const shortProgs = (n) => progs(n).map((p, i) => ({ ...p, name: `Program ${i + 1}`, subtitle: 'sub' }))
const progs = (n) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `Program ${i + 1} ${'ชื่อยาวมาก'.repeat(8)}`, subtitle: THAI_LONG.slice(0, 150), dateText: 'Nov 2026 - Mar 2027', order: i, scoreMax: 4, sessions: [{ id: 's', date: '2026-11-12', attendees: 20, respondents: 10, score: 3.5 }], journey: [], schedule: null }))
const sizesOf = (x) => [...x.matchAll(/ sz="(\d+)"/g)].map((m) => +m[1])

describe('normal fixture does not overflow', () => {
  it('no text box is too small for its text on any slide (also in compare mode)', async () => {
    for (const prev of [null, samplePrev()]) {
      for (const [i, x] of (await deck({ view: sampleView(), prev })).entries()) expect({ slide: i + 1, bad: overflows(x) }).toEqual({ slide: i + 1, bad: [] })
    }
  })
})

describe('journey truncation', () => {
  it('shows a visible note and keeps the rest in the notes when steps are dropped', async () => {
    const view = sampleView()
    const j = (n) => ({ id: `j${n}`, stepNo: n, phase: 'Learn', title: `ขั้นตอน ${n}`, description: 'รายละเอียด', duration: '1 วัน', format: 'Workshop', image: null })
    view.training.programs[0].journey = Array.from({ length: 10 }, (_, i) => j(i + 1))
    const { pptx } = await buildDeck(opts({ view, slides: ['training-agile'] }))
    const [, x] = await xmls(pptx) // [0] is the overview grid
    expect(texts(x)).toContain('และอีก 2 ขั้นตอน')
    expect((await notesOf(pptx)).join('')).toContain('ขั้นตอน 10')
  })
  it('no note when everything fits', async () => {
    const xs = await deck({ view: sampleView(), slides: ['training-agile'] })
    expect(texts(xs[1]).some((s) => s.startsWith('และอีก'))).toBe(false)
  })
})

describe('stress fixture does not overflow', () => {
  const stress = () => stressView()
  it('has no text box smaller than its text on any slide', async () => {
    const { pptx } = await buildDeck(opts({ view: stress(), prev: samplePrev(), title: THAI_LONG.slice(0, 40) }))
    for (const [i, x] of (await xmls(pptx)).entries()) expect({ slide: i + 1, bad: overflows(x) }).toEqual({ slide: i + 1, bad: [] })
  })
  it('keeps the full text in the notes when it had to be truncated', async () => {
    const { pptx } = await buildDeck(opts({ view: stress(), slides: ['training-agile'] }))
    expect((await notesOf(pptx)).join('').length).toBeGreaterThan(100)
  })
  it('pilot with 9 teams is still one slide and records cut team names in the notes', async () => {
    const view = stress()
    const { pptx } = await buildDeck(opts({ view, slides: ['pilot'] }))
    expect(pptx.slides.length).toBe(1)
    expect((await notesOf(pptx)).join('')).toContain(view.pilot.teams[0].name)
  })
})

describe('no eyebrows', () => {
  it('no slide has the small eyebrow line any more; the program name moves into the subtitle line; nothing is letter-spaced', async () => {
    const view = sampleView()
    view.training.programs[0].name = 'โปรแกรมทดสอบ'
    view.training.programs[0].subtitle = 'Hands-on'
    const xs = await deck({ view, slides: ['training-agile'] })
    expect(texts(xs[1]).some((t) => t.includes('โปรแกรมทดสอบ · Hands-on'))).toBe(true)
    const all = (await deck({ view: sampleView(), techCapture: capture() })).join('')
    for (const old of ['PILOT TEAMS', 'AI AGENT LIBRARY', 'WOLFY · AI SMARTFLOW', 'TRAINING &amp; COMMUNITY', 'AI CERTIFICATE']) expect(all).not.toContain(old)
    expect(all).not.toContain('spc=')
  })
})

describe('legibility floor', () => {
  it('slides without a segment bar have no text under 9pt except the 7pt footer', async () => {
    const view = sampleView()
    view.training.programs = progs(3) // these have no coach set, so they are Agile coach programs
    for (const id of ['pilot', 'training-agile', 'certificates']) {
      for (const x of await deck({ view, slides: [id] })) expect(Math.min(...sizesOf(x).filter((v) => v !== 700))).toBeGreaterThanOrEqual(900)
    }
  })
  const narrow = () => {
    const v = stressView()
    for (const t of v.pilot.teams) for (const st of t.stages) { st.totalSkills = 12345; st.committed = 12345; st.using = 12345 }
    const prev = structuredClone(v)
    for (const t of prev.pilot.teams) for (const st of t.stages) st.using = 100
    return { v, prev }
  }
  it('every run is at least 8pt (legends) except the 7pt footer and page number; slides without a legend have nothing under 9pt', async () => {
    const { v, prev } = narrow()
    const xs = await deck({ view: v, prev })
    const all = xs.flatMap(sizesOf)
    expect(all.length).toBeGreaterThan(100)
    expect(Math.min(...all.filter((v) => v !== 700))).toBeGreaterThanOrEqual(800) // 7pt is only the footer and page number; 8pt only the segment-bar legends; descriptions floor at 9pt
    expect(all.filter((v) => v === 700).length).toBeLessThanOrEqual(4 * xs.length)
  })
  it('addText never scales any run below the 10.5pt floor, truncating instead', () => {
    const calls = []
    const slide = { addText: (runs, o) => calls.push({ runs, o }), addNotes: () => {} }
    const mk = (t, fontSize) => ({ text: t, options: { fontFace: 'F', fontSize } })
    addText(slide, [mk('ก'.repeat(16), 14), mk(' ใหม่', 11)], { w: 1.6, h: 0.3, fontSize: 14, minPt: 10.5 })
    for (const r of calls[0].runs) expect(r.options.fontSize).toBeGreaterThanOrEqual(10.5)
    addText(slide, [mk('ก'.repeat(300), 12), mk(' x', 10.5)], { w: 1.2, h: 0.3, fontSize: 14, minPt: 10.5 })
    for (const r of calls[1].runs) expect(r.options.fontSize).toBeGreaterThanOrEqual(10.5)
    expect(calls[1].runs.map((r) => r.text).join('').endsWith('…')).toBe(true)
  })
  it('records the full text in notes when truncating at the floor', () => {
    const notes = []
    const slide = { addText: () => {}, addNotes: (t) => notes.push(t) }
    addText(slide, [{ text: 'ก'.repeat(300), options: { fontSize: 12 } }], { w: 1.2, h: 0.3, fontSize: 12, minPt: 10.5 })
    expect(notes.join('')).toContain('ก'.repeat(300))
  })
  it('every run of every slide is >= 8pt (legends 8pt, footer 7pt) in the stress deck, compare mode, long names + new tags', async () => {
    const view = stressView({ steps: 10, programs: 12 })
    view.certificates.holders.forEach((h, i) => { h.holder = 'ชื่อพนักงานที่ยาวมากเป็นพิเศษ'.repeat(4) + i })
    const xs = await deck({ view, prev: samplePrev(), title: THAI_LONG.slice(0, 40), cmpLabel: 'x' })
    const all = xs.flatMap(sizesOf)
    expect(xs.length).toBeGreaterThan(8)
    expect(Math.min(...all.filter((v) => v !== 700))).toBeGreaterThanOrEqual(800) // 7pt is only the footer and page number; 8pt only the segment-bar legends; descriptions floor at 9pt
    expect(all.filter((v) => v === 700).length).toBeLessThanOrEqual(4 * xs.length)
  })
})

describe('exportDeck with the embedded font', () => {
  const run = (o = {}) => exportDeck({ view: sampleView(), title: 'ล่าสุด', slides: ['overview'], now: NOW, loader: async () => ({ images: {}, failed: [] }), ...o })
  it('the deck font is exactly the embedded font name', () => { expect(DECK_FONT).toBe(EMBEDDED_FONT) })
  it('embeds Google Sans Regular and Bold (ppt/fonts/font1.fntdata, font2.fntdata) in the file that is written', async () => {
    let written = null
    const r = await run({ embed: embedFonts, writer: async (bytes, name) => { written = { bytes, name } } })
    expect(r.fontEmbedded).toBe(true)
    expect(written.name).toMatch(/\.pptx$/)
    const zip = await JSZip.loadAsync(written.bytes)
    expect(zip.file('ppt/fonts/font1.fntdata')).toBeTruthy()
    expect(zip.file('ppt/fonts/font2.fntdata')).toBeTruthy()
    expect(await zip.file('ppt/presentation.xml').async('string')).toContain('typeface="Google Sans"')
  })
  it('falls back to the plain deck when embedding fails', async () => {
    let written = null
    const r = await run({ embed: async () => { throw new Error('boom') }, writer: async (bytes) => { written = bytes } })
    expect(r.fontEmbedded).toBe(false)
    const zip = await JSZip.loadAsync(written)
    expect(zip.file('ppt/fonts/font1.fntdata')).toBeNull()
    expect(zip.file('ppt/slides/slide1.xml')).toBeTruthy()
  })
})

describe('live AI-SDLC numbers and the AI Library stamp', () => {
  const base = (o = {}) => exportDeck({ view: sampleView(), title: 'ล่าสุด', slides: ['overview', 'pilot'], now: NOW, loader: async () => ({ images: {}, failed: [] }), embed: async (d) => d, ...o })
  const fresh = () => ({ ...structuredClone(sampleView().aiSdlc), agents: 999, asOf: '2026-12-14T10:31:00.000Z' })
  const capture = async (o) => { let bytes; const r = await base({ writer: async (b) => { bytes = b }, ...o }); const zip = await JSZip.loadAsync(bytes); const xs = await Promise.all(Object.keys(zip.files).filter((n) => /^ppt\/slides\/slide\d+\.xml$/.test(n)).sort().map((n) => zip.file(n).async('string'))); return { r, xs } }

  it('a live report fetches fresh numbers right before building and replaces aiSdlc; the input view is not mutated', async () => {
    const view = sampleView()
    const before = JSON.stringify(view)
    const statuses = []
    let calls = 0
    const { r, xs } = await capture({ view, live: true, fetchAiSdlc: async () => { calls++; return fresh() }, onStatus: (s) => statuses.push(s) })
    expect(calls).toBe(1)
    expect(statuses.slice(0, 2)).toEqual(['aiSdlc', 'images'])
    expect(r.aiSdlcStale).toBe(false)
    expect(texts(xs[0])).toContain('999')
    expect(JSON.stringify(view)).toBe(before)
  })
  it('a saved snapshot is not refetched', async () => {
    let calls = 0
    const { r, xs } = await capture({ live: false, fetchAiSdlc: async () => { calls++; return fresh() } })
    expect(calls).toBe(0)
    expect(r.aiSdlcStale).toBe(false)
    expect(texts(xs[0])).not.toContain('999')
  })
  it('a failed fetch falls back to the loaded numbers and flags aiSdlcStale', async () => {
    const { r, xs } = await capture({ live: true, fetchAiSdlc: async () => { throw new Error('offline') } })
    expect(r.aiSdlcStale).toBe(true)
    expect(texts(xs[0])).toContain('120')
  })
  it('no fetch when the overview slide is not selected', async () => {
    let calls = 0
    await capture({ live: true, slides: ['pilot'], fetchAiSdlc: async () => { calls++; return fresh() } })
    expect(calls).toBe(0)
  })
  it('the overview footer carries the AI Library time in Bangkok time; other slides keep the report date', async () => {
    const view = sampleView()
    view.aiSdlc.asOf = '2026-12-14T10:31:00.000Z'
    const xs = await deck({ view, slides: ['overview', 'pilot'], asOf: '2026-12-14' })
    expect(texts(xs[0])).toContain('TMO Performance Report · ข้อมูล AI Library ณ 14 ธ.ค. 2569 17:31 น.')
    expect(texts(xs[1])).toContain(FOOT)
    // crossing midnight in Bangkok
    view.aiSdlc.asOf = '2026-12-14T17:05:00.000Z'
    expect(texts((await deck({ view, slides: ['overview'] }))[0])).toContain('TMO Performance Report · ข้อมูล AI Library ณ 15 ธ.ค. 2569 00:05 น.')
  })
  it('the footer is one line: the longest footer fits its box at 7pt', async () => {
    const view = sampleView()
    view.aiSdlc.asOf = '2026-12-14T10:31:00.000Z'
    const [x] = await deck({ view, slides: ['overview'] })
    const foot = [...x.matchAll(/<p:sp>[\s\S]*?<\/p:sp>/g)].map((m) => m[0]).find((s) => s.includes('ข้อมูล AI Library'))
    expect(foot).toContain('wrap="none"')
    const w = +/<a:ext cx="(\d+)"/.exec(foot)[1] / 914400
    const text = texts(foot)[0]
    let em = 0
    for (const ch of text) em += /[฀-๿]/.test(ch) ? 0.55 : 0.58
    expect((em * 7) / 72).toBeLessThan(w)
  })
  it('without asOf (old snapshot) the footer falls back to the report date', async () => {
    const view = sampleView()
    delete view.aiSdlc.asOf
    expect(texts((await deck({ view, slides: ['overview'], asOf: '2026-12-14' }))[0])).toContain(FOOT)
  })
})

describe('Agile coach flow: overview grid, then per-program overview+journey slides (only if cover or journey)', () => {
  const mixed = (nAgile = 3) => {
    const v = sampleView() // programs[0] has a journey, so it gets an overview slide
    v.training.programs = [v.training.programs[0], ...shortProgs(nAgile).map((p, i) => ({ ...p, coach: 'agile', order: i + 1 }))]
    return v
  }
  it('labels', async () => {
    const { SLIDE_LABEL } = await import('./pptx.js')
    expect(SLIDE_LABEL['training-agile']).toBe('Training · Agile coach')
    expect(SLIDE_LABEL['training-tech']).toBe('Training · Tech coach')
  })
  it('order: the grid first, then each qualifying program in its existing order; programs without cover/journey add no slide but stay in the grid', async () => {
    const view = mixed(2)
    const xs = await deck({ view, slides: ['training-agile'] })
    expect(xs.length).toBe(2) // grid + AI for Business overview; the two short programs have nothing to show
    expect(texts(xs[0])).toEqual(expect.arrayContaining(['AI for Business', 'Program 1', 'Program 2']))
    expect(texts(xs[1])).toContain('Learning journey')
  })
  it('a program with neither cover nor journey gets no overview slide but its KPIs still appear in the grid', async () => {
    const view = mixed(1)
    view.training.programs[1].name = 'No Overview Program'
    const xs = await deck({ view, slides: ['training-agile'] })
    expect(texts(xs[0])).toContain('No Overview Program')
    expect(xs.some((x) => texts(x).includes('No Overview Program') && texts(x).includes('Learning journey'))).toBe(false)
  })
  it('the grid shows only Agile coach programs with their own KPIs', async () => {
    const view = mixed(3)
    view.training.programs.push({ ...structuredClone(view.training.programs[0]), id: 't2', name: 'Tech Only', coach: 'tech', order: 9 })
    const [grid] = await deck({ view, slides: ['training-agile'] })
    expect(texts(grid)).not.toContain('Tech Only')
    expect(texts(grid)).toContain('4') // Programs KPI: 4 Agile coach programs
  })
  it('pagination keeps 6 programs per slide and counts match the build', async () => {
    const v = mixed(9)
    v.training.programs[0].journey = []
    v.training.programs[0].cover = null
    expect(await count({ view: v, slides: ['training-agile'] })).toBe(2)
    expect(countSlides(v, ['training-agile'])).toBe(2)
    for (const x of await deck({ view: v, slides: ['training-agile'] })) expect(overflows(x)).toEqual([])
  })
  it('collectImagePaths still lists covers of qualifying Agile coach programs', () => {
    const v = mixed(1)
    v.training.programs[1].cover = { storagePath: 'c.png' }
    expect(collectImagePaths(v, ['training-agile'])).toContain('c.png')
  })
})

describe('exportDeck with the Tech coach capture', () => {
  const run = (o = {}) => exportDeck({ view: sampleView(), title: 'ล่าสุด', slides: ['training-tech'], now: NOW, loader: async () => ({ images: {}, failed: [] }), embed: async (d) => d, ...o })
  const slidesOf = async (bytes) => { const zip = await JSZip.loadAsync(bytes); return Object.keys(zip.files).filter((n) => /^ppt\/slides\/slide\d+\.xml$/.test(n)).length }
  it('fetches the capture after the AI-SDLC step with status techCapture, and builds its slides', async () => {
    const statuses = []
    let calls = 0, bytes
    const r = await run({ live: true, slides: ['overview', 'training-tech'], fetchAiSdlc: async () => structuredClone(sampleView().aiSdlc), fetchTechCapture: async () => { calls++; return capture() }, onStatus: (s) => statuses.push(s), writer: async (b) => { bytes = b } })
    expect(calls).toBe(1)
    expect(statuses.slice(0, 3)).toEqual(['aiSdlc', 'techCapture', 'images'])
    expect(r.techCaptureFailed).toBe(false)
    expect(await slidesOf(bytes)).toBe(1 + 1)
  })
  it('does not fetch when training-tech is not selected', async () => {
    let calls = 0
    await run({ slides: ['pilot'], fetchTechCapture: async () => { calls++; return capture() }, writer: async () => {} })
    expect(calls).toBe(0)
  })
  it('on failure the deck is built without the Tech slides and techCaptureFailed is true', async () => {
    let bytes
    const r = await run({ slides: ['pilot', 'training-tech'], fetchTechCapture: async () => { throw new Error('boom') }, writer: async (b) => { bytes = b } })
    expect(r.techCaptureFailed).toBe(true)
    expect(r.skipped.map((s) => s.id)).toEqual(['training-tech'])
    expect(await slidesOf(bytes)).toBe(1)
  })
  it('an empty capture counts as a failure', async () => {
    const r = await run({ slides: ['pilot', 'training-tech'], fetchTechCapture: async () => ({ capturedAt: 'x', sections: { overview: [], schedule: [] } }), writer: async () => {} })
    expect(r.techCaptureFailed).toBe(true)
  })
  it('does not mutate the input view', async () => {
    const view = sampleView(); const before = JSON.stringify(view)
    await run({ view, fetchTechCapture: async () => capture(), writer: async () => {} })
    expect(JSON.stringify(view)).toBe(before)
  })
})

describe('portal downloads Talent split', () => {
  it('ranks by work area and adds the Talent line', async () => {
    const view = sampleView()
    view.aiSdlc.downloads = { source: 'ai-library', items: [{ name: 'a', count: 30, area: 'Talent', talent: true, workArea: 'QA' }, { name: 'b', count: 70, area: 'Dev' }] }
    const [x] = await deck({ view, slides: ['overview'] })
    expect(texts(x)).toContain('QA')
    expect(texts(x).some((t) => t.startsWith('ผลงานจากทีม Talent 30 ครั้ง (30%)'))).toBe(true)
  })
})
