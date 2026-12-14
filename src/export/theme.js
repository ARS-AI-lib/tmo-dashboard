// Shared constants and drawing helpers for the PPTX export (design language v2, see docs/mockups/pptx-v2-mockup.html).
// Pure: only calls PptxGenJS slide methods. Slide = 13.33 x 7.5in; the mockup's units are cqw (1cqw = 13.33/100 in).
import { imageSize } from './imageSize.js'
import { FLOOR_PT, LINE, fitText, textWidth, truncateRuns } from './fit.js'
import { ACCENT_LINE, ARISE_LOGO, GLOW, INFINITAS_LOGO } from './brandAssets.js'

export const FONT = 'Google Sans'
export const W = 13.33
export const H = 7.5
export const cq = (n) => (n * W) / 100
export const MX = cq(4.4) // side margin of the mockup slide
export const CW = W - MX * 2 // content width
export const Y0 = 1.45 // top of the content area (below the header block)
export const BOTTOM = 6.95 // content must end above the footer

// design tokens (src/styles/tokens.css) as PPTX hex (no #)
export const C = {
  bg: 'F3F6FB', sf: 'FFFFFF', sf2: 'F7F9FC', line: 'D9E2EE', line2: 'E6ECF4', cardLine: 'D6DEEA',
  tx: '0F1B2D', tx2: '4A5B73', accent: '1F5BE0', accentSoft: 'EAF2FF', navy: '0F2A6B', purple: '6B4FD8',
  watchBg: 'FFF3DC', watchFg: '9A5B00', okBg: 'E3F7EB', bad: 'D93A40',
  ready: '15803D', pilot: '4A6FA5', progress: 'F5A623', todo: '9CA3AF',
  h0: 'EEF2F8', h1: 'D9E8FF', h2: 'A9C8FF', h3: '4F8DF7', h4: '1A4FD1',
  hf0: '7B8AA0', hf1: '0F2A6B', hf2: '0F2A6B', hf3: 'FFFFFF', hf4: 'FFFFFF',
  adopt: '3374F5', track: 'E3E9F2', na: 'F7F9FC',
  up: '15803D', down: 'D93A40',
}
export const STATUS_COLOR = { ru: C.ready, pilot: C.pilot, ip: C.progress, td: C.todo }
export const HEAT_FILL = { b0: C.h0, b1: C.h1, b2: C.h2, b3: C.h3, b4: C.h4, na: C.na }
export const HEAT_TEXT = { b0: C.hf0, b1: C.hf1, b2: C.hf2, b3: C.hf3, b4: C.hf4, na: C.tx2 }
// satisfaction number colours (satTone in lib/satLabel.js): ดีมาก = st-ready, ดี = accent, ควรปรับ = watch-fg, none = tx2
export const SAT_COLOR = { good: C.ready, ok: C.accent, warn: C.watchFg }
export const satColor = (level) => SAT_COLOR[level] || C.tx2

export const MINUS = '−'

// colour mix of hex a over white (t = share of a), e.g. the mockup's color-mix(in srgb, X 16%, #fff)
export function tint(hex, t) {
  const ch = (i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * t + 255 * (1 - t))
  return [0, 2, 4].map((i) => ch(i).toString(16).padStart(2, '0')).join('').toUpperCase()
}

// text run with the deck font
export const run = (text, o = {}) => ({ text: String(text), options: { fontFace: FONT, ...o } })

// '+15' / '−3' text for a numeric delta; null when absent or zero.
export function deltaText(d, unit = '') {
  if (typeof d !== 'number' || !Number.isFinite(d) || d === 0) return null
  const n = Math.abs(Math.round(d * 10) / 10)
  return `${d > 0 ? '+' : MINUS}${n}${unit}`
}
// Run for a delta (leading space included) or null.
export function deltaRun(d, o = {}) {
  const t = deltaText(d, o.unit)
  if (!t) return null
  const { light, unit, ...rest } = o
  const color = light ? (d > 0 ? 'B8F2D3' : 'FFC9C5') : d > 0 ? C.up : C.down
  return run(` ${t}`, { bold: true, color, fontSize: 11, ...rest })
}
export const compact = (arr) => arr.filter(Boolean)

