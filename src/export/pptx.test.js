import { describe, expect, it } from 'vitest'
import JSZip from 'jszip'
import { buildDeck, collectImagePaths, countSlides, exportFileName, loadImages, slugLabel } from './pptx.js'
import { imageSize } from './imageSize.js'
import { PNG_1PX, sampleView, samplePrev, stressView } from './fixture.js'
import { addText } from './theme.js'

const FONT = 'IBM Plex Sans Thai'
async function xmls(pptx) {
  const buf = await pptx.write({ outputType: 'nodebuffer' })
  const zip = await JSZip.loadAsync(buf)
  const names = Object.keys(zip.files).filter((n) => /^ppt\/slides\/slide\d+\.xml$/.test(n)).sort((a, b) => parseInt(a.match(/(\d+)\.xml/)[1]) - parseInt(b.match(/(\d+)\.xml/)[1]))
  return Promise.all(names.map((n) => zip.file(n).async('string')))
}
const count = async (opts) => (await buildDeck(opts)).pptx.slides.length

const widen = (view, endDate, total) => {
  const rule = view.training.programs[0].schedule.rule
  rule.endDate = endDate
  rule.totalBatches = total
  return view
}

describe('buildDeck slide counts', () => {
  it('full fixture: 7 slides, roadmap skipped without image', async () => {
    const { pptx, skipped } = await buildDeck({ view: sampleView(), title: 'ล่าสุด' })
    expect(pptx.slides.length).toBe(7)
    expect(skipped.map((s) => s.id)).toEqual(['roadmap'])
  })
  it('adds the roadmap slide when the image is loaded', async () => {
    const view = sampleView()
    view.tmoRoadmap = { image: { storagePath: 'roadmap/a.png', caption: 'แผนงาน' } }
    expect(await count({ view, images: { 'roadmap/a.png': PNG_1PX } })).toBe(8)
  })
  it('a roadmap image path with failed download is skipped with a reason', async () => {
    const view = sampleView()
    view.tmoRoadmap = { image: { storagePath: 'roadmap/a.png' } }
    const { skipped } = await buildDeck({ view, slides: ['roadmap'], images: {} })
    expect(skipped[0].id).toBe('roadmap')
  })
  it('slides:[pilot] gives exactly one slide', async () => {
    expect(await count({ view: sampleView(), slides: ['pilot'] })).toBe(1)
  })
  it('follows the slide order given', async () => {
    const x = await xmls((await buildDeck({ view: sampleView(), slides: ['wolfy', 'overview'] })).pptx)
    expect(x[0]).toContain('Wolfy Roadmap')
    expect(x[1]).toContain('AI - SDLC')
  })
  it('prev null does not throw', async () => {
    await expect(buildDeck({ view: sampleView(), prev: null })).resolves.toBeTruthy()
  })
  it('a 7-month program yields two schedule slides', async () => {
    const view = widen(sampleView(), '2027-05-31', 60)
    expect(await count({ view, slides: ['training-schedule'] })).toBe(2)
  })
  it('a 5-month program yields one schedule slide', async () => {
    expect(await count({ view: sampleView(), slides: ['training-schedule'] })).toBe(1)
  })
  it('null sections are skipped with reasons', async () => {
    const view = sampleView()
    view.pilot = null; view.wolfy = null; view.certificates = null; view.training = null; view.aiSdlc = null
    const { pptx, skipped } = await buildDeck({ view })
    expect(pptx.slides.length).toBe(0)
    expect(skipped.length).toBe(8)
    expect(skipped.every((s) => s.reason)).toBe(true)
  })
  it('null view does not throw and skips everything', async () => {
    const { pptx, skipped } = await buildDeck({ view: null })
    expect(pptx.slides.length).toBe(0)
    expect(skipped.length).toBeGreaterThan(0)
  })
  it('two selected programs give two overview slides', async () => {
    const view = sampleView()
    view.training.programs.push({ ...structuredClone(view.training.programs[0]), id: 'p2', name: 'Second', order: 1 })
    expect(await count({ view, slides: ['training-overview'], programIds: ['s-ai4b', 'p2'] })).toBe(2)
    expect(await count({ view, slides: ['training-overview'] })).toBe(1)
  })
})

