import { describe, it, expect } from 'vitest'
import { downloadsVM, NO_AREA } from './downloadsVM.js'

const it3 = (name, count, area) => ({ name, count, area })

describe('downloadsVM', () => {
  it('empty / missing data', () => {
    expect(downloadsVM(null)).toEqual({ total: 0, top3: [], areas: [], otherAreasCount: 0 })
  })
  it('top3 overall regardless of area, ties by name', () => {
    const r = downloadsVM({ items: [it3('B', 10, 'X'), it3('A', 10, 'Y'), it3('C', 30, 'X'), it3('D', 5, 'Z')] })
    expect(r.total).toBe(55)
    expect(r.top3).toEqual([{ name: 'C', area: 'X', count: 30 }, { name: 'A', area: 'Y', count: 10 }, { name: 'B', area: 'X', count: 10 }])
  })
  it('groups by area with total, share, top item and item count', () => {
    const r = downloadsVM({ items: [it3('a1', 10, 'Dev'), it3('a2', 30, ' Dev '), it3('b1', 60, 'QA')] })
    expect(r.areas).toEqual([
      { area: 'QA', total: 60, share: 60, top: { name: 'b1', count: 60 }, count: 1 },
      { area: 'Dev', total: 40, share: 40, top: { name: 'a2', count: 30 }, count: 2 },
    ])
  })
  it('blank or missing area goes to ไม่ระบุ Area', () => {
    const r = downloadsVM({ items: [{ name: 'x', count: 3 }, it3('y', 2, '  ')] })
    expect(r.areas).toEqual([{ area: NO_AREA, total: 5, share: 100, top: { name: 'x', count: 3 }, count: 2 }])
    expect(r.top3[0].area).toBe('')
  })
  it('top 5 areas, ties by name, counts the rest', () => {
    const items = ['F', 'E', 'D', 'C', 'B', 'A', 'G'].map((a, i) => it3(`n${a}`, i < 2 ? 50 : 10, a))
    const r = downloadsVM({ items })
    expect(r.areas.map((a) => a.area)).toEqual(['E', 'F', 'A', 'B', 'C'])
    expect(r.otherAreasCount).toBe(2)
  })
  it('all zero: shares 0, no NaN; ignores invalid counts', () => {
    const r = downloadsVM({ items: [it3('a', 0, 'X'), it3('b', 0, 'Y'), it3('c', null, 'Z'), it3('d', -1, 'Z')] })
    expect(r.total).toBe(0)
    expect(r.areas.map((a) => a.share)).toEqual([0, 0])
    expect(r.top3.map((t) => t.name)).toEqual(['a', 'b'])
  })
})