// rough width of a single-line text, in inches (same per-character model as fit.js)
export const textW = (text, pt, bold = false) => textWidth(text, pt, bold)

const THAI = /[฀-๿]/

// Keep the full text of anything cut short in the slide notes so nothing is silently lost.
export function addNote(slide, text) {
  slide.__notes = [...(slide.__notes || []), text]
  slide.addNotes(slide.__notes.join('\n\n'))
}

// One-line clip for table cells and labels: truncates with '…' (full text goes to the notes).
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
    const floor = Math.min(FLOOR_PT, minPt) // content text floors at 10.5pt; secondary descriptions pass minPt 9
    const refMin = low > floor ? Math.max(floor, (ref * floor) / low) : ref
    const r = fitText(full, { widthIn: opts.w, heightIn: opts.h, fontPt: ref, minPt: Math.min(ref, Math.max(minPt, refMin)) })
    const k = r.fontPt / ref
    const size = (orig) => Math.min(orig, Math.max(floor, Math.floor(orig * k * 2 + 1e-9) / 2))
    if (k !== 1) runs = runs.map((x) => ({ ...x, options: { ...x.options, fontSize: size(x.options.fontSize || base) } }))
    if (r.truncated) { runs = truncateRuns(runs, r.text.length); addNote(slide, full) }
  }
  // a box that is one line high never wraps (a wrapped label would break the layout): text is fitted/truncated, not wrapped
  const top = Math.max(...runs.map((r) => r.options.fontSize || opts.fontSize || 11))
  const oneLine = opts.h != null && opts.h < ((top * 1.6) / 72) * 1.45
  slide.addText(runs, { fontFace: FONT, fontSize: 11, color: C.tx, margin: 0, valign: 'top', fit: 'none', ...(oneLine ? { wrap: false } : {}), ...opts })
}

// ---- small shapes ----
export function hline(slide, pptx, x, y, w, color = C.line2, width = 0.75) {
  slide.addShape(pptx.ShapeType.line, { x, y, w, h: 0, line: { color, width } })
}
export function vline(slide, pptx, x, y, h, color = C.line2, width = 0.75) {
  slide.addShape(pptx.ShapeType.line, { x, y, w: 0, h, line: { color, width } })
}
export function dot(slide, pptx, x, y, d, color) {
  slide.addShape(pptx.ShapeType.ellipse, { x, y, w: d, h: d, fill: { color }, line: { type: 'none' } })
}
// pill / chip with centred text (a rounded shape that carries its own text)
export function pill(slide, pptx, { x, y, w, h, text, fill, color = C.tx, pt = 10.5, bold = false, line }) {
  addText(slide, [run(text, { fontSize: pt, bold, color })], { x, y, w, h, shape: pptx.ShapeType.roundRect, rectRadius: h / 2, fill: { color: fill }, ...(line ? { line } : {}), align: 'center', valign: 'middle' })
}
export const pillW = (text, pt, pad = 0.3, bold = false) => textW(text, pt, bold) + pad
// thin progress bar (rounded track + fill)
export function thinBar(slide, pptx, { x, y, w, h = cq(0.4), pct, fill = C.adopt, track = C.h0 }) {
  slide.addShape(pptx.ShapeType.roundRect, { x, y, w, h, rectRadius: h / 2, fill: { color: track }, line: { type: 'none' } })
  const fw = Math.max(0, Math.min(100, pct || 0)) / 100 * w
  if (fw > 0.001) slide.addShape(pptx.ShapeType.roundRect, { x, y, w: Math.max(fw, h), h, rectRadius: h / 2, fill: { color: fill }, line: { type: 'none' } })
}
// section heading: bold title left, optional small caption right
export function sectionHead(slide, { x, y, w, title, small, pt = 14 }) {
  addText(slide, title, { x, y, w: small ? w * 0.5 : w, h: 0.33, fontSize: pt, bold: true, minPt: 12 })
  if (small) addText(slide, small, { x: x + w * 0.5, y: y + 0.05, w: w * 0.5, h: 0.26, fontSize: 9.5, color: C.tx2, align: 'right', minPt: 9 })
}

