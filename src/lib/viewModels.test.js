import { describe, it, expect } from 'vitest'
import { overviewVM, pilotVM, pilotCommon } from './viewModels.js'
import { SAMPLE } from '../import/template.js'

const ai = {
  agents: 79, skills: 278, processes: 58, total: 357,
  status: { ru: 152, pilot: 63, ip: 107, td: 35 },
  stages: [
    { phase: 'POST DEV', stage: 'Deployment', sampleProcess: 'Runbook', ru: 2, pilot: 0 },
    { phase: 'DISCOVERY', stage: 'Initiation', sampleProcess: 'Research', ru: 0, pilot: 1 },
    { phase: 'DEVELOPMENT', stage: 'Test', sampleProcess: 'Test Case', ru: 11, pilot: 10 },
  ],
}

describe('overviewVM', () => {
  it('computes kpis and status percentages', () => {
    const vm = overviewVM(ai, null)
    expect(vm.kpis).toEqual({
      agents: 79, skills: 278, processes: 58, pilotUpPct: 60, pilotUpCount: 215, total: 357,
      readyAgents: null, readySkills: null, totalProcesses: null, coveragePct: null, inProgress: 107, todo: 35,
    })
    expect(vm.statusBar.map((s) => s.pct)).toEqual([42.6, 17.6, 30, 9.8])
    expect(vm.statusBar.map((s) => s.key)).toEqual(['ru', 'pilot', 'ip', 'td'])
  })
  it('groups phases in order', () => {
    expect(overviewVM(ai, null).phases.map((p) => p.phase)).toEqual(['DISCOVERY', 'DEVELOPMENT', 'POST DEV'])
  })
  it('per-type Ready, SDLC coverage % and the In Progress / To Do pipeline (new summary fields)', () => {
    const vm = overviewVM({ ...ai, readyAgents: 12, readySkills: 30, processes: 40, totalProcesses: 57 }, null)
    expect(vm.kpis).toMatchObject({ readyAgents: 12, readySkills: 30, processes: 40, totalProcesses: 57, coveragePct: 70 })
    expect(overviewVM({ ...ai, totalProcesses: 0 }, null).kpis.coveragePct).toBeNull()
  })
  it('top 5 downloads sorted desc with bar pct relative to max', () => {
    const items = [['a', 10], ['b', 312], ['c', 5], ['d', 100], ['e', 50], ['f', 1]].map(([name, count]) => ({ name, count }))
    const vm = overviewVM(ai, { items })
    expect(vm.downloads.top.map((t) => t.name)).toEqual(['b', 'd', 'e', 'a', 'c'])
    expect(vm.downloads.top[0].pct).toBe(100)
    expect(vm.downloads.top[1].pct).toBeCloseTo(32.05, 1)
    expect(vm.downloads.total).toBe(478)
  })
  it('is safe on null inputs', () => {
    const vm = overviewVM(null, null)
    expect(vm.kpis.total).toBe(0)
    expect(vm.kpis.pilotUpPct).toBe(0)
    expect(vm.phases).toEqual([])
    expect(vm.downloads).toEqual({ total: 0, top: [] })
    expect(vm.statusBar.every((s) => s.pct === 0)).toBe(true)
  })
})

