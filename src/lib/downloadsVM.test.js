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

describe('downloadsVM rating', () => {
  const items = [{ name: 'a', count: 5, area: 'X', rating: { avg: 4.5, n: 12 } }, { name: 'b', count: 3, area: 'Y', rating: null }]
  it('carries ratings to top3, area best and overall', () => {
    const r = downloadsVM({ rating: { avg: 4.3, n: 37 }, items })
    expect(r.rating).toEqual({ avg: 4.3, n: 37 })
    expect(r.top3.map((d) => d.ratingText)).toEqual(['★ 4.5 (12)', 'ยังไม่มีคะแนน'])
    expect(r.areas[0].top.ratingText).toBe('★ 4.5 (12)')
    expect(r.ratingText).toBe('★ 4.3 จาก 37 คะแนน')
  })
  it('shows nothing for data without ratings (old snapshot, hand-entered)', () => {
    const r = downloadsVM({ items: [{ name: 'a', count: 5 }] })
    expect(r.ratingText).toBeUndefined()
    expect(r.top3[0].ratingText).toBeUndefined()
  })
})

describe('downloadsVM splitTalent', () => {
  const data = { items: [
    { name: 'a', count: 30, area: 'Talent', talent: true, workArea: 'QA' },
    { name: 'b', count: 10, area: 'Talent', talent: true, workArea: '' },
    { name: 'c', count: 60, area: 'Dev' },
  ] }
  it('ranks by work area and reports the Talent share separately', () => {
    const r = downloadsVM(data, { splitTalent: true })
    expect(r.areas.map((a) => [a.area, a.total])).toEqual([['Dev', 60], ['QA', 30], ['ไม่ระบุ Area', 10]])
    expect(r.talent).toEqual({ total: 40, share: 40 })
    expect(r.top3[1]).toMatchObject({ area: 'QA', talent: true })
  })
  it('is unchanged without the option', () => {
    const r = downloadsVM(data)
    expect(r.areas.map((a) => a.area)).toEqual(['Dev', 'Talent'])
    expect(r).not.toHaveProperty('talent')
  })
})

describe('downloadsVM external items', () => {
  const data = { items: [
    { name: 'ext', count: 50, area: 'Ops', external: true },
    { name: 'a', count: 30, area: 'QA' },
    { name: 'b', count: 20, area: 'Dev' },
  ] }
  it('keeps them in the total but out of Top 3 and the area ranking', () => {
    const r = downloadsVM(data)
    expect(r.total).toBe(100)
    expect(r.top3.map((d) => d.name)).toEqual(['a', 'b'])
    expect(r.areas.map((a) => [a.area, a.share])).toEqual([['QA', 60], ['Dev', 40]])
    expect(r.externalTotal).toBe(50)
  })
})
