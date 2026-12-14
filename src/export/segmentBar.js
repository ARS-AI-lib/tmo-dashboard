// Segment bar with a legend whose colour dot sits at the START x of its own segment (the web SegmentBar behaviour,
// src/components/SegmentBar.jsx). PPTX has no layout engine, so label widths are estimated with fit.js.
import { placeLegend, segmentStarts, splitSegments } from '../lib/legendLayout.js'
import { C, addText, compact, deltaRun, dot, run, textW } from './theme.js'

export const SEG_GAP = 0.02 // gap between segments (inches)
export const DOT_D = 0.1 // legend dot diameter
export const DOT_BLOCK = 0.2 // dot + gap = indent of the value line
export const LEG_PAD = 0.22 // minimum space between two labels on a line
export const LEG_LINE = 0.52 // height of one legend line (label row + value row)
const LABEL_PT = 10
const VALUE_PT = 11
const PCT_PT = 10
const fmtPct = (p) => Math.round(p * 10) / 10

// Estimated width of one legend item: max of its label row and its value row.
export function legendItemWidth(s, { withDelta = false } = {}) {
  const labelRow = DOT_BLOCK + textW(s.label, LABEL_PT)
  const valueRow = DOT_BLOCK + textW(s.value, VALUE_PT, true) + 0.04 + textW(`${fmtPct(s.pct ?? 0)}%`, PCT_PT) + (withDelta && s.delta ? textW(` +${Math.abs(s.delta)}`, 11) : 0)
  return Math.max(labelRow, valueRow)
}

// segments: [{key,label,value,color,delta?}]; returns the geometry of the bar and where each legend item goes (inches, relative to x0).
export function layoutSegmentBar(segments, width, { gap = SEG_GAP } = {}) {
  const { shown, zero } = splitSegments(segments)
  const starts = segmentStarts(shown.map((s) => s.pct), width, gap)
  const widths = shown.map((s) => legendItemWidth(s, { withDelta: true }))
  // 1) dots pinned at the segment starts, flip / stagger only when truly needed (placeLegend)
  const strict = placeLegend(starts, width, widths, { dot: DOT_BLOCK, pad: LEG_PAD })
  // 2) preferred: keep everything on its line, and right-align an item that would overhang the bar end to the bar end
  const loose = placeLegend(starts, width + 10, widths, { dot: DOT_BLOCK, pad: LEG_PAD })
  const shifted = loose.map((p, i) => (starts[i] + widths[i] > width + 1e-9 ? { ...p, shift: true, left: Math.max(0, width - widths[i]) } : { ...p, left: starts[i] }))
  const clash = shifted.some((a, i) => shifted.some((b, k) => k > i && a.line === b.line && a.left < b.left + widths[k] + LEG_PAD && b.left < a.left + widths[i] + LEG_PAD))
  const useShift = loose.every((p) => !p.flip) && !clash
  const items = shown.map((s, i) => {
    const segW = (shown[i + 1] ? starts[i + 1] - gap : width) - starts[i]
    const w = widths[i]
    if (useShift) return { ...s, start: starts[i], segW, line: shifted[i].line, flip: false, shift: !!shifted[i].shift, w, left: shifted[i].left }
    const p = strict[i]
    return { ...s, start: starts[i], segW, line: p.line, flip: p.flip, shift: false, w, left: p.flip ? starts[i] + DOT_BLOCK - w : starts[i] }
  })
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
    const dx = it.flip ? x + it.start + DOT_BLOCK - DOT_D : it.shift ? x + it.left : x + it.start
    dot(slide, pptx, dx, ly + 0.07, DOT_D, it.color)
    const label = run(it.label, { fontSize: LABEL_PT, color: C.tx2 })
    const val = compact([run(String(it.value), { fontSize: bigPt, bold: true, color: C.tx }), run(` ${pct}`, { fontSize: PCT_PT, color: C.tx2 }), deltaRun(it.delta, { fontSize: 10.5 })])
    const tw = it.w - DOT_BLOCK + 0.12
    if (it.flip) {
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
    addText(slide, lay.zero.map((s) => `${s.label} 0`).join(' · '), { x, y: bottom, w, h: 0.26, fontSize: 10, color: C.tx2 })
    bottom += 0.3
  }
  return bottom
}