// ---- lucide-like stroke icons drawn from line / ellipse shapes (24 x 24 grid) ----
const ICONS = {
  chart: [['P', [4, 19, 4, 9]], ['P', [10, 19, 10, 5]], ['P', [16, 19, 16, 12]], ['P', [22, 19, 2, 19]]],
  rocket: [['P', [14, 4, 20, 5, 21, 11, 14, 18, 7, 11, 14, 4]], ['P', [5, 15, 3, 20, 8, 18]], ['C', 15, 9, 1.5]],
  book: [['P', [4, 21, 4, 5, 6, 3, 20, 3, 20, 19, 6, 19, 4, 21]]],
  cal: [['R', 3, 5, 18, 16, 2], ['P', [3, 10, 21, 10]], ['P', [8, 3, 8, 7]], ['P', [16, 3, 16, 7]]],
  users: [['C', 9, 8, 3.5], ['P', [2.5, 20, 4, 16.5, 9, 14.5, 14, 16.5, 15.5, 20]], ['P', [16, 4.5, 17.5, 6, 17.5, 9.5, 16, 11]], ['P', [21.5, 20, 20, 16.5, 17.5, 15]]],
  map: [['P', [3, 6, 9, 3, 15, 6, 21, 3, 21, 18, 15, 21, 9, 18, 3, 21, 3, 6]], ['P', [9, 3, 9, 18]], ['P', [15, 6, 15, 21]]],
  flag: [['P', [5, 21, 5, 4]], ['P', [5, 4, 16, 4, 14, 8, 16, 12, 5, 12]]],
  award: [['C', 12, 9, 6], ['P', [8.5, 14, 7, 22, 12, 19, 17, 22, 15.5, 14]]],
  tick: [['P', [5, 12, 10, 17, 19, 7]]],
  check: [['C', 12, 12, 10], ['P', [8, 12, 11, 15, 16, 9]]],
  loader: [['P', [12, 2, 12, 6]], ['P', [12, 18, 12, 22]], ['P', [4.9, 4.9, 7.8, 7.8]], ['P', [16.3, 16.3, 19.1, 19.1]], ['P', [2, 12, 6, 12]], ['P', [18, 12, 22, 12]], ['P', [4.9, 19.1, 7.8, 16.3]], ['P', [16.3, 7.7, 19.1, 4.9]]],
  clock: [['C', 12, 12, 10], ['P', [12, 6, 12, 12, 16, 14]]],
}
export const ICON_NAMES = Object.keys(ICONS)
export function drawIcon(slide, pptx, name, x, y, size, color, width = 1.2) {
  const k = size / 24
  const line = { color, width }
  for (const [kind, ...a] of ICONS[name] || []) {
    if (kind === 'P') {
      const pts = a[0]
      for (let i = 0; i + 3 < pts.length; i += 2) {
        let [x1, y1, x2, y2] = [pts[i], pts[i + 1], pts[i + 2], pts[i + 3]]
        if (x2 < x1) [x1, y1, x2, y2] = [x2, y2, x1, y1]
        slide.addShape(pptx.ShapeType.line, { x: x + x1 * k, y: y + Math.min(y1, y2) * k, w: (x2 - x1) * k, h: Math.abs(y2 - y1) * k, flipV: y2 < y1, line })
      }
    } else if (kind === 'C') {
      const [cx, cy, r] = a
      slide.addShape(pptx.ShapeType.ellipse, { x: x + (cx - r) * k, y: y + (cy - r) * k, w: 2 * r * k, h: 2 * r * k, fill: { type: 'none' }, line })
    } else if (kind === 'R') {
      const [rx, ry, rw, rh, rr] = a
      slide.addShape(pptx.ShapeType.roundRect, { x: x + rx * k, y: y + ry * k, w: rw * k, h: rh * k, rectRadius: rr * k, fill: { type: 'none' }, line })
    }
  }
}

