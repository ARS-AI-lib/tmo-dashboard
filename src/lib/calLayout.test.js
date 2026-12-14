import { describe, it, expect } from 'vitest'
import { bangkokMonthKey, calendarLayout, calendarColumns, CAL_MIN_PX, CAL_GAP_PX, CAL_MAX_COLS } from './calLayout.js'

describe('calendarLayout (Training schedule)', () => {
  const months = ['2026-11', '2026-12', '2027-01', '2027-02', '2027-03']
  it('uses the Bangkok date, not the machine time zone', () => {
    expect(bangkokMonthKey(new Date('2026-11-30T17:30:00Z'))).toBe('2026-12') // 1 Dec 00:30 in Bangkok
    expect(bangkokMonthKey(new Date('2026-11-30T16:59:00Z'))).toBe('2026-11')
  })
  it('current month in range -> highlighted month and today (same size as the others, no mode)', () => {
    expect(calendarLayout(months, new Date('2026-12-14T03:00:00Z'))).toEqual({ currentKey: '2026-12', todayDay: 14 })
  })
  it('current month outside the range -> nothing highlighted', () => {
    expect(calendarLayout(months, new Date('2027-06-01T03:00:00Z'))).toEqual({ currentKey: null, todayDay: null })
    expect(calendarLayout([], new Date('2027-06-01T03:00:00Z')).currentKey).toBe(null)
  })
})

describe('calendarColumns (container width -> columns, at most 3, same math as the CSS grid)', () => {
  const need = (n) => n * CAL_MIN_PX + (n - 1) * CAL_GAP_PX
  it('caps at 3 columns however wide', () => {
    expect(CAL_MAX_COLS).toBe(3)
    expect(calendarColumns(3000)).toBe(3)
    expect(calendarColumns(need(3))).toBe(3)
  })
  it('2 columns on medium, 1 on narrow', () => {
    expect(calendarColumns(need(3) - 1)).toBe(2)
    expect(calendarColumns(need(2))).toBe(2)
    expect(calendarColumns(need(2) - 1)).toBe(1)
    expect(calendarColumns(320)).toBe(1)
    expect(calendarColumns(0)).toBe(1)
  })
})
