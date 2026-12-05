import { describe, it, expect } from 'vitest'
import { satChip, ratioPct, SAT_WORD } from './satLabel.js'

describe('satChip', () => {
  it('maps score/max to the shared satisfaction level and Thai word', () => {
    expect(satChip(3.7, 4)).toEqual({ level: 'good', word: SAT_WORD.good })
    expect(satChip(3.3, 4)).toEqual({ level: 'ok', word: 'ดี' })
    expect(satChip(2.5, 4)).toEqual({ level: 'warn', word: 'ควรปรับ' })
  })
  it('returns null without a usable score or max', () => {
    expect(satChip(null, 4)).toBeNull()
    expect(satChip('x', 4)).toBeNull()
    expect(satChip(3, 0)).toBeNull()
  })
})

describe('ratioPct', () => {
  it('rounds to one decimal', () => {
    expect(ratioPct(1, 3)).toBe(33.3)
    expect(ratioPct(30, 40)).toBe(75)
  })
  it('null when whole is missing or zero', () => {
    expect(ratioPct(3, 0)).toBeNull()
    expect(ratioPct(null, 10)).toBeNull()
  })
})