// ---- brand + page frame ----
const brandLogos = (slide, pptx, { top, h, gap, right }) => {
  const iw = (h * INFINITAS_LOGO.w) / INFINITAS_LOGO.h
  const aw = (h * ARISE_LOGO.w) / ARISE_LOGO.h
  const ix = W - right - iw
  const sx = ix - gap
  const ax = sx - gap - aw
  slide.addImage({ data: ARISE_LOGO.data, x: ax, y: top, w: aw, h, altText: 'Arise' })
  slide.addShape(pptx.ShapeType.line, { x: sx, y: top + h * 0.1, w: 0, h: h * 0.8, line: { color: C.cardLine, width: 0.75 } })
  slide.addImage({ data: INFINITAS_LOGO.data, x: ix, y: top, w: iw, h, altText: 'Infinitas' })
  return ax
}
export const BRAND_LEFT = W - cq(3.2) - (cq(2.3) * INFINITAS_LOGO.w) / INFINITAS_LOGO.h - cq(1.2) * 2 - (cq(2.3) * ARISE_LOGO.w) / ARISE_LOGO.h

// Standard content slide: white page, soft brand glow, logos top-right, eyebrow + title + lead, footer line + text.
// ctx.footer = left footer text; ctx.pages collects slides so the "n / N" numbers are added once the deck is complete.
export function frame(pptx, ctx, { eyebrow, title, lead, titlePt = 22, maxW, footer }) {
  const s = pptx.addSlide()
  s.background = { color: C.sf }
  s.addImage({ data: GLOW.data, x: GLOW.x, y: GLOW.y, w: GLOW.w, h: GLOW.h, altText: '' })
  brandLogos(s, pptx, { top: cq(2.4), h: cq(2.3), gap: cq(1.2), right: cq(3.2) })
  const tw = maxW ?? BRAND_LEFT - MX - 0.2
  const titleH = (titlePt * 1.6) / 72
  if (eyebrow) {
    const latin = !THAI.test(eyebrow)
    addText(s, latin ? eyebrow.toUpperCase() : eyebrow, { x: MX, y: 0.34, w: tw, h: 0.24, fontSize: 10, bold: true, color: C.accent, minPt: 10 })
  }
  addText(s, title, { x: MX, y: 0.56, w: tw, h: titleH, fontSize: titlePt, bold: true, color: C.tx, valign: 'middle', minPt: 18 })
  if (lead) addText(s, lead, { x: MX, y: 0.56 + titleH - 0.03, w: tw, h: 0.26, fontSize: 10, color: C.tx2, minPt: 9 })
  // footer: drawn unfitted (7pt), the only text allowed below the content floor
  s.addImage({ data: ACCENT_LINE, x: MX, y: 7.1, w: cq(2.2), h: cq(0.18), altText: '' })
  s.addText(footer || ctx.footer || '', { x: MX, y: 7.17, w: 9, h: 0.17, wrap: false, fontFace: FONT, fontSize: 7, color: C.tx2, margin: 0, valign: 'middle', fit: 'none' })
  ctx.pages?.push(s)
  return s
}
// after the whole deck is built: "n / N" at the bottom right of every framed slide
export function numberSlides(pptx, ctx) {
  const total = pptx.slides.length
  for (const s of ctx.pages || []) {
    const n = pptx.slides.indexOf(s) + 1
    if (n < 1) continue
    s.addText(`${n} / ${total}`, { x: W - MX - 1.2, y: 7.17, w: 1.2, h: 0.17, fontFace: FONT, fontSize: 7, color: C.tx2, margin: 0, align: 'right', valign: 'middle', fit: 'none' })
  }
}