describe('pilotVM', () => {
  const pilot = SAMPLE.pilot
  const vm = pilotVM(pilot)
  const cell = (stage, name) => {
    const i = pilot.teams.findIndex((t) => t.name === name)
    return vm.heat.find((r) => r.stage === stage).cells[i]
  }
  it('totals are sum using / sum committed', () => {
    const va = vm.totals[0]
    expect(va.using).toBe(8)
    expect(va.committed).toBe(14)
    expect(va.pct).toBeCloseTo(57.14, 1)
  })
  it('committed 0 or missing -> na', () => {
    expect(cell('Initiation', 'VA').bin).toBe('na')
    expect(cell('Initiation', 'VA').pct).toBeNull()
    expect(cell('Test', 'OpenAPI').pct).toBe(0)
    expect(cell('Test', 'OpenAPI').bin).toBe('b0')
    expect(vm.heat.some((r) => r.stage === 'Contribution')).toBe(false) // moved to its own section
  })
  it('summary: emptyStage, leader, watch', () => {
    expect(vm.summary.emptyStage).toEqual({ stage: 'Initiation' })
    expect(vm.summary.leader.name).toBe('SME')
    expect(vm.summary.watch.name).toBe('Next')
  })
  it('team rows', () => {
    expect(vm.teams[1].maturityUp).toBe(true)
    expect(vm.teams[0].maturityUp).toBe(false)
    expect(vm.teams[4].actual).toEqual({ pct: 13, used: 2, total: 15, delta: null })
    expect(vm.teams[3].satisfaction.level).toBe('good')
    expect(vm.teams[2].satisfaction.level).toBe('ok')
    // computed from the stage rows: Actual = sum Using / sum Committed, Package = sum Committed / sum Total skills
    expect(vm.teams[0].actual).toEqual({ pct: 57, used: 8, total: 14, delta: null })
    expect(vm.teams.map((t) => t.packagePct)).toEqual([23, 40, 88, 65, 29])
    expect(vm.teams[0].packageCounts).toEqual({ committed: expect.any(Number), total: expect.any(Number) })
    expect(Math.round((vm.teams[0].packageCounts.committed / vm.teams[0].packageCounts.total) * 100)).toBe(23)
  })
  it('without prev: no isNew, no deltas', () => {
    expect(vm.teams.every((t) => !t.isNew)).toBe(true)
    expect(vm.heat.every((r) => r.cells.every((c) => c.delta === null))).toBe(true)
  })
  it('compare: new team flagged, deltas only when both sides exist', () => {
    const prev = JSON.parse(JSON.stringify(pilot))
    prev.teams = prev.teams.filter((t) => t.name !== 'Next')
    prev.teams[1].stages.find((s) => s.stage === 'Design (HLD, requirement)').using = 0
    const c = pilotVM(pilot, prev)
    expect(c.teams[4].isNew).toBe(true)
    expect(c.teams[4].packageDelta).toBeNull()
    expect(c.teams[1].packageDelta).toBe(0) // the committed counts did not change between the two reports
    expect(c.teams[1].actual.delta).toBe(8) // the previous report had Design using 0, so its computed Actual adoption is lower (points)
    const i = 1
    expect(c.heat.find((r) => r.stage === 'Design (HLD, requirement)').cells[i].delta).toBeCloseTo(33.33, 1)
    expect(c.heat.find((r) => r.stage === 'Development').cells[4].delta).toBeNull()
    // stage missing in prev for team -> no delta
    expect(c.heat.find((r) => r.stage === 'Deployment').cells[i].delta).toBeNull()
  })
  it('null pilot is safe', () => {
    const e = pilotVM(null)
    expect(e.teams).toEqual([])
    expect(e.summary).toEqual({ leader: null, emptyStage: null, watch: null })
  })
  it('using null with committed>0: na/no-data, excluded from totals; committed null excluded too', () => {
    const p = JSON.parse(JSON.stringify(pilot))
    const va = p.teams[0]
    va.stages.find((s) => s.stage === 'Development').using = null // committed 10
    va.stages.find((s) => s.stage === 'Discovery').committed = null // using 2
    const e = pilotVM(p)
    const dev = e.heat.find((r) => r.stage === 'Development').cells[0]
    expect(dev.pct).toBeNull()
    expect(dev.bin).toBe('na')
    expect(dev.reason).toBe('no-data')
    const disc = e.heat.find((r) => r.stage === 'Discovery').cells[0]
    expect(disc.bin).toBe('na')
    expect(disc.reason).toBe('no-commit')
    // remaining VA cells: Design 2/2 only (Initiation/Test committed 0)
    expect(e.totals[0].committed).toBe(2)
    expect(e.totals[0].using).toBe(2)
    expect(e.heat.find((r) => r.stage === 'Test').cells[0].reason).toBe('no-commit')
    expect(vm.heat.find((r) => r.stage === 'Design (HLD, requirement)').cells[0].reason).toBeNull()
  })
})

describe('pilotCommon (summary line under the Pilot title)', () => {
  it('reads the common counts and the Bangkok date of the last update', () => {
    // 2026-12-13 18:30 UTC = 14 Dec 01:30 in Bangkok
    const at = new Date('2026-12-13T18:30:00Z')
    expect(pilotCommon({ teams: [{ actualAdoption: { used: 3, total: 12 } }, { actualAdoption: null }, { actualAdoption: { used: 1, total: 0 } }], updatedAt: { toDate: () => at } })).toEqual({ total: 12, teams: 2, asOf: '14 ธ.ค. 2026' })
    expect(pilotCommon({ updatedAt: at })).toEqual({ total: null, teams: 0, asOf: '14 ธ.ค. 2026' })
    expect(pilotCommon({ updatedAt: { seconds: at.getTime() / 1000 } }).asOf).toBe('14 ธ.ค. 2026')
    expect(pilotCommon(null)).toEqual({ total: null, teams: 0, asOf: null })
  })
})

describe('stage order', () => {
  it('sorts stages as Initiation, Discovery, Design, Build, Test, Deployment, Post Development; unknown stages keep data order after them', async () => {
    const { sortByStage, STAGE_ORDER } = await import('./viewModels.js')
    const data = ['Test', 'Post Development', 'Build', 'Zeta', 'Design', 'Deployment', 'Alpha', 'Initiation', 'Discovery'].map((stage) => ({ stage }))
    expect(sortByStage(data, (x) => x.stage).map((x) => x.stage)).toEqual([...STAGE_ORDER, 'Zeta', 'Alpha'])
  })
})
