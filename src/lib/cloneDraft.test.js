import { describe, it, expect } from 'vitest'
import { cloneDraft } from './cloneDraft.js'
import { validatePilotTeam } from './validators.js'

describe('cloneDraft', () => {
  it('keeps NaN, Date and null; copies deeply', () => {
    const src = { a: NaN, d: new Date(5), n: null, o: { x: [1] } }
    const c = cloneDraft(src)
    expect(Number.isNaN(c.a)).toBe(true)
    expect(c.d).toBeInstanceOf(Date)
    expect(c.o).not.toBe(src.o)
    expect(cloneDraft(undefined)).toBeNull()
  })
  it('NaN stage Total stays a validation error after two update clones', () => {
    const team = { id: 't', name: 'A', stages: [{ stage: 'X', totalSkills: NaN, committed: null, using: null }] }
    const twice = cloneDraft(cloneDraft(team))
    expect(validatePilotTeam(twice, []).stages[0].totalSkills).toBeTruthy()
  })
})
