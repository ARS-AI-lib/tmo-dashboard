import { describe, it, expect } from 'vitest'
import { segmentStarts, alignLegend } from './legendLayout.js'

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

describe('alignLegend', () => {
  it('keeps every label at its segment start when there is room', () => {
    expect(alignLegend([0, 200, 400], 600, 120)).toEqual([0, 200, 400])
  })
  it('pushes a label right when the previous one would overlap', () => {
    // second segment is narrow (starts at 50): label pushed to 120
    expect(alignLegend([0, 50, 400], 700, 120)).toEqual([0, 120, 400])
  })
  it('pulls trailing labels left so the last one ends at the bar end', () => {
    // last segment starts at 560 of 600 -> clamp to 480, the one before keeps clear
    expect(alignLegend([0, 300, 560], 600, 120)).toEqual([0, 300, 480])
    expect(alignLegend([0, 420, 560], 600, 120)).toEqual([0, 360, 480])
  })
  it('never returns a negative position or overlaps when space is exactly enough', () => {
    const out = alignLegend([0, 10, 20, 30], 480, 120)
    expect(out).toEqual([0, 120, 240, 360])
  })
  it('reports null when the labels cannot fit at all (caller falls back to wrapped legend)', () => {
    expect(alignLegend([0, 10, 20, 30], 400, 120)).toBeNull()
  })
})