describe('countSlides', () => {
  it('matches what buildDeck produces', async () => {
    const view = widen(sampleView(), '2027-05-31', 60)
    view.tmoRoadmap = { image: { storagePath: 'r.png' } }
    for (const slides of [undefined, ['pilot'], ['training-schedule', 'certificates']]) {
      const { pptx } = await buildDeck({ view, slides, images: { 'r.png': PNG_1PX } })
      expect(countSlides(view, slides)).toBe(pptx.slides.length)
    }
  })
})

describe('slide content', () => {
  it('uses the deck font everywhere and keeps text as native text', async () => {
    const all = (await xmls((await buildDeck({ view: sampleView(), prev: samplePrev() })).pptx)).join('')
    expect(all).toContain(`typeface="${FONT}"`)
    expect(all).not.toMatch(/typeface="Arial"/)
    expect(all).not.toContain('<p:pic>') // no pictures in a deck without images
  })
  it('pilot slide has a team name and a percentage', async () => {
    const [x] = await xmls((await buildDeck({ view: sampleView(), slides: ['pilot'] })).pptx)
    expect(x).toContain('OpenAPI')
    expect(x).toMatch(/\d+%/)
  })
  it('shows deltas only in compare mode', async () => {
    const view = sampleView()
    const prev = samplePrev()
    const withPrev = (await xmls((await buildDeck({ view, prev, slides: ['overview'] })).pptx)).join('')
    const without = (await xmls((await buildDeck({ view, prev: null, slides: ['overview'] })).pptx)).join('')
    expect(withPrev).toContain('+15')
    expect(without).not.toContain('+15')
    expect(withPrev).toContain('1F8A5B')
  })
  it('uses the real minus sign for negative deltas', async () => {
    const view = sampleView()
    const prev = samplePrev()
    prev.aiSdlc.agents += 18 // current is now lower than the compared report
    const x = (await xmls((await buildDeck({ view, prev, slides: ['overview'] })).pptx)).join('')
    expect(x).toContain('−3')
    expect(x).toContain('C2413A')
  })
  it('heatmap is a native table with filled cells', async () => {
    const [x] = await xmls((await buildDeck({ view: sampleView(), slides: ['pilot'] })).pptx)
    expect(x).toContain('<a:tbl>')
    expect(x).toContain('2550B8') // darkest heat fill used for a 100% cell
  })
  it('schedule uses batch fill, holiday and no-class colours', async () => {
    const [x] = await xmls((await buildDeck({ view: sampleView(), slides: ['training-schedule'] })).pptx)
    expect(x).toContain('9DB9F2')
    expect(x).toContain('FBE9E7')
    expect(x).toContain('B1')
  })
  it('certificates carry no credential urls', async () => {
    const view = sampleView()
    view.certificates.holders[0].credentialUrl = 'https://example.com/secret-credential'
    const [x] = await xmls((await buildDeck({ view, slides: ['certificates'] })).pptx)
    expect(x).not.toContain('secret-credential')
    expect(x).toContain('Tanyarat')
  })
  it('no image covers 90% of a slide (roadmap image excepted)', async () => {
    const view = sampleView()
    view.training.programs[0].cover = { storagePath: 'c.png' }
    view.certificates.holders[0].photo = { storagePath: 'p.png' }
    const images = { 'c.png': PNG_1PX, 'p.png': PNG_1PX }
    const xs = await xmls((await buildDeck({ view, images })).pptx)
    for (const x of xs) {
      for (const m of x.matchAll(/<p:pic>[\s\S]*?<a:ext cx="(\d+)" cy="(\d+)"/g)) {
        expect((+m[1] * +m[2]) / (12192000 * 6858000)).toBeLessThan(0.9)
      }
    }
    expect(xs.join('')).toContain('<p:pic>')
  })
  it('shapes stay inside the 13.33 x 7.5in slide', async () => {
    const xs = await xmls((await buildDeck({ view: sampleView(), prev: samplePrev() })).pptx)
    for (const x of xs) {
      for (const m of x.matchAll(/<a:off x="(-?\d+)" y="(-?\d+)"\/><a:ext cx="(\d+)" cy="(\d+)"/g)) {
        const [ox, oy, cx, cy] = m.slice(1).map(Number)
        expect(ox).toBeGreaterThanOrEqual(0)
        expect(oy).toBeGreaterThanOrEqual(0)
        expect(ox + cx).toBeLessThanOrEqual(12192000 + 2000)
        expect(oy + cy).toBeLessThanOrEqual(6858000 + 2000)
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
  it('returns only paths of selected slides, never proofs', () => {
    expect(collectImagePaths(view(), ['pilot'])).toEqual([])
    expect(collectImagePaths(view(), ['roadmap'])).toEqual(['rm.png'])
    expect(collectImagePaths(view(), ['training-overview']).sort()).toEqual(['cover.png', 'step.png'])
    expect(collectImagePaths(view(), ['certificates']).sort()).toEqual(['logo.png', 'photo.png'])
    expect(collectImagePaths(view(), undefined)).not.toContain('proof.png')
  })
  it('skips unselected programs', () => {
    const v = view()
    v.training.programs.push({ ...structuredClone(v.training.programs[0]), id: 'p2', order: 1, cover: { storagePath: 'other.png' } })
    expect(collectImagePaths(v, ['training-overview'])).not.toContain('other.png')
    expect(collectImagePaths(v, ['training-overview'], ['p2'])).toContain('other.png')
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
})

// ---- review fixes: fitting, caps, eyebrows, counts, dates ----
import { ALL_NOTE_Y, ALL_TOP, allMaxRows } from './slides/training.js'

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
// every text box and table row must hold its text by the estimator, and every table must end above the footer
function overflows(xml) {
  const bad = []
  for (const m of xml.matchAll(/<p:sp>[\s\S]*?<\/p:sp>/g)) {
    const sp = m[0]
    const ext = /<a:ext cx="(\d+)" cy="(\d+)"/.exec(sp)
    const body = /<p:txBody>([\s\S]*?)<\/p:txBody>/.exec(sp)
    if (!ext || !body || !/<a:t>/.test(body[1])) continue
    const ins = (k) => +(new RegExp(`${k}="(\\d+)"`).exec(body[1])?.[1] ?? 0) / EMU
    const w = +ext[1] / EMU - ins('lIns') - ins('rIns'), h = +ext[2] / EMU - ins('tIns') - ins('bIns')
    const need = paraHeights(body[1], w)
    if (need > h + 0.02) bad.push(`box need ${need.toFixed(2)} > ${h.toFixed(2)}: ${(/<a:t>([^<]*)/.exec(body[1])?.[1] || '').slice(0, 30)}`)
  }
  for (const m of xml.matchAll(/<p:graphicFrame>[\s\S]*?<\/p:graphicFrame>/g)) {
    const gf = m[0]
    const y = +/<a:off x="-?\d+" y="(\d+)"/.exec(gf)[1] / EMU
    const cols = [...gf.matchAll(/<a:gridCol w="(\d+)"/g)].map((c) => +c[1] / EMU)
    let bottom = y
    for (const tr of gf.matchAll(/<a:tr h="(\d+)">([\s\S]*?)<\/a:tr>/g)) {
      const rh = +tr[1] / EMU
      bottom += rh
      let ci = 0
      for (const tc of tr[2].matchAll(/<a:tc( [^>]*)?>([\s\S]*?)<\/a:tc>/g)) {
        const mar = (k) => +(new RegExp(`${k}="(\\d+)"`).exec(tc[2])?.[1] ?? (k.startsWith('marT') || k.startsWith('marB') ? 45720 : 91440)) / EMU
        const w = cols[ci++] - mar('marL') - mar('marR')
        const need = paraHeights(tc[2], w) + mar('marT') + mar('marB')
        if (need > rh + 0.02) bad.push(`row need ${need.toFixed(2)} > ${rh.toFixed(2)}: ${(/<a:t>([^<]*)/.exec(tc[2])?.[1] || '').slice(0, 30)}`)
      }
    }
    if (bottom > 7.05) bad.push(`table bottom ${bottom.toFixed(2)}`)
  }
  return bad
}
const notesOf = async (pptx) => {
  const zip = await JSZip.loadAsync(await pptx.write({ outputType: 'nodebuffer' }))
  return Promise.all(Object.keys(zip.files).filter((n) => /^ppt\/notesSlides\/notesSlide\d+\.xml$/.test(n)).map((n) => zip.file(n).async('string')))
}
const progs = (n) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `Program ${i + 1} ${'ชื่อยาวมาก'.repeat(8)}`, subtitle: THAI_LONG.slice(0, 150), dateText: 'Nov 2026 - Mar 2027', order: i, scoreMax: 4, sessions: [{ id: 's', date: '2026-11-12', attendees: 20, respondents: 10, score: 3.5 }], journey: [], schedule: null }))

describe('training-all cap', () => {
  it('table ends above the note and footer with 12 programs, note lists the rest', async () => {
    const view = sampleView()
    view.training.programs = progs(12)
    const { pptx } = await buildDeck({ view, slides: ['training-all'] })
    const [x] = await xmls(pptx)
    const rows = (x.match(/<a:tr /g) || []).length - 1
    expect(rows).toBe(allMaxRows())
    const trs = [...x.matchAll(/<a:tr h="(\d+)"/g)].map((m) => +m[1] / EMU)
    expect(ALL_TOP + trs.reduce((a, b) => a + b, 0)).toBeLessThan(ALL_NOTE_Y)
    expect(x).toContain(`และอีก ${12 - rows} program`)
    expect(x).toContain('Program 2 ชื่อยาว') // clipped, but not down to one character
    expect(overflows(x)).toEqual([])
    expect((await notesOf(pptx)).join('')).toContain('Program 12')
  })
})

describe('journey truncation', () => {
  it('shows a visible note and keeps the rest in the notes when steps are dropped', async () => {
    const view = sampleView()
    const j = (n) => ({ id: `j${n}`, stepNo: n, phase: 'Learn', title: `ขั้นตอน ${n}`, description: 'รายละเอียด', duration: '1 วัน', format: 'Workshop', image: null })
    view.training.programs[0].journey = Array.from({ length: 10 }, (_, i) => j(i + 1))
    const { pptx } = await buildDeck({ view, slides: ['training-overview'] })
    const [x] = await xmls(pptx)
    expect(x).toContain('และอีก 2 ขั้นตอน')
    expect((await notesOf(pptx)).join('')).toContain('ขั้นตอน 10')
  })
  it('no note when everything fits', async () => {
    const [x] = await xmls((await buildDeck({ view: sampleView(), slides: ['training-overview'] })).pptx)
    expect(x).not.toContain('ขั้นตอน')
  })
})

describe('stress fixture does not overflow', () => {
  const stress = () => stressView()
  it('has no box or table row taller than its allotted height, and no table past the footer', async () => {
    const { pptx } = await buildDeck({ view: stress(), prev: samplePrev(), title: THAI_LONG.slice(0, 40) })
    for (const [i, x] of (await xmls(pptx)).entries()) expect({ slide: i + 1, bad: overflows(x) }).toEqual({ slide: i + 1, bad: [] })
  })
  it('keeps the full text in the notes when it had to be truncated', async () => {
    const { pptx } = await buildDeck({ view: stress(), slides: ['training-overview'] })
    expect((await notesOf(pptx)).join('').length).toBeGreaterThan(100)
  })
  it('heatmap cells never wrap: a single paragraph each', async () => {
    const [x] = await xmls((await buildDeck({ view: stress(), prev: samplePrev(), slides: ['pilot'] })).pptx)
    expect(overflows(x)).toEqual([])
  })
})

describe('eyebrows', () => {
  it('uppercase + tracking only for Latin eyebrows', async () => {
    const view = sampleView()
    view.training.programs[0].name = 'โปรแกรมทดสอบ'
    view.training.programs[0].subtitle = 'Hands-on'
    const [x] = await xmls((await buildDeck({ view, slides: ['training-overview'] })).pptx)
    expect(x).toContain('โปรแกรมทดสอบ · Hands-on')
    expect(x).not.toContain('HANDS-ON')
    const [y] = await xmls((await buildDeck({ view: sampleView(), slides: ['pilot'] })).pptx)
    expect(y).toContain('AI ADOPTION COACHING')
    expect(y).toContain('spc="200"')
  })
})

describe('countSlides agrees with buildDeck', () => {
  it('a program without a schedule rule counts and builds zero schedule slides', async () => {
    const view = sampleView()
    view.training.programs[0].schedule = null
    const { pptx } = await buildDeck({ view, slides: ['training-schedule', 'training-overview'] })
    expect(countSlides(view, ['training-schedule', 'training-overview'])).toBe(pptx.slides.length)
    view.training.programs[0].schedule = { rule: null, holidays: [], overrides: {} }
    const b = await buildDeck({ view, slides: ['training-schedule'] })
    expect(countSlides(view, ['training-schedule'])).toBe(b.pptx.slides.length)
    expect(b.pptx.slides.length).toBe(0)
  })
})

describe('file-name date', () => {
  it('uses the Asia/Bangkok calendar date', () => {
    expect(exportFileName('x', new Date('2026-12-02T20:00:00Z'))).toBe('TMO-Dashboard-x-2026-12-03.pptx')
    expect(exportFileName('x', new Date('2026-12-02T16:59:00Z'))).toBe('TMO-Dashboard-x-2026-12-02.pptx')
  })
})

describe('legibility floor in the stress deck', () => {
  const sizesOf = (x) => [...x.matchAll(/ sz="(\d+)"/g)].map((m) => +m[1])
  const narrow = () => {
    const v = stressView()
    for (const t of v.pilot.teams) for (const st of t.stages) { st.totalSkills = 12345; st.committed = 12345; st.using = 12345 }
    const prev = structuredClone(v)
    for (const t of prev.pilot.teams) for (const st of t.stages) st.using = 100
    return { v, prev }
  }
  it('every run is at least 7pt', async () => {
    const { v, prev } = narrow()
    const xs = await xmls((await buildDeck({ view: v, prev })).pptx)
    const all = xs.flatMap(sizesOf)
    expect(all.length).toBeGreaterThan(100)
    expect(Math.min(...all)).toBeGreaterThanOrEqual(700)
  })
  it('dropped heatmap content is kept in the notes', async () => {
    const { v, prev } = narrow()
    const { pptx } = await buildDeck({ view: v, prev, slides: ['pilot'] })
    const notes = (await notesOf(pptx)).join('')
    expect(notes).toContain('12345/12345')
  })
})

describe('round 3: floor in addText and whole-deck guard', () => {
  const sizesOf = (x) => [...x.matchAll(/ sz="(\d+)"/g)].map((m) => +m[1])
  it('addText never scales any run below 7pt, truncating instead', () => {
    const calls = []
    const slide = { addText: (runs, o) => calls.push({ runs, o }), addNotes: () => {} }
    const mk = (t, fontSize) => ({ text: t, options: { fontFace: 'F', fontSize } })
    addText(slide, [mk('ก'.repeat(16), 11), mk(' ใหม่', 8)], { w: 1.4, h: 0.25, fontSize: 11, minPt: 7 }) // fits at ~8pt: k < 0.8
    for (const r of calls[0].runs) expect(r.options.fontSize).toBeGreaterThanOrEqual(7)
    addText(slide, [mk('ก'.repeat(300), 9), mk(' x', 7)], { w: 1.2, h: 0.2, fontSize: 11, minPt: 7 })
    for (const r of calls[1].runs) expect(r.options.fontSize).toBeGreaterThanOrEqual(7)
    expect(calls[1].runs.map((r) => r.text).join('').endsWith('…')).toBe(true)
  })
  it('records the full text in notes when truncating at the floor', () => {
    const notes = []
    const slide = { addText: () => {}, addNotes: (t) => notes.push(t) }
    addText(slide, [{ text: 'ก'.repeat(300), options: { fontSize: 9 } }], { w: 1.2, h: 0.2, fontSize: 9, minPt: 7 })
    expect(notes.join('')).toContain('ก'.repeat(300))
  })
  it('every run of every slide is >= 7pt in the stress deck, compare mode, long names + new tags', async () => {
    const view = stressView({ steps: 10, programs: 12 })
    view.certificates.holders.forEach((h, i) => { h.holder = 'ชื่อพนักงานที่ยาวมากเป็นพิเศษ'.repeat(4) + i })
    const { pptx } = await buildDeck({ view, prev: samplePrev(), title: THAI_LONG.slice(0, 40), cmpLabel: 'x' })
    const xs = await xmls(pptx)
    const all = xs.flatMap(sizesOf)
    expect(xs.length).toBeGreaterThan(6)
    expect(Math.min(...all)).toBeGreaterThanOrEqual(700)
  })
  it('pilot header and maturity cells record cut text in the notes', async () => {
    const view = stressView()
    const { pptx } = await buildDeck({ view, slides: ['pilot'] })
    expect((await notesOf(pptx)).join('')).toContain(view.pilot.teams[0].name)
  })
})
