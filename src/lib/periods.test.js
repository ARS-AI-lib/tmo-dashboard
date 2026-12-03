import { describe, it, expect } from 'vitest'
import { periodRange, listPeriods, pickSnapshot } from './periods.js'

const bkk = (s) => new Date(s + '+07:00')

describe('periodRange', () => {
  it('quarter label', () => {
    expect(periodRange('quarter', new Date('2026-12-02')).label).toBe('Q4 2026')
  })
  it('week starts Monday Bangkok midnight', () => {
    const r = periodRange('week', new Date('2026-11-29T20:00:00Z'))
    expect(r.start.getTime()).toBe(bkk('2026-11-30T00:00:00').getTime())
    expect(r.end.getTime()).toBe(bkk('2026-12-07T00:00:00').getTime() - 1)
    expect(r.label).toBe('W49 2026')
  })
  it('month and year labels', () => {
    expect(periodRange('month', new Date('2026-11-15')).label).toBe('พ.ย. 2026')
    expect(periodRange('year', new Date('2026-11-15')).label).toBe('2026')
  })
  it('ISO week-year boundary', () => {
    expect(periodRange('week', new Date('2026-12-31T05:00:00Z')).label).toBe('W53 2026')
    expect(periodRange('week', new Date('2027-01-01T05:00:00Z')).label).toBe('W53 2026')
    expect(periodRange('week', new Date('2027-01-04T05:00:00Z')).label).toBe('W1 2027')
  })
  it('month boundaries at Bangkok midnight', () => {
    // 2026-11-30T17:00Z = Dec 1 00:00 Bangkok
    const dec = periodRange('month', new Date('2026-11-30T17:00:00Z'))
    expect(dec.label).toBe('ธ.ค. 2026')
    expect(dec.start.getTime()).toBe(bkk('2026-12-01T00:00:00').getTime())
    const nov = periodRange('month', new Date('2026-11-30T16:59:59Z'))
    expect(nov.label).toBe('พ.ย. 2026')
    expect(nov.end.getTime()).toBe(bkk('2026-12-01T00:00:00').getTime() - 1)
  })
})

describe('pickSnapshot / listPeriods', () => {
  it('returns null when none in range', () => {
    expect(pickSnapshot([{ takenAt: new Date('2026-10-05') }], periodRange('month', new Date('2026-11-15')))).toBe(null)
  })
  it('picks latest inside, supports Timestamp-like', () => {
    const a = { id: 'a', takenAt: new Date('2026-11-02') }
    const b = { id: 'b', takenAt: { toDate: () => new Date('2026-11-20') } }
    expect(pickSnapshot([a, b], periodRange('month', new Date('2026-11-15'))).id).toBe('b')
  })
  it('lists unique periods newest first', () => {
    const snaps = [
      { takenAt: new Date('2026-10-05') },
      { takenAt: new Date('2026-11-02') },
      { takenAt: new Date('2026-11-20') },
    ]
    const l = listPeriods('month', snaps)
    expect(l.map((p) => p.key)).toEqual(['2026-11', '2026-10'])
    expect(listPeriods('quarter', snaps).map((p) => p.key)).toEqual(['2026-Q4'])
    expect(l[0]).toHaveProperty('label')
  })
})
