import { describe, it, expect } from 'vitest'
import { segmentStarts, placeLegend, splitSegments } from './legendLayout.js'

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

describe('placeLegend (dot pinned at segment start)', () => {
  const DOT = 14
  it('puts every dot at its segment start when labels fit to the right', () => {
    const out = placeLegend([0, 300, 600], 900, [120, 120, 120], { dot: DOT, pad: 12 })
    expect(out.map((o) => o.x)).toEqual([0, 300, 600])
    expect(out.every((o) => o.line === 0 && !o.flip)).toBe(true)
  })
  it('last narrow segment keeps its dot at the start; text extends leftward', () => {
    const out = placeLegend([0, 400, 840], 900, [120, 120, 120], { dot: DOT, pad: 12 })
    expect(out[2]).toEqual({ x: 840, line: 0, flip: true })
  })
  it('a label that cannot sit on line 0 goes to a second line, still starting at its segment start', () => {
    const out = placeLegend([0, 60, 840], 900, [120, 120, 120], { dot: DOT, pad: 12 })
    expect(out[0]).toEqual({ x: 0, line: 0, flip: false })
    expect(out[1]).toEqual({ x: 60, line: 1, flip: false })
    expect(out[2].x).toBe(840)
  })
  it('never moves a dot away from its segment start, whatever the crowding', () => {
    const starts = [0, 10, 20, 30, 880]
    const out = placeLegend(starts, 900, [120, 120, 120, 120, 120], { dot: DOT, pad: 12 })
    expect(out.map((o) => o.x)).toEqual(starts)
    expect(new Set(out.map((o) => o.line)).size).toBeGreaterThan(1)
  })
  it('labels on the same line never overlap', () => {
    const w = [120, 120, 120, 120]
    const out = placeLegend([0, 100, 250, 700], 900, w, { dot: DOT, pad: 12 })
    const box = (o, i) => (o.flip ? [o.x + DOT - w[i], o.x + DOT] : [o.x, o.x + w[i]])
    out.forEach((a, i) => out.forEach((b, j) => {
      if (i >= j || a.line !== b.line) return
      const [a0, a1] = box(a, i); const [b0, b1] = box(b, j)
      expect(a1 <= b0 || b1 <= a0).toBe(true)
    }))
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
