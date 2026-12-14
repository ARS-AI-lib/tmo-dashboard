// Segment bar with a legend whose colour dot sits at the START x of its own segment (the web SegmentBar behaviour,
// src/components/SegmentBar.jsx). PPTX has no layout engine, so label widths are estimated with fit.js.
import { placeLegend, segmentStarts, splitSegments } from '../lib/legendLayout.js'
import { C, addText, compact, deltaRun, dot, run, textW } from './theme.js'

export const SEG_GAP = 0.02 // gap between segments (inches)
export const DOT_D = 0.1 // legend dot diameter
export const DOT_BLOCK = 0.2 // dot + gap = indent of the value line
export const LEG_PAD = 0.18 // minimum space between two labels on a line
export const LEG_LINE = 0.52 // height of one legend line (label row + value row)
const LABEL_PT = 10
const VALUE_PT = 12
const PCT_PT = 9.5
const fmtPct = (p) => Math.round(p * 10) / 10

// Legend-only width estimate (inches): tighter than the conservative textW (Latin 0.52em, digits 0.55em, bold +0.04em,
// spaces and dots narrow, % wide) so legend items are not wider than needed; boxes are still drawn with the conservative width.
export function legendTextW(text, pt, bold = false) {
  let em = 0
  for (const ch of String(text ?? '')) {
    if (/[\u0E00-\u0E7F]/.test(ch)) em += 0.55
    else if (/[0-9]/.test(ch)) em += bold ? 0.58 : 0.55
    else if (ch === '%') em += 0.85
    else if (ch === ' ' || ch === '.' || ch === ',') em += 0.28
    else em += bold ? 0.56 : 0.52
  }
  return (em * pt) / 72
}

// Estimated width of one legend item: max of its label row and its value row.
export function legendItemWidth(s, { withDelta = false } = {}) {
  const labelRow = DOT_BLOCK + legendTextW(s.label, LABEL_PT)
  const valueRow = DOT_BLOCK + legendTextW(s.value, VALUE_PT, true) + legendTextW(` · ${fmtPct(s.pct ?? 0)}%`, PCT_PT) + (withDelta && s.delta ? legendTextW(` +${Math.abs(s.delta)}`, 10, true) : 0)
  return Math.max(labelRow, valueRow)
}
// Compact form (label, value and percentage on ONE row): "To Do 36 · 9.4%"
export const compactItemWidth = (s, withDelta) => DOT_BLOCK + legendTextW(s.label, LABEL_PT) + 0.08 + legendTextW(s.value, VALUE_PT, true) + 0.05 + legendTextW(`· ${fmtPct(s.pct ?? 0)}%`, PCT_PT) + (withDelta && s.delta ? legendTextW(` +${Math.abs(s.delta)}`, 10, true) : 0)
export const MAX_NUDGE = 0.35 // an item's dot may sit up to this far left of its segment start when it would overhang the bar end

// segments: [{key,label,value,color,delta?}]; returns the geometry of the bar and where each legend item goes (inches, relative to x0).
// Rules, in order: (1) dot at the segment start; (2) an item that would overhang the bar end is NUDGED left just enough
// (dot up to MAX_NUDGE left of its start, earlier items are pushed left too when they would collide); (3) last resort:
// flip to the left of the dot and stagger to a second line (placeLegend).
export function layoutSegmentBar(segments, width, { gap = SEG_GAP } = {}) {
  const { shown, zero } = splitSegments(segments)
  const starts = segmentStarts(shown.map((s) => s.pct), width, gap)
  const full = shown.map((s) => legendItemWidth(s, { withDelta: true }))
  const mk = (s, i, o) => {
    const segW = (shown[i + 1] ? starts[i + 1] - gap : width) - starts[i]
    return { ...s, start: starts[i], segW, line: 0, flip: false, shift: false, compact: false, ...o }
  }
  // natural positions (dot at the segment start), then a right-to-left pass that nudges items left only as far as needed to
  // stay inside the bar end and keep LEG_PAD between neighbours (each by at most MAX_NUDGE)
  const lefts = starts.slice()
  let ok = true
  for (let i = shown.length - 1; i >= 0; i--) {
    const maxLeft = i === shown.length - 1 ? width - full[i] : lefts[i + 1] - LEG_PAD - full[i]
    lefts[i] = Math.min(starts[i], maxLeft)
    if (starts[i] - lefts[i] > MAX_NUDGE + 1e-9 || lefts[i] < (i ? lefts[i - 1] - 1e-9 : -1e-9)) ok = false
  }
  for (let i = 1; i < shown.length && ok; i++) if (lefts[i] < lefts[i - 1] + full[i - 1] + LEG_PAD - 1e-9) ok = false
  let items
  if (ok) items = shown.map((s, i) => mk(s, i, { w: full[i], left: lefts[i], shift: lefts[i] !== starts[i] }))
  else {
    const strict = placeLegend(starts, width, full, { dot: DOT_BLOCK, pad: LEG_PAD })
    items = shown.map((s, i) => mk(s, i, { w: full[i], line: strict[i].line, flip: strict[i].flip, left: strict[i].flip ? starts[i] + DOT_BLOCK - full[i] : starts[i] }))
  }
  const lines = items.length ? Math.max(...items.map((i) => i.line)) + 1 : 0
  return { items, zero, lines, total: shown.length }
}

