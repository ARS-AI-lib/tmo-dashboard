import { describe, it, expect } from 'vitest'
import { bangkokMonthKey, calendarLayout } from './calLayout.js'

describe('calendarLayout (Training schedule)', () => {
  const months = ['2026-11', '2026-12', '2027-01', '2027-02', '2027-03']
  it('uses the Bangkok date, not the machine time zone', () => {
    expect(bangkokMonthKey(new Date('2026-11-30T17:30:00Z'))).toBe('2026-12') // 1 Dec 00:30 in Bangkok
    expect(bangkokMonthKey(new Date('2026-11-30T16:59:00Z'))).toBe('2026-11')
  })
  it('current month in range -> focus layout with that month and today', () => {
    expect(calendarLayout(months, new Date('2026-12-14T03:00:00Z'))).toEqual({ mode: 'focus', currentKey: '2026-12', todayDay: 14 })
  })
  it('current month outside the range -> uniform layout, nothing highlighted', () => {
    expect(calendarLayout(months, new Date('2027-06-01T03:00:00Z'))).toEqual({ mode: 'uniform', currentKey: null, todayDay: null })
    expect(calendarLayout([], new Date('2027-06-01T03:00:00Z')).mode).toBe('uniform')
  })
})
