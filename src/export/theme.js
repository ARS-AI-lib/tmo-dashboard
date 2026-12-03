// Shared constants and drawing helpers for the PPTX export. Pure: only calls PptxGenJS slide methods.
import { imageSize } from './imageSize.js'
import { FLOOR_PT, LINE, fitText, truncateRuns } from './fit.js'

export const FONT = 'IBM Plex Sans Thai'
export const W = 13.33
export const H = 7.5
export const MX = 0.6 // side margin
export const CW = W - MX * 2 // content width

export const C = {
  bg: 'F4F6FB', sf: 'FFFFFF', sf2: 'EEF1F8', line: 'DDE3F0', line2: 'E8ECF5',
  tx: '1A2138', tx2: '5B6680', mu: '66718C', accent: '3B6FE0', navy: '1A2138',
  h0: 'EEF1F8', h1: 'D6E2FB', h2: '9DB9F2', h3: '5B86E6', h4: '2550B8',
  ready: '1F8A5B', pilot: '3B6FE0', progress: 'E0A82F', todo: 'B4BCCE',
  up: '1F8A5B', down: 'C2413A', holBg: 'FBE9E7',
}
export const STATUS_COLOR = { ru: C.ready, pilot: C.pilot, ip: C.progress, td: C.todo }
export const HEAT_FILL = { b0: C.h0, b1: C.h1, b2: C.h2, b3: C.h3, b4: C.h4, na: 'F7F8FC' }
export const HEAT_TEXT = { b0: C.tx, b1: C.tx, b2: C.tx, b3: 'FFFFFF', b4: 'FFFFFF', na: C.mu }

export const MINUS = '−'

// text run with the deck font
export const run = (text, o = {}) => ({ text: String(text), options: { fontFace: FONT, ...o } })

// '+15' / '−3' text for a numeric delta; null when absent or zero.
export function deltaText(d, unit = '') {
  if (typeof d !== 'number' || !Number.isFinite(d) || d === 0) return null
  const n = Math.abs(Math.round(d * 10) / 10)
  return `${d > 0 ? '+' : MINUS}${n}${unit}`
}
// Run for a delta (leading space included) or null. `light` = readable on dark fills.
export function deltaRun(d, o = {}) {
  const t = deltaText(d, o.unit)
  if (!t) return null
  const { light, unit, ...rest } = o
  const color = light ? (d > 0 ? 'B8F2D3' : 'FFC9C5') : d > 0 ? C.up : C.down
  return run(` ${t}`, { bold: true, color, fontSize: 10, ...rest })
}
export const compact = (arr) => arr.filter(Boolean)

const THAI = /[\u0E00-\u0E7F]/

// Keep the full text of anything cut short in the slide notes so nothing is silently lost.
export function addNote(slide, text) {
  slide.__notes = [...(slide.__notes || []), text]
  slide.addNotes(slide.__notes.join('\n\n'))
}

// One-line clip for table cells: truncates with '…' (full text goes to the notes).
export function clipLine(slide, text, widthIn, pt) {
  const t = String(text ?? '')
  const r = fitText(t, { widthIn, heightIn: (pt * LINE) / 72, fontPt: pt, minPt: pt })
  if (r.truncated) addNote(slide, t)
  return r.text
}

// With `minPt` the text is fitted to the box (shrink, then truncate + full text in notes).
export function addText(slide, content, o = {}) {
  const { run: runOpts, minPt, ...opts } = o
  let runs = typeof content === 'string' ? [run(content, runOpts || {})] : content
  if (minPt != null && opts.w && opts.h) {
    const base = opts.fontSize || 11
    const full = runs.map((r) => r.text).join('')
    const sizes = runs.map((r) => r.options.fontSize || base)
    const ref = Math.max(...sizes)
    // the smallest run may not drop below the floor, so the whole text can shrink only as far as that allows
    const low = Math.min(...sizes)
    const refMin = low > FLOOR_PT ? Math.max(FLOOR_PT, (ref * FLOOR_PT) / low) : ref
    const r = fitText(full, { widthIn: opts.w, heightIn: opts.h, fontPt: ref, minPt: Math.min(ref, Math.max(minPt, refMin)) })
    const k = r.fontPt / ref
    const size = (orig) => Math.min(orig, Math.max(FLOOR_PT, Math.floor(orig * k * 2 + 1e-9) / 2))
    if (k !== 1) runs = runs.map((x) => ({ ...x, options: { ...x.options, fontSize: size(x.options.fontSize || base) } }))
    if (r.truncated) { runs = truncateRuns(runs, r.text.length); addNote(slide, full) }
  }
  slide.addText(runs, { fontFace: FONT, fontSize: 11, color: C.tx, margin: 0, valign: 'top', fit: 'none', ...opts })
}