// Draws the bar at (x, y, w, h) and the aligned legend underneath. Returns the y just below everything drawn.
export function drawSegmentBar(slide, pptx, { x, y, w, h = 0.16, segments, bigPt = VALUE_PT }) {
  const lay = layoutSegmentBar(segments, w)
  const r = h / 2
  lay.items.forEach((it, i) => {
    const sx = x + it.start
    const first = i === 0
    const last = i === lay.items.length - 1
    // pill ends on the outer segments only: round both ends, then square the inner side with a plain rect
    if (first || last) slide.addShape(pptx.ShapeType.roundRect, { x: sx, y, w: it.segW, h, rectRadius: r, fill: { color: it.color }, line: { type: 'none' } })
    else slide.addShape(pptx.ShapeType.rect, { x: sx, y, w: it.segW, h, fill: { color: it.color }, line: { type: 'none' } })
    if (first && !last && it.segW > r) slide.addShape(pptx.ShapeType.rect, { x: sx + it.segW - r, y, w: r, h, fill: { color: it.color }, line: { type: 'none' } })
    if (last && !first && it.segW > r) slide.addShape(pptx.ShapeType.rect, { x: sx, y, w: r, h, fill: { color: it.color }, line: { type: 'none' } })
  })
  const top = y + h + 0.1
  lay.items.forEach((it) => {
    const ly = top + it.line * LEG_LINE
    const bx = x + it.left
    const pct = `${fmtPct(it.pct ?? 0)}%`
    const dx = it.flip ? x + it.start + DOT_BLOCK - DOT_D : it.shift || it.compact ? x + it.left : x + it.start
    dot(slide, pptx, dx, ly + (it.compact ? 0.15 : 0.07), DOT_D, it.color)
    const label = run(it.label, { fontSize: LABEL_PT, color: C.tx2 })
    const val = compact([run(String(it.value), { fontSize: bigPt, bold: true, color: C.tx }), run(` · ${pct}`, { fontSize: PCT_PT, color: C.tx2 }), deltaRun(it.delta, { fontSize: 9.5 })])
    // boxes use the conservative width (never narrower than the real text); the layout above uses the tighter legend estimate
    const consW = (it.compact ? textW(`${it.label} ${it.value} · ${pct}`, 12, true) : Math.max(textW(it.label, LABEL_PT), textW(String(it.value), bigPt, true) + textW(` · ${pct}`, PCT_PT) + (it.delta ? textW(` +${Math.abs(it.delta)}`, 9.5, true) : 0))) + 0.1
    const tw = Math.max(it.w - DOT_BLOCK + 0.12, consW)
    if (it.compact) {
      const line = compact([run(it.label, { fontSize: LABEL_PT, color: C.tx2 }), run(` ${it.value}`, { fontSize: bigPt, bold: true, color: C.tx }), run(` · ${pct}`, { fontSize: PCT_PT, color: C.tx2 }), deltaRun(it.delta, { fontSize: 9.5 })])
      addText(slide, line, { x: x + it.left + DOT_BLOCK, y: ly + 0.06, w: tw, h: 0.29, fontSize: bigPt })
    } else if (it.flip) {
      const rx = x + it.start // right edge of both text rows
      addText(slide, [label], { x: rx - tw, y: ly, w: tw, h: 0.26, align: 'right', fontSize: LABEL_PT })
      addText(slide, val, { x: rx - tw, y: ly + 0.22, w: tw, h: 0.29, align: 'right', fontSize: bigPt })
    } else {
      const tx = x + (it.shift ? it.left : it.start) + DOT_BLOCK
      addText(slide, [label], { x: tx, y: ly, w: tw, h: 0.26, fontSize: LABEL_PT })
      addText(slide, val, { x: tx, y: ly + 0.22, w: tw, h: 0.29, fontSize: bigPt })
    }
  })
  let bottom = top + lay.lines * LEG_LINE
  if (lay.zero.length) {
    addText(slide, lay.zero.map((s) => `${s.label} 0`).join(' · '), { x, y: bottom, w, h: 0.26, fontSize: 9.5, color: C.tx2 })
    bottom += 0.3
  }
  return bottom
}
