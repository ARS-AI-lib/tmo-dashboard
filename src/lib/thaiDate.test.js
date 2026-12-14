import { describe, it, expect } from 'vitest'
import { thaiShort, thaiMonthYear, thaiMonthFullBE, thaiMonthShortBE, thaiShortBE, thaiShortBE2, weekdayText, thaiWeekdayShort } from './thaiDate.js'

describe('thaiDate', () => {
  it('formats', () => {
    expect(thaiShort('2026-11-30')).toBe('30 พ.ย. 2026')
    expect(thaiMonthYear('2026-08-15')).toBe('ส.ค. 2026')
    expect(thaiMonthFullBE('2026-11')).toBe('พฤศจิกายน 2569')
    expect(thaiMonthShortBE('2026-12')).toBe('ธ.ค. 69')
    expect(thaiShortBE('2027-03-08')).toBe('8 มี.ค. 2570')
    expect(thaiShort('')).toBe('')
    expect(thaiShort('x')).toBe('')
  })
  it('weekdayText', () => {
    expect(weekdayText([1, 2, 3])).toBe('จันทร์ถึงพุธ')
    expect(weekdayText([1, 3, 5])).toBe('จันทร์ พุธ ศุกร์')
    expect(weekdayText([2])).toBe('อังคาร')
    expect(weekdayText([])).toBe('')
  })
  it('thaiWeekdayShort', () => {
    expect(thaiWeekdayShort('2026-11-30')).toBe('จ.')
    expect(thaiWeekdayShort('2026-12-04')).toBe('ศ.')
    expect(thaiWeekdayShort('2026-12-06')).toBe('อา.')
    expect(thaiWeekdayShort('2026-12-03')).toBe('พฤ.')
    expect(thaiWeekdayShort('')).toBe('')
    expect(thaiWeekdayShort('2026-02-30')).toBe('')
  })
})

describe('thaiShortBE2', () => {
  it('formats day, short month and 2-digit Buddhist year', () => {
    expect(thaiShortBE2('2026-10-07')).toBe('7 ต.ค. 69')
    expect(thaiShortBE2('2027-03-08')).toBe('8 มี.ค. 70')
    expect(thaiShortBE2('2026-10')).toBe('')
    expect(thaiShortBE2('')).toBe('')
  })
})