// Standard slide frame: page background, eyebrow, title, accent rule, footer + slide number.
export function frame(pptx, { eyebrow, title, lede, footer }) {
  const s = pptx.addSlide()
  s.background = { color: C.bg }
  if (eyebrow) {
    const latin = !THAI.test(eyebrow) // tracked uppercase is for English eyebrows only
    addText(s, latin ? eyebrow.toUpperCase() : eyebrow, { x: MX, y: 0.38, w: CW, h: 0.25, fontSize: 10, bold: true, color: C.accent, minPt: 8, ...(latin ? { charSpacing: 2 } : {}) })
  }
  addText(s, title, { x: MX, y: 0.62, w: CW, h: 0.68, fontSize: 28, bold: true, color: C.tx, valign: 'middle', minPt: 18 })
  s.addShape(pptx.ShapeType.rect, { x: MX, y: 1.34, w: 0.6, h: 0.05, fill: { color: C.accent }, line: { type: 'none' } })
  if (lede) addText(s, lede, { x: MX, y: 1.46, w: CW, h: 0.3, fontSize: 12, color: C.tx2, minPt: 9 })
  addText(s, footer || '', { x: MX, y: 7.08, w: 9, h: 0.24, fontSize: 9, color: C.mu, minPt: 7 })
  s.slideNumber = { x: W - MX - 0.8, y: 7.08, w: 0.8, h: 0.24, fontFace: FONT, fontSize: 9, color: C.mu, align: 'right' }
  return s
}

// White rounded card
export function card(slide, pptx, x, y, w, h, o = {}) {
  slide.addShape(pptx.ShapeType.roundRect, { x, y, w, h, rectRadius: 0.06, fill: { color: o.fill || C.sf }, line: { color: o.line || C.line, width: 0.75 } })
}

// KPI row of cards: items [{label, value, unit?, caption?, delta?, hero?}]
export function kpiRow(slide, pptx, items, y, h = 1.05) {
  const gap = 0.18
  const w = (CW - gap * (items.length - 1)) / items.length
  items.forEach((k, i) => {
    const x = MX + i * (w + gap)
    card(slide, pptx, x, y, w, h, k.hero ? { fill: 'EEF3FF', line: C.h2 } : {})
    addText(slide, k.label, { x: x + 0.15, y: y + 0.1, w: w - 0.3, h: 0.22, fontSize: 10, color: C.tx2, minPt: 8 })
    addText(slide, compact([
      run(k.value ?? '—', { fontSize: 22, bold: true, color: k.hero ? C.accent : C.tx }),
      k.unit ? run(` ${k.unit}`, { fontSize: 12, color: C.tx2 }) : null,
      deltaRun(k.delta, { fontSize: 11 }),
    ]), { x: x + 0.15, y: y + 0.27, w: w - 0.3, h: 0.5, valign: 'middle' })
    if (k.caption) addText(slide, k.caption, { x: x + 0.15, y: y + h - 0.27, w: w - 0.3, h: 0.22, fontSize: 9, color: C.mu, minPt: 7 })
  })
}

// Place an image inside a box. contain = letterboxed (exact rect when the natural size is known), cover = cropped.
export function placeImage(slide, data, box, { mode = 'contain', rounding = false } = {}) {
  const dim = imageSize(data)
  if (!dim) {
    slide.addImage({ data, x: box.x, y: box.y, w: box.w, h: box.h, sizing: { type: mode, w: box.w, h: box.h }, rounding })
    return
  }
  const ratio = dim.h / dim.w
  if (mode === 'cover') {
    slide.addImage({ data, x: box.x, y: box.y, w: box.w, h: box.w * ratio, sizing: { type: 'cover', w: box.w, h: box.h }, rounding })
    return
  }
  const w = Math.min(box.w, box.h / ratio)
  const h = w * ratio
  slide.addImage({ data, x: box.x + (box.w - w) / 2, y: box.y + (box.h - h) / 2, w, h, rounding })
}

export const initials = (name) => {
  const w = String(name || '').trim().split(/\s+/).filter(Boolean)
  if (!w.length) return '?'
  return (w.length > 1 ? w[0][0] + w[1][0] : w[0].slice(0, 2)).toUpperCase()
}