// ---- stat cards (mockup .stats): soft rounded cards, no divider lines ----
export function statCard(slide, pptx, { x, y, w, h }) {
  slide.addShape(pptx.ShapeType.roundRect, {
    x, y, w, h, rectRadius: cq(1.3), fill: { color: C.sf }, line: { color: C.cardLine, width: 0.75, transparency: 30 },
    shadow: { type: 'outer', color: C.accent, opacity: 0.1, blur: 10, offset: 2, angle: 90 },
  })
}
// items: [{label, value, unit?, color?, delta?, sub?, subColor?, bar?, tail?}]; tail = extra run after the big number (e.g. '/ 4 · ดี')
// Counter cards: ONE compact card per item, content block vertically centred (equal top and bottom padding).
// Left: label above the value; value, unit, "· share" tail and delta share ONE baseline (one paragraph).
// Right (only when there is a secondary line): that text, vertically centred to the value. A progress bar, when present,
// runs full width under the value and makes the card a little taller. Items with nothing to show ('—' and no text) are dropped.
export const STAT_H = 0.72
export const STAT_H_BAR = 0.86
export function statsRow(slide, pptx, allItems, { y = Y0, h } = {}) {
  const items = allItems.filter((k) => !((k.value == null || k.value === '—') && !k.sub && !k.tail))
  const gap = cq(1.1)
  const w = (CW - gap * (items.length - 1)) / items.length
  const hasBar = items.some((i) => i.bar != null)
  const ch = h ?? (hasBar ? STAT_H_BAR : STAT_H)
  const labelH = 0.19
  const valueH = 0.43
  items.forEach((k, i) => {
    const block = labelH + valueH + (k.bar != null ? 0.14 : 0)
    const top = y + (ch - block) / 2 // equal padding above the label and below the last element, per card
    const x = MX + i * (w + gap)
    const px = x + cq(1.2)
    const iw = w - cq(2.4)
    statCard(slide, pptx, { x, y, w, h: ch })
    addText(slide, k.label, { x: px, y: top, w: iw, h: labelH, fontSize: 9.5, color: C.tx2, minPt: 9 })
    // a short "/ 4"-style continuation of the value stays attached to it (same unit, same baseline)
    const attach = k.sub && /^\//.test(k.sub) && k.sub.length <= 14
    const lead = compact([
      run(k.value ?? '—', { fontSize: 22, bold: true, color: k.color || C.tx }),
      k.unit ? run(` ${k.unit}`, { fontSize: 11, color: C.tx2 }) : null,
      k.tail ? run(` ${k.tail}`, { fontSize: 11, color: C.tx2 }) : null,
      attach ? run(` ${k.sub}`, { fontSize: 11, color: C.tx2 }) : null,
      deltaRun(k.delta, { fontSize: 11 }),
    ])
    const leadW = Math.min(iw, lead.reduce((a, r) => a + textW(r.text, r.options.fontSize || 11, !!r.options.bold), 0) + 0.12)
    addText(slide, lead, { x: px, y: top + labelH, w: leadW, h: valueH, valign: 'middle' })
    if (k.sub && !attach) {
      // other secondary text: right-aligned to the card's right padding, bottom-aligned with the value row (hugs the right edge)
      const rx = px + leadW + 0.1
      const rw = x + w - cq(1.2) - rx
      if (rw <= 1.0 && textW(k.sub, 9.5) > rw) addNote(slide, `${k.label}: ${k.sub}`) // no room for a one-line right column: kept in the notes instead of wrapping
      else if (rw > 0.5) addText(slide, k.sub, { x: rx, y: top + labelH, w: rw, h: valueH, fontSize: 9.5, color: C.tx2, minPt: 9, align: 'right', valign: 'bottom', wrap: true })
    }
    if (k.bar != null) thinBar(slide, pptx, { x: px, y: top + labelH + valueH + 0.06, w: iw, pct: k.bar })
  })
  return { y, h: ch, bottom: y + ch }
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
