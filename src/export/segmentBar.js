// Segment bar with a legend whose colour dot sits EXACTLY at the start of its own segment (legend standard, shared with the web:
// placeLegendRows in src/lib/legendLayout.js). Order: below the bar, below flipped (text left of the dot), above the bar,
// extra rows only when those are taken. PPTX has no layout engine, so label widths are estimated (fit.js / legendTextW).
import { placeLegendRows, segmentStarts, splitSegments } from '../lib/legendLayout.js'
import { C, addText, compact, deltaRun, dot, run, textW } from './theme.js'

export const SEG_GAP = 0.02 // gap between segments (inches)
export const DOT_D = 0.08 // legend dot diameter
export const DOT_BLOCK = 0.16 // dot + gap = indent of the text
export const LEG_PAD = 0.16 // minimum space between two items on a row
export const LEG_OVERHANG = 0.3 // an item may run this far past the bar end (into the gutter next to the bar) before it moves above / flips
export const LEG_LINE = 0.42 // height of one legend row (label line + value line)
const LABEL_PT = 8
const VALUE_PT = 9
const PCT_PT = 8
const fmtPct = (p) => Math.round(p * 10) / 10

// Legend-only width estimate (inches): tighter than the conservative textW (Latin 0.52em, digits 0.55em, bold +0.04em,
// spaces and dots narrow, % wide); boxes are still drawn with the conservative width.
export function legendTextW(text, pt, bold = false) {
  let em = 0
  for (const ch of String(text ?? '')) {
    if (/[฀-๿]/.test(ch)) em += 0.55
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
  const valueRow = DOT_BLOCK + legendTextW(s.value, VALUE_PT, true) + legendTextW(` · ${fmtPct(s.pct ?? 0)}%`, PCT_PT) + (withDelta && s.delta ? legendTextW(` +${Math.abs(s.delta)}`, 8, true) : 0)
  return Math.max(labelRow, valueRow)
}

// segments: [{key,label,value,color,delta?}] -> {items:[{...,start,segW,w,left,row,flip}], aboveLines, belowLines, zero}
export function layoutSegmentBar(segments, width, { gap = SEG_GAP } = {}) {
  const { shown, zero } = splitSegments(segments)
  const starts = segmentStarts(shown.map((s) => s.pct), width, gap)
  const widths = shown.map((s) => legendItemWidth(s, { withDelta: true }))
  const place = placeLegendRows(starts, width, widths, { dot: DOT_BLOCK, pad: LEG_PAD, overhang: LEG_OVERHANG })
  const items = shown.map((s, i) => {
    const segW = (shown[i + 1] ? starts[i + 1] - gap : width) - starts[i]
    const p = place[i]
    return { ...s, start: starts[i], segW, w: widths[i], row: p.row, flip: p.flip, left: p.flip ? starts[i] + DOT_BLOCK - widths[i] : starts[i] }
  })
  const n = (...rows) => (items.some((i) => rows.includes(i.row)) ? (items.some((i) => i.row === rows[1]) ? 2 : 1) : 0)
  return { items, zero, aboveLines: n('above', 'above2'), belowLines: n('below', 'below2'), total: shown.length }
}

const ABOVE_GAP = 0.06
const BELOW_GAP = 0.08
// total height of the block (above rows + bar + below rows + zero note), given the layout and the bar height
export function segmentBlockHeight(lay, h) {
  return (lay.aboveLines ? lay.aboveLines * LEG_LINE + ABOVE_GAP : 0) + h + (lay.belowLines ? BELOW_GAP + lay.belowLines * LEG_LINE : 0) + (lay.zero.length ? 0.28 : 0)
}

// Draws the block whose TOP is y (above row(s), bar, below row(s)) and returns its bottom y.
export function drawSegmentBar(slide, pptx, { x, y, w, h = 0.16, segments }) {
  const lay = layoutSegmentBar(segments, w)
  const barY = y + (lay.aboveLines ? lay.aboveLines * LEG_LINE + ABOVE_GAP : 0)
  const r = h / 2
  lay.items.forEach((it, i) => {
    const sx = x + it.start
    const first = i === 0
    const last = i === lay.items.length - 1
    // pill ends on the outer segments only: round both ends, then square the inner side with a plain rect
    if (first || last) slide.addShape(pptx.ShapeType.roundRect, { x: sx, y: barY, w: it.segW, h, rectRadius: r, fill: { color: it.color }, line: { type: 'none' } })
    else slide.addShape(pptx.ShapeType.rect, { x: sx, y: barY, w: it.segW, h, fill: { color: it.color }, line: { type: 'none' } })
    if (first && !last && it.segW > r) slide.addShape(pptx.ShapeType.rect, { x: sx + it.segW - r, y: barY, w: r, h, fill: { color: it.color }, line: { type: 'none' } })
    if (last && !first && it.segW > r) slide.addShape(pptx.ShapeType.rect, { x: sx, y: barY, w: r, h, fill: { color: it.color }, line: { type: 'none' } })
  })
  const rowY = (row) => ({
    above: barY - ABOVE_GAP - LEG_LINE, above2: barY - ABOVE_GAP - 2 * LEG_LINE,
    below: barY + h + BELOW_GAP, below2: barY + h + BELOW_GAP + LEG_LINE,
  })[row]
  lay.items.forEach((it) => {
    const ly = rowY(it.row)
    const pct = `${fmtPct(it.pct ?? 0)}%`
    dot(slide, pptx, x + it.start, ly + 0.045, DOT_D, it.color) // exactly at the segment start, flipped or not
    const label = run(it.label, { fontSize: LABEL_PT, color: C.tx2 })
    const val = compact([run(String(it.value), { fontSize: VALUE_PT, bold: true, color: C.tx }), run(` · ${pct}`, { fontSize: PCT_PT, color: C.tx2 }), deltaRun(it.delta, { fontSize: 8 })])
    // boxes use the conservative width (never narrower than the real text); the layout uses the tighter legend estimate
    const consW = Math.max(textW(it.label, LABEL_PT), textW(String(it.value), VALUE_PT, true) + textW(` · ${pct}`, PCT_PT) + (it.delta ? textW(` +${Math.abs(it.delta)}`, 8, true) : 0)) + 0.1
    const tw = Math.max(it.w - DOT_BLOCK + 0.12, consW)
    if (it.flip) {
      const rx = x + it.start - 0.04 // right edge of both text rows (text sits left of the dot)
      addText(slide, [label], { x: rx - tw, y: ly, w: tw, h: 0.2, align: 'right', fontSize: LABEL_PT })
      addText(slide, val, { x: rx - tw, y: ly + 0.16, w: tw, h: 0.25, align: 'right', fontSize: VALUE_PT })
    } else {
      const tx = x + it.start + DOT_BLOCK
      addText(slide, [label], { x: tx, y: ly, w: tw, h: 0.2, fontSize: LABEL_PT })
      addText(slide, val, { x: tx, y: ly + 0.16, w: tw, h: 0.25, fontSize: VALUE_PT })
    }
  })
  let bottom = barY + h + (lay.belowLines ? BELOW_GAP + lay.belowLines * LEG_LINE : 0)
  if (lay.zero.length) {
    addText(slide, lay.zero.map((s) => `${s.label} 0`).join(' · '), { x, y: bottom, w, h: 0.2, fontSize: 8, color: C.tx2 })
    bottom += 0.28
  }
  return bottom
}
