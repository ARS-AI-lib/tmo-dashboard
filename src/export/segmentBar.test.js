import { describe, expect, it } from 'vitest'
import { LEG_OVERHANG, DOT_BLOCK, DOT_D, LEG_LINE, SEG_GAP, drawSegmentBar, layoutSegmentBar, legendItemWidth, segmentBlockHeight } from './segmentBar.js'
import { segmentStarts } from '../lib/legendLayout.js'

const seg = (key, value, label = key) => ({ key, label, value, color: '112233' })
const STATUS = [seg('ru', 60, 'Ready to Use'), seg('pilot', 30, 'Pilot'), seg('ip', 34, 'In Progress'), seg('td', 20, 'To Do')]
const real = (w) => layoutSegmentBar([seg('ru', 177, 'Ready to Use'), seg('pilot', 84, 'Pilot'), seg('ip', 84, 'In Progress'), seg('td', 36, 'To Do')], w)

describe('layoutSegmentBar (placeLegendRows: dot at the segment start, never moved)', () => {
  it('every dot is pinned at the segment start x and the legend sits below the bar on one row', () => {
    const lay = layoutSegmentBar(STATUS, 9)
    const starts = segmentStarts(lay.items.map((i) => i.pct), 9, SEG_GAP)
    lay.items.forEach((it, i) => expect(it.start).toBeCloseTo(starts[i], 6))
    expect(lay.items[0].start).toBe(0)
    expect(lay.items.every((it) => it.row === 'below' && !it.flip)).toBe(true)
    expect(lay.aboveLines).toBe(0)
    expect(lay.belowLines).toBe(1)
  })
  it('real overview numbers 177/84/84/36: all four on ONE row at bar widths 5.7 to 6.4, text right of the dot, none flipped, none above', () => {
    for (const w of [5.7, 5.99, 6.2, 6.4]) {
      const lay = real(w)
      expect(lay.items.map((i) => i.pct.toFixed(1))).toEqual(['46.5', '22.0', '22.0', '9.4'])
      expect(lay.items.every((i) => i.row === 'below' && !i.flip)).toBe(true)
      expect(lay.aboveLines).toBe(0)
      expect(lay.belowLines).toBe(1)
      const starts = segmentStarts(lay.items.map((i) => i.pct), w, SEG_GAP)
      lay.items.forEach((it, i) => expect(it.start).toBeCloseTo(starts[i], 6))
      // an item may pass the bar end, but only into the gutter (LEG_OVERHANG)
      for (const it of lay.items) expect(it.left + it.w).toBeLessThanOrEqual(w + LEG_OVERHANG + 1e-9)
    }
  })
  it('a flipped item keeps its dot at the segment start and its text left of it, inside the bar', () => {
    const lay = layoutSegmentBar([seg('a', 90, 'Released'), seg('b', 6, 'Developing'), seg('c', 4, 'Upcoming')], 4)
    const f = lay.items.filter((i) => i.flip)
    expect(f.length).toBeGreaterThan(0)
    for (const it of f) expect(it.left).toBeCloseTo(it.start + DOT_BLOCK - it.w, 6)
    for (const it of lay.items) expect(it.left).toBeGreaterThanOrEqual(-1e-9)
  })
  it('puts an item ABOVE the bar when the row below is taken', () => {
    const lay = layoutSegmentBar([seg('a', 50, 'Released'), seg('b', 2, 'Developing'), seg('c', 2, 'Upcoming'), seg('d', 46, 'Other')], 6)
    expect(lay.items.some((i) => i.row === 'above')).toBe(true)
    expect(lay.aboveLines).toBeGreaterThanOrEqual(1)
    for (const row of ['below', 'above']) {
      const r = lay.items.filter((i) => i.row === row).sort((a, b) => a.left - b.left)
      r.forEach((it, i) => { if (i) expect(it.left).toBeGreaterThanOrEqual(r[i - 1].left + r[i - 1].w - 1e-9) })
    }
  })
  it('zero segments are left out of the bar and reported separately; an all-zero bar draws nothing', () => {
    const lay = layoutSegmentBar([seg('a', 5, 'A'), seg('b', 0, 'B'), seg('c', 5, 'C')], 5)
    expect(lay.items.map((i) => i.key)).toEqual(['a', 'c'])
    expect(lay.zero.map((z) => z.key)).toEqual(['b'])
    expect(layoutSegmentBar([seg('a', 0), seg('b', 0)], 5).items).toEqual([])
  })
  it('item width grows with the label and the value text', () => {
    const base = { label: 'X', value: 1, pct: 10 }
    expect(legendItemWidth({ ...base, label: 'Ready to Use today' })).toBeGreaterThan(legendItemWidth(base))
    expect(legendItemWidth({ ...base, value: 123456 })).toBeGreaterThan(legendItemWidth(base))
  })
})

describe('drawSegmentBar', () => {
  const fake = () => {
    const calls = []
    const slide = { addShape: (t, o) => calls.push({ kind: 'shape', t, o }), addText: (r, o) => calls.push({ kind: 'text', r, o }), addNotes: () => {} }
    const pptx = { ShapeType: { rect: 'rect', roundRect: 'roundRect', ellipse: 'ellipse' } }
    return { calls, slide, pptx }
  }
  it('dots sit exactly at x0 + segment start (also when the text is flipped) and the bar stays inside its width', () => {
    const { calls, slide, pptx } = fake()
    const bottom = drawSegmentBar(slide, pptx, { x: 1, y: 2, w: 9, h: 0.16, segments: STATUS })
    const lay = layoutSegmentBar(STATUS, 9)
    const dots = calls.filter((c) => c.t === 'ellipse')
    expect(dots.length).toBe(4)
    dots.forEach((d, i) => {
      expect(d.o.x).toBeCloseTo(1 + lay.items[i].start, 6)
      expect(d.o.w).toBe(DOT_D)
    })
    const bars = calls.filter((c) => (c.t === 'rect' || c.t === 'roundRect') && c.o.h === 0.16)
    for (const b of bars) { expect(b.o.x).toBeGreaterThanOrEqual(1 - 1e-9); expect(b.o.x + b.o.w).toBeLessThanOrEqual(10 + 1e-9) }
    expect(bottom).toBeGreaterThan(2.16)
    expect(bottom).toBeCloseTo(2 + segmentBlockHeight(lay, 0.16), 6)
  })
  it('an above row is drawn above the bar: the block grows upward from y and the bar moves down', () => {
    const { calls, slide, pptx } = fake()
    const segs = [seg('a', 50, 'Released'), seg('b', 2, 'Developing'), seg('c', 2, 'Upcoming'), seg('d', 46, 'Other')]
    drawSegmentBar(slide, pptx, { x: 0, y: 2, w: 6, h: 0.16, segments: segs })
    const bar = calls.find((c) => c.t === 'roundRect' && c.o.h === 0.16)
    expect(bar.o.y).toBeGreaterThan(2 + LEG_LINE - 1e-9)
  })
})
