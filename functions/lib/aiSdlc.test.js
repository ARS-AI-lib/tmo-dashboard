import { describe, it, expect } from 'vitest'
import { summarizeAiSdlc, summarizeDownloads } from './aiSdlc.js'

const processes = [
  { id: '1.1', name: 'Kickoff', stage: 'Initiation' },
  { id: '2.1', name: 'Research', stage: 'Discovery' },
  { id: '2.2', name: 'High-Level User Story Development', stage: 'Discovery' },
  { id: '3.1', name: 'Design', stage: 'Design' },
  { id: '4.1', name: 'Coding', stage: 'Build' },
  { id: '6.1', name: 'Rollout', stage: 'Deployment' },
  { id: '7.1', name: 'Support', stage: 'Post Development' },
]
const A = (o) => ({ approvalStatus: 'approved', aiAgent: true, skillMd: false, ...o })
const agents = [
  A({ id: 'a1', devProgress: '90%', sdlcProcessMapping: '2.2 High-Level User Story Development' }),
  A({ id: 'a2', devProgress: 100, aiAgent: false, skillMd: true, sdlcProcessMapping: '2.2 High-Level User Story Development' }),
  A({ id: 'a3', devProgress: 100, sdlcProcessMapping: '2.1 Research, 4.1 Coding' }),
  A({ id: 'a4', devProgress: 40, aiAgent: false, skillMd: true, sdlcProcessMapping: '4.1 Coding' }),
  A({ id: 'a5', devProgress: 100, approvalStatus: 'pending', sdlcProcessMapping: '1.1 Kickoff' }),
  A({ id: 'a6', devProgress: 100, archived: true, sdlcProcessMapping: '6.1 Rollout' }),
]

describe('summarizeAiSdlc', () => {
  const r = summarizeAiSdlc(agents, processes)
  it('counts agents/skills/total excluding pending and archived', () => {
    expect(r.agents).toBe(2)
    expect(r.skills).toBe(2)
    expect(r.total).toBe(4)
  })
  it('buckets status with "90%" == 90 (pilot)', () => {
    expect(r.status).toEqual({ ru: 2, pilot: 1, ip: 1, td: 0 })
  })
  it('coverage counts a process only when it has a Pilot or Ready to Use item (In Progress / To Do do not count)', () => {
    const only = [A({ id: 'x1', devProgress: 40, sdlcProcessMapping: '3.1 Design' }), A({ id: 'x2', devProgress: 0, sdlcProcessMapping: '2.1 Research' }), A({ id: 'x3', devProgress: 100, sdlcProcessMapping: '4.1 Coding' })]
    expect(summarizeAiSdlc(only, processes).processes).toBe(1)
    expect(summarizeAiSdlc(only, processes).totalProcesses).toBe(processes.length)
  })
  it('processes = SDLC processes with >=1 counted agent', () => {
    expect(r.processes).toBe(3) // 2.1, 2.2, 4.1 (1.1 pending, 6.1 archived excluded)
  })
  it('stage card uses process with highest ru+pilot', () => {
    const d = r.stages.find((s) => s.stage === 'Discovery')
    expect(d).toEqual({ phase: 'DISCOVERY', stage: 'Discovery', sampleProcess: 'High-Level User Story Development', ru: 1, pilot: 1 })
    const b = r.stages.find((s) => s.stage === 'Build')
    expect(b).toMatchObject({ phase: 'DEVELOPMENT', sampleProcess: 'Coding', ru: 1, pilot: 0 })
  })
  it('maps phases and keeps empty stages', () => {
    const ph = Object.fromEntries(r.stages.map((s) => [s.stage, s.phase]))
    expect(ph).toMatchObject({ Initiation: 'DISCOVERY', Design: 'DEVELOPMENT', Deployment: 'POST DEV', 'Post Development': 'POST DEV' })
    expect(r.stages.find((s) => s.stage === 'Deployment')).toMatchObject({ sampleProcess: null, ru: 0, pilot: 0 })
  })
  it('counts Ready per type and the catalog size (additive fields)', () => {
    expect(r.readyAgents).toBe(1) // a3
    expect(r.readySkills).toBe(1) // a2
    expect(r.totalProcesses).toBe(7)
    expect(summarizeAiSdlc([], null)).toMatchObject({ readyAgents: 0, readySkills: 0, totalProcesses: 0 })
  })
  it('does not mutate inputs', () => {
    const copy = JSON.stringify(agents)
    summarizeAiSdlc(agents, processes)
    expect(JSON.stringify(agents)).toBe(copy)
  })
})

