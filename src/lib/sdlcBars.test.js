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
  it('each row is its own 100%: ready/(ready+pilot) and pilot/(ready+pilot), independent of other rows', () => {
    const r = sdlcBars(DESIGN)
    const test = r.groups[1].rows[2]
    expect(test.readyPct).toBeCloseTo((11 / 21) * 100)
    expect(test.pilotPct).toBeCloseTo((10 / 21) * 100)
    const disc = r.groups[0].rows[1]
    expect(disc.readyPct).toBeCloseTo((5 / 6) * 100)
    expect(disc.pilotPct).toBeCloseTo((1 / 6) * 100)
    expect(disc.label).toBe('Ready 5 จาก 6 (83%) · Pilot 1 (17%)')
    expect(disc.process).toBe('p-Discovery')
    for (const g of r.groups) for (const x of g.rows) if (!x.empty) expect(x.readyPct + x.pilotPct).toBeCloseTo(100)
  })
  it('rounded percents always sum to 100 (largest remainder), label and tooltip use them', () => {
    const r = sdlcBars([{ phase: 'A', items: [it2('a', 1, 2), it2('b', 7, 1), it2('c', 1, 1)] }])
    const [a, b, c] = r.groups[0].rows
    expect([a.readyRound, a.pilotRound]).toEqual([33, 67])
    expect([b.readyRound, b.pilotRound]).toEqual([88, 12])
    expect([c.readyRound, c.pilotRound]).toEqual([50, 50])
    expect(b.label).toBe('Ready 7 จาก 8 (88%) · Pilot 1 (12%)')
    for (const x of [a, b, c]) expect(x.readyRound + x.pilotRound).toBe(100)
    const t = sdlcBars([{ phase: 'A', items: [it2('t', 1, 1), it2('u', 2, 1)] }]).groups[0].rows
    expect(t.map((x) => x.readyRound + x.pilotRound)).toEqual([100, 100])
  })
  it('single-part rows are one full-width segment, no remainder', () => {
    const r = sdlcBars([{ phase: 'A', items: [it2('ro', 4, 0), it2('po', 0, 3)] }])
    const [ro, po] = r.groups[0].rows
    expect([ro.readyPct, ro.pilotPct, ro.readyRound, ro.pilotRound]).toEqual([100, 0, 100, 0])
    expect([po.readyPct, po.pilotPct, po.readyRound, po.pilotRound]).toEqual([0, 100, 0, 100])
    expect(ro.label).toBe('Ready 4 จาก 4 (100%) · Pilot 0 (0%)')
  })
  it('zero rows are empty with 0% and no ratio', () => {
    const r = sdlcBars([{ phase: 'DISCOVERY', items: [it2('Discovery', 0, 0, null)] }])
    expect(r.groups[0].rows[0]).toMatchObject({ readyPct: 0, pilotPct: 0, readyRound: 0, pilotRound: 0, process: '', empty: true })
    expect(sdlcBars([])).toMatchObject({ groups: [], deploymentNote: false })
    expect(sdlcBars(undefined)).toMatchObject({ groups: [], deploymentNote: false })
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
  it('exposes totals for the summary bar and per-row empty flag; no shared scale', () => {
    const r = sdlcBars([{ phase: 'A', items: [{ stage: 'x', ru: 3, pilot: 2 }, { stage: 'y', ru: 0, pilot: 0 }] }, { phase: 'B', items: [{ stage: 'z', ru: 1, pilot: 7 }] }])
    expect(r.max).toBeUndefined()
    expect(r.totals).toEqual({ ready: 4, pilot: 9 })
    expect(r.groups[0].rows[1].empty).toBe(true)
    expect(r.groups[0].rows[0].empty).toBe(false)
  })
})
