import { describe, it, expect } from 'vitest'
import { coachOf, coachLabel, programsOfCoach, coachFromLabel, trainingOfCoach } from './coach.js'

describe('coach', () => {
  it("'tech' is Tech coach; anything else, including a missing value, is Agile coach", () => {
    expect(coachOf({ coach: 'tech' })).toBe('tech')
    expect(coachOf({ coach: 'agile' })).toBe('agile')
    expect(coachOf({})).toBe('agile')
    expect(coachOf(null)).toBe('agile')
    expect(coachOf({ coach: 'other' })).toBe('agile')
  })
  it('labels and filters programs', () => {
    const ps = [{ id: 'a', coach: 'tech' }, { id: 'b' }, { id: 'c', coach: 'agile' }]
    expect(programsOfCoach(ps, 'tech').map((p) => p.id)).toEqual(['a'])
    expect(programsOfCoach(ps, 'agile').map((p) => p.id)).toEqual(['b', 'c'])
    expect(coachLabel('tech')).toBe('Tech coach')
    expect(trainingOfCoach({ programs: ps, globalHolidays: [1] }, 'tech')).toEqual({ programs: [{ id: 'a', coach: 'tech' }], globalHolidays: [1] })
  })
  it('reads the Excel cell: names in any case, blank = agile, unknown = null', () => {
    expect(coachFromLabel('Tech coach')).toBe('tech')
    expect(coachFromLabel(' tech ')).toBe('tech')
    expect(coachFromLabel('AGILE COACH')).toBe('agile')
    expect(coachFromLabel('')).toBe('agile')
    expect(coachFromLabel(undefined)).toBe('agile')
    expect(coachFromLabel('other')).toBeNull()
  })
})