describe('summarizeDownloads', () => {
  const stats = new Map([['a1', { endpointClicks: 12 }], ['a2', { endpointClicks: 0 }], ['a3', { endpointClicks: 5 }], ['a5', { endpointClicks: 9 }], ['a6', { endpointClicks: 7 }], ['a4', { endpointClicks: 2.5 }]])
  const list = [
    A({ id: 'a1', agentName: ' Story Maker ', approveArea: ['Product', 'Data'] }),
    A({ id: 'a2', agentName: 'Unused', approveArea: ['Data'] }),
    A({ id: 'a3', agentName: 'No Area' }),
    A({ id: 'a4', agentName: 'Fraction', approveArea: ['QA'] }),
    A({ id: 'a5', agentName: 'Pending', approvalStatus: 'pending', approveArea: ['QA'] }),
    A({ id: 'a6', agentName: 'Archived', archived: true, approveArea: ['QA'] }),
  ]
  it('counts approved, non-archived items with whole-number usage > 0, first approveArea as area', () => {
    expect(summarizeDownloads(list, stats)).toEqual({ source: 'ai-library', rating: { avg: null, n: 0 }, items: [{ name: 'Story Maker', count: 12, area: 'Product', rating: null }, { name: 'No Area', count: 5, area: '', rating: null }] })
  })
  it('handles missing input', () => {
    expect(summarizeDownloads(null, null).items).toEqual([])
    expect(summarizeDownloads(list, undefined).items).toEqual([])
  })
})

describe('summarizeDownloads rating', () => {
  const mk = (id, extra) => ({ id, agentName: id, approvalStatus: 'approved', ...extra })
  const list = [mk('a'), mk('b'), mk('unused'), mk('gone', { archived: true })]
  const stats = { a: { endpointClicks: 5, r5: 2, r4: 1 }, b: { endpointClicks: 3 }, unused: { r1: 1 }, gone: { endpointClicks: 9, r5: 9 } }
  it('adds avg (1 decimal) and count per item, and an overall figure over all approved items', () => {
    const r = summarizeDownloads(list, stats)
    expect(r.items[0].rating).toEqual({ avg: 4.7, n: 3 })
    expect(r.items[1].rating).toBeNull()
    expect(r.rating).toEqual({ avg: 3.8, n: 4 })
  })
  it('overall is avg null with no ratings', () => {
    expect(summarizeDownloads([mk('b')], stats).rating).toEqual({ avg: null, n: 0 })
  })
})

describe('summarizeDownloads Talent', () => {
  const mk = (id, approveArea) => ({ id, agentName: id, approvalStatus: 'approved', approveArea })
  const stats = { a: { endpointClicks: 1 }, b: { endpointClicks: 1 }, c: { endpointClicks: 1 } }
  it('marks Talent items and gives their real work area; other items get neither field', () => {
    const r = summarizeDownloads([mk('a', ['Talent', 'QA']), mk('b', ['Talent']), mk('c', ['QA'])], stats)
    expect(r.items[0]).toMatchObject({ area: 'Talent', talent: true, workArea: 'QA' })
    expect(r.items[1]).toMatchObject({ area: 'Talent', talent: true, workArea: '' })
    expect(r.items[2]).not.toHaveProperty('talent')
  })
})

describe('summarizeDownloads external', () => {
  it('marks items registered from outside the organisation', () => {
    const mk = (id, extra) => ({ id, agentName: id, approvalStatus: 'approved', ...extra })
    const r = summarizeDownloads([mk('a', { externalSource: true }), mk('b')], { a: { endpointClicks: 1 }, b: { endpointClicks: 1 } })
    expect(r.items[0].external).toBe(true)
    expect(r.items[1]).not.toHaveProperty('external')
  })
})
