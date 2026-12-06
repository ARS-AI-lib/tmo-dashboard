import { describe, it, expect } from 'vitest'
import { adoptionPct, parseScore, avgNormalized, satisfactionLevel, heatBin } from './scores.js'

describe('scores', () => {
  it('adoptionPct', () => {
    expect(adoptionPct(0, 0)).toBe(null)
    expect(adoptionPct(7, 12)).toBeCloseTo(58.33, 1)
    expect(adoptionPct(4, 2)).toBe(100) // using > committed is allowed; shown capped at 100%
    expect(adoptionPct(2, 2)).toBe(100)
  })
  it('parseScore', () => {
    expect(parseScore('3.8/4.0')).toEqual({ score: 3.8, max: 4 })
    expect(parseScore(4.83)).toEqual({ score: 4.83, max: 5 })
    expect(parseScore('3.8')).toEqual({ score: 3.8, max: 4 })
    expect(parseScore('3.8/4')).toEqual({ score: 3.8, max: 4 })
    expect(parseScore('4.9 / 5')).toEqual({ score: 4.9, max: 5 })
    expect(parseScore('abc')).toBe(null)
    expect(parseScore('')).toBe(null)
    expect(parseScore(null)).toBe(null)
    expect(parseScore(undefined)).toBe(null)
    expect(parseScore(NaN)).toBe(null)
  })
  it('avgNormalized', () => {
    expect(avgNormalized([{ score: 4.83, max: 5 }, { score: 3.8, max: 4 }])).toBe(3.83)
    expect(avgNormalized([])).toBe(null)
    expect(avgNormalized(null)).toBe(null)
  })
  it('satisfactionLevel', () => {
    expect(satisfactionLevel({ score: 3.6, max: 4 })).toBe('good')
    expect(satisfactionLevel({ score: 3.5, max: 4 })).toBe('ok')
    expect(satisfactionLevel({ score: 3.1, max: 4 })).toBe('warn')
  })
  it('heatBin', () => {
    expect(heatBin(null)).toBe('na')
    expect(heatBin(0)).toBe('b0')
    expect(heatBin(33)).toBe('b1')
    expect(heatBin(34)).toBe('b2')
    expect(heatBin(66)).toBe('b2')
    expect(heatBin(67)).toBe('b3')
    expect(heatBin(99)).toBe('b3')
    expect(heatBin(100)).toBe('b4')
    expect(heatBin(120)).toBe('b4')
  })
})
