import { describe, expect, it } from 'vitest'
import { DOT_BLOCK, DOT_D, LEG_PAD, SEG_GAP, drawSegmentBar, layoutSegmentBar, legendItemWidth } from './segmentBar.js'
import { segmentStarts } from '../lib/legendLayout.js'

const seg = (key, value, label = key) => ({ key, label, value, color: '112233' })
const STATUS = [seg('ru', 60, 'Ready to Use'), seg('pilot', 30, 'Pilot'), seg('ip', 34, 'In Progress'), seg('td', 20, 'To Do')]

describe('layoutSegmentBar (legend dot sits at the start of its own segment)', () => {
  it('every dot is pinned at the segment start x', () => {
    const lay = layoutSegmentBar(STATUS, 9)
    const starts = segmentStarts(lay.items.map((i) => i.pct), 9, SEG_GAP)
    lay.items.forEach((it, i) => expect(it.start).toBeCloseTo(starts[i], 6))
    expect(lay.items[0].start).toBe(0)
    expect(lay.items.every((it) => !it.flip)).toBe(true)
    expect(lay.lines).toBe(1)
  })
  it('flips to the left of the dot (or is right-aligned to the bar end) when the label would pass the bar end, never leaving the bar', () => {
    const lay = layoutSegmentBar([seg('a', 90, 'Released'), seg('b', 6, 'Developing'), seg('c', 4, 'Upcoming')], 3)
    const last = lay.items[2]
    expect(last.flip || last.shift).toBe(true)
    if (last.flip) expect(last.left).toBeCloseTo(last.start + DOT_BLOCK - last.w, 6)
    for (const it of lay.items) {
      expect(it.left).toBeGreaterThanOrEqual(-1e-9)
      if (!it.flip) expect(it.left + it.w).toBeLessThanOrEqual(3 + 1e-9)
    }
  })
  it('staggers to a second line when two labels would collide', () => {
    const lay = layoutSegmentBar([seg('a', 50, 'Released'), seg('b', 2, 'Developing'), seg('c', 2, 'Upcoming'), seg('d', 46, 'Other')], 6)
    expect(lay.lines).toBeGreaterThan(1)
    // items on the same line never overlap (with the pad between them)
    for (let l = 0; l < lay.lines; l++) {
      const row = lay.items.filter((i) => i.line === l).sort((a, b) => a.left - b.left)
      row.forEach((it, i) => { if (i) expect(it.left).toBeGreaterThanOrEqual(row[i - 1].left + row[i - 1].w + LEG_PAD - 1e-9) })
    }
  })
  it('zero segments are left out of the bar and reported separately', () => {
    const lay = layoutSegmentBar([seg('a', 5, 'A'), seg('b', 0, 'B'), seg('c', 5, 'C')], 5)
    expect(lay.items.map((i) => i.key)).toEqual(['a', 'c'])
    expect(lay.zero.map((z) => z.key)).toEqual(['b'])
  })
  it('an all-zero bar draws nothing', () => {
    expect(layoutSegmentBar([seg('a', 0), seg('b', 0)], 5).items).toEqual([])
  })
  it('item width grows with the label and the value text', () => {
    const base = { label: 'X', value: 1, pct: 10 }
    expect(legendItemWidth({ ...base, label: 'Ready to Use today' })).toBeGreaterThan(legendItemWidth(base))
    expect(legendItemWidth({ ...base, value: 123456 })).toBeGreaterThan(legendItemWidth(base))
  })
})

describe('last item that would overhang the bar end', () => {
  it('is right-aligned to the bar end on the same line when that does not collide (no flip, no second line)', () => {
    const lay = layoutSegmentBar([seg('a', 60, 'Ready to Use'), seg('b', 25, 'Pilot'), seg('c', 15, 'To Do')], 6)
    const last = lay.items[2]
    expect(last.line).toBe(0)
    expect(last.flip).toBe(false)
    if (last.start + last.w > 6) { expect(last.shift).toBe(true); expect(last.left + last.w).toBeCloseTo(6, 6) }
    expect(lay.items.every((i) => i.left >= 0 && i.left + i.w <= 6 + 1e-9)).toBe(true)
  })
})

describe('legend never wraps when it can fit on one line', () => {
  const real = (w) => layoutSegmentBar([seg('ru', 177, 'Ready to Use'), seg('pilot', 84, 'Pilot'), seg('ip', 84, 'In Progress'), seg('td', 36, 'To Do')], w)
  it('real overview numbers (177/84/84/36) place all four items on ONE line at the usual widths', () => {
    for (const w of [5.7, 5.99, 6.2]) {
      const lay = real(w)
      expect(lay.lines).toBe(1)
      expect(lay.items.every((i) => !i.flip)).toBe(true)
      expect(lay.items.every((i) => i.left >= 0 && i.left + i.w <= w + 1e-9)).toBe(true)
      expect(lay.items.map((i) => i.pct.toFixed(1))).toEqual(['46.5', '22.0', '22.0', '9.4'])
    }
  })
  it('an overhanging last item is nudged left by at most 0.35in, never flipped', () => {
    const lay = real(5.99)
    for (const it of lay.items) expect(it.start - it.left).toBeLessThanOrEqual(0.35 + 1e-9)
  })
  it('when nudging cannot make room, flip/stagger is the last resort and nothing leaves the bar', () => {
    const lay = layoutSegmentBar([seg('a', 95, 'Released'), seg('b', 3, 'Developing items'), seg('c', 2, 'Upcoming items')], 3)
    expect(lay.items.some((i) => i.flip || i.line > 0)).toBe(true)
    expect(lay.items.every((i) => i.left >= -1e-9)).toBe(true)
  })
})

describe('drawSegmentBar', () => {
  const fake = () => {
    const calls = []
    const slide = { addShape: (t, o) => calls.push({ kind: 'shape', t, o }), addText: (r, o) => calls.push({ kind: 'text', r, o }), addNotes: () => {} }
    const pptx = { ShapeType: { rect: 'rect', roundRect: 'roundRect', ellipse: 'ellipse' } }
    return { calls, slide, pptx }
  }
  it('puts each colour dot at x0 + segment start (unflipped) and keeps the bar inside its width', () => {
    const { calls, slide, pptx } = fake()
    const bottom = drawSegmentBar(slide, pptx, { x: 1, y: 2, w: 9, h: 0.16, segments: STATUS })
    const lay = layoutSegmentBar(STATUS, 9)
    const dots = calls.filter((c) => c.t === 'ellipse')
    expect(dots.length).toBe(4)
    dots.forEach((d, i) => {
      if (!lay.items[i].flip) expect(d.o.x).toBeCloseTo(1 + lay.items[i].start, 6)
      expect(d.o.w).toBe(DOT_D)
    })
    const bars = calls.filter((c) => (c.t === 'rect' || c.t === 'roundRect') && c.o.h === 0.16)
    for (const b of bars) { expect(b.o.x).toBeGreaterThanOrEqual(1 - 1e-9); expect(b.o.x + b.o.w).toBeLessThanOrEqual(10 + 1e-9) }
    expect(bottom).toBeGreaterThan(2.16)
  })
})
