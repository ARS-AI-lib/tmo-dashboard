import { describe, it, expect } from 'vitest'
import { contributionVM, isContributionStage, CONTRIB_STAGES } from './contribution.js'

describe('contributionVM', () => {
  it('sums per team and per stage; null/negative count as 0; teams sorted by order', () => {
    const vm = contributionVM({ teams: [
      { id: 'b', name: 'B', order: 1, totals: { Initiation: 2, Test: null } },
      { id: 'a', name: 'A', order: 0, totals: { Development: 39, Design: 12, Deployment: -1 } },
      { id: 'c', name: 'C', order: 2, totals: {} },
    ] })
    expect(vm.stages).toEqual(CONTRIB_STAGES)
    expect(vm.teams.map((t) => [t.name, t.total])).toEqual([['A', 51], ['B', 2], ['C', 0]])
    expect(vm.stageTotals).toMatchObject({ Initiation: 2, Design: 12, Development: 39, Test: 0, Deployment: 0 })
    expect(vm.total).toBe(53)
    expect(vm.teamCount).toBe(2)
  })
  it('empty or missing data', () => {
    expect(contributionVM(null)).toMatchObject({ teams: [], total: 0, teamCount: 0 })
  })
  it('recognises the old Contribution stage name', () => {
    expect(isContributionStage(' Contribution ')).toBe(true)
    expect(isContributionStage('Deployment')).toBe(false)
  })
})
