import { describe, it, expect } from 'vitest'
import { segmentStarts, placeLegendRows, splitSegments } from './legendLayout.js'

describe('segmentStarts', () => {
  it('maps percentages to pixel starts with a fixed gap between segments', () => {
    // width 402, 3 segments, gap 2 -> 398 px of ink
    expect(segmentStarts([50, 25, 25], 402, 2)).toEqual([0, 201, 302.5])
  })
  it('skips nothing: zero-width segments still get a start (caller filters)', () => {
    expect(segmentStarts([100, 0], 100, 0)).toEqual([0, 100])
  })
  it('returns [] for no items or no width', () => {
    expect(segmentStarts([], 300, 2)).toEqual([])
    expect(segmentStarts([50, 50], 0, 2)).toEqual([0, 0])
  })
})

describe('placeLegendRows (the one legend standard: dot at the segment start, text to the right, else above the bar)', () => {
  const DOT = 14
  const box = (o, w) => (o.flip ? [o.x + DOT - w, o.x + DOT] : [o.x, o.x + w])
  it('puts every dot at its segment start, text to the right, below the bar, when everything fits', () => {
    const out = placeLegendRows([0, 300, 600], 900, [120, 120, 120], { dot: DOT, pad: 12 })
    expect(out.map((o) => o.x)).toEqual([0, 300, 600])
    expect(out.every((o) => o.row === 'below' && !o.flip)).toBe(true)
  })
  it('an item passing the bar end by no more than the overhang keeps the SAME direction (no flip)', () => {
    const out = placeLegendRows([0, 400, 840], 900, [120, 120, 120], { dot: DOT, pad: 12, overhang: 70 })
    expect(out[2]).toEqual({ x: 840, row: 'below', flip: false })
  })
  it('an item passing the bar end by more than the overhang is the only case that flips (text left of its dot)', () => {
    const out = placeLegendRows([0, 400, 840], 900, [120, 120, 120], { dot: DOT, pad: 12, overhang: 10 })
    expect(out[2]).toEqual({ x: 840, row: 'below', flip: true })
  })
  it('a flipped item that collides below moves above the bar', () => {
    const out = placeLegendRows([0, 700, 860], 900, [120, 200, 120], { dot: DOT, pad: 12 })
    expect(out[2].flip).toBe(true)
    expect(out[2].row).toBe('above')
  })
  it('an item colliding with the previous one goes above instead of to a second line below', () => {
    const out = placeLegendRows([0, 60, 840], 900, [120, 120, 120], { dot: DOT, pad: 12 })
    expect(out[0]).toEqual({ x: 0, row: 'below', flip: false })
    expect(out[1].row).toBe('above')
    expect(out[1].x).toBe(60)
    expect(out.some((o) => o.row === 'below2')).toBe(false)
  })
  it('never moves a dot away from its segment start, whatever the crowding', () => {
    const starts = [0, 10, 20, 30, 880]
    const out = placeLegendRows(starts, 900, [120, 120, 120, 120, 120], { dot: DOT, pad: 12 })
    expect(out.map((o) => o.x)).toEqual(starts)
  })
  it('items on the same row never overlap', () => {
    const w = [120, 120, 120, 120, 120, 120]
    const out = placeLegendRows([0, 40, 100, 250, 700, 860], 900, w, { dot: DOT, pad: 12 })
    out.forEach((a, i) => out.forEach((b, j) => {
      if (i >= j || a.row !== b.row) return
      const [a0, a1] = box(a, w[i]); const [b0, b1] = box(b, w[j])
      expect(a1 <= b0 || b1 <= a0).toBe(true)
    }))
  })
  it('the real overview numbers (46.5 / 22 / 22 / 9.4 %) keep all four items text-right on one row with a small overhang', () => {
    const W = 1200
    const starts = segmentStarts([46.5, 22, 22, 9.4], W, 2)
    const out = placeLegendRows(starts, W, [140, 100, 120, 110], { dot: 14, pad: 16, overhang: 24 })
    expect(out.every((o) => o.row === 'below' && !o.flip)).toBe(true)
  })
})

describe('splitSegments', () => {
  it('omits zero-value segments from the bar but keeps them (muted) for the legend', () => {
    const r = splitSegments([{ key: 'a', value: 5 }, { key: 'b', value: 0 }, { key: 'c', value: 15 }])
    expect(r.shown.map((s) => s.key)).toEqual(['a', 'c'])
    expect(r.shown.map((s) => s.pct)).toEqual([25, 75])
    expect(r.zero.map((s) => s.key)).toEqual(['b'])
  })
  it('all zero gives an empty bar', () => {
    expect(splitSegments([{ key: 'a', value: 0 }]).shown).toEqual([])
  })
})
