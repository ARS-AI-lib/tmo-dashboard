import { describe, it, expect } from 'vitest'
import { sdlcBars } from './sdlcBars.js'

const it2 = (stage, ru, pilot, sampleProcess = `p-${stage}`) => ({ stage, sampleProcess, ru, pilot })
// numbers of the approved design (Main.dc.html)
const DESIGN = [
  { phase: 'DISCOVERY', items: [it2('Initiation', 0, 1), it2('Discovery', 5, 1)] },
  { phase: 'DEVELOPMENT', items: [it2('Design', 6, 1), it2('Build', 5, 1), it2('Test', 11, 10)] },
  { phase: 'POST DEV', items: [it2('Deployment', 2, 0), it2('Post Dev', 0, 1)] },
]

describe('sdlcBars', () => {
  it('reproduces the design: codes, N รายการ = sum ready+pilot, deployment folded into development', () => {
    const r = sdlcBars(DESIGN)
    expect(r.groups.map((g) => [g.code, g.phase, g.total])).toEqual([['01', 'DISCOVERY', 7], ['02', 'DEVELOPMENT', 36], ['03', 'POST DEV', 1]])
    expect(r.groups[1].rows.map((x) => x.stage)).toEqual(['Design', 'Build', 'Test', 'Deployment'])
    expect(r.deploymentNote).toBe(true)
  })
  it('bar scale = value / max(ready+pilot) over all stages', () => {
    const r = sdlcBars(DESIGN)
    const test = r.groups[1].rows[2]
    expect(test.readyPct + test.pilotPct).toBeCloseTo(100)
    expect(test.readyPct).toBeCloseTo((11 / 21) * 100)
    const disc = r.groups[0].rows[1]
    expect(disc.readyPct).toBeCloseTo((5 / 21) * 100)
    expect(disc.label).toBe('Ready 5 · Pilot 1')
    expect(disc.process).toBe('p-Discovery')
  })
  it('all zero gives 0% widths, empty input gives no groups', () => {
    const r = sdlcBars([{ phase: 'DISCOVERY', items: [it2('Discovery', 0, 0, null)] }])
    expect(r.groups[0].rows[0]).toMatchObject({ readyPct: 0, pilotPct: 0, process: '' })
    expect(sdlcBars([])).toMatchObject({ groups: [], deploymentNote: false, max: 0 })
    expect(sdlcBars(undefined)).toMatchObject({ groups: [], deploymentNote: false, max: 0 })
  })
  it('phase emptied by folding is dropped and codes renumber', () => {
    const r = sdlcBars([{ phase: 'DEVELOPMENT', items: [it2('Build', 1, 0)] }, { phase: 'POST DEV', items: [it2('Deployment', 1, 0)] }])
    expect(r.groups.map((g) => [g.code, g.phase])).toEqual([['01', 'DEVELOPMENT']])
  })
  it('deployment without a development phase stays where it is, no note', () => {
    const r = sdlcBars([{ phase: 'POST DEV', items: [it2('Deployment', 1, 0)] }])
    expect(r.groups[0].phase).toBe('POST DEV')
    expect(r.deploymentNote).toBe(false)
  })
  it('exposes the shared scale max and per-phase totals for the scale hint and summary bar', () => {
    const r = sdlcBars([{ phase: 'A', items: [{ stage: 'x', ru: 3, pilot: 2 }, { stage: 'y', ru: 0, pilot: 0 }] }, { phase: 'B', items: [{ stage: 'z', ru: 1, pilot: 7 }] }])
    expect(r.max).toBe(8)
    expect(r.totals).toEqual({ ready: 4, pilot: 9 })
    expect(r.groups[0].rows[1].empty).toBe(true)
    expect(r.groups[0].rows[0].empty).toBe(false)
  })
})
