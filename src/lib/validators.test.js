import { describe, it, expect } from 'vitest'
import {
  validatePilotTeam, validateWolfy, validateDownloads, validateCerts, canRemoveType, isIsoDate, parseIntOrNull, parseNumOrNull,
} from './validators.js'

const stage = (o = {}) => ({ stage: 'Development', totalSkills: 10, committed: 8, using: 4, evidence: '', notes: '', owner: '', ...o })
const team = (o = {}) => ({
  id: 't1', name: 'VA', order: 0, maturityBefore: 'Individual uses', maturityAfter: 'Team uses',
  actualAdoption: { used: 3, total: 6 }, packageAdoptionPct: 12, satisfaction: { score: 3.8, max: 4 }, stages: [stage()], ...o,
})

describe('parsers', () => {
  it('empty string -> null, never 0', () => {
    expect(parseIntOrNull('')).toBeNull()
    expect(parseIntOrNull('  ')).toBeNull()
    expect(parseIntOrNull('0')).toBe(0)
    expect(parseNumOrNull('3.8')).toBe(3.8)
    expect(parseNumOrNull('')).toBeNull()
    expect(Number.isNaN(parseNumOrNull('abc'))).toBe(true)
  })
})

describe('validatePilotTeam', () => {
  it('valid team has no errors', () => expect(validatePilotTeam(team(), [team()]).hasError).toBe(false))
  it('Using > Committed', () => {
    const r = validatePilotTeam(team({ stages: [stage({ using: 14, committed: 12 })] }), [])
    expect(r.stages[0].using).toBe('Using มากกว่า Committed')
    expect(r.hasError).toBe(true)
  })
  it('using with null committed is not compared', () => expect(validatePilotTeam(team({ stages: [stage({ committed: null, using: 5 })] }), []).hasError).toBe(false))
  it('counts must be non-negative integers', () => {
    const r = validatePilotTeam(team({ stages: [stage({ totalSkills: -1, committed: 1.5, using: 0 })] }), [])
    expect(r.stages[0].totalSkills).toBeTruthy()
    expect(r.stages[0].committed).toBeTruthy()
  })
  it('null counts are allowed', () => expect(validatePilotTeam(team({ stages: [stage({ totalSkills: null, committed: null, using: null })] }), []).hasError).toBe(false))
  it('name required and unique (case-insensitive, trimmed)', () => {
    expect(validatePilotTeam(team({ name: '  ' }), []).name).toBeTruthy()
    const others = [team({ id: 't2', name: 'Va' })]
    expect(validatePilotTeam(team({ name: ' va ' }), others).name).toBeTruthy()
    expect(validatePilotTeam(team({ name: 'VA' }), [team()]).name).toBeUndefined() // itself
  })
  it('score between 0 and max; max in {4,5}', () => {
    expect(validatePilotTeam(team({ satisfaction: { score: 4.9, max: 4 } }), []).score).toBeTruthy()
    expect(validatePilotTeam(team({ satisfaction: { score: -1, max: 4 } }), []).score).toBeTruthy()
    expect(validatePilotTeam(team({ satisfaction: { score: 4.9, max: 5 } }), []).score).toBeUndefined()
    expect(validatePilotTeam(team({ satisfaction: { score: 3, max: 6 } }), []).max).toBeTruthy()
    expect(validatePilotTeam(team({ satisfaction: null }), []).hasError).toBe(false)
    expect(validatePilotTeam(team({ satisfaction: { score: NaN, max: 4 } }), []).score).toBeTruthy()
  })
  it('package % 0-100', () => {
    expect(validatePilotTeam(team({ packageAdoptionPct: 101 }), []).pkg).toBeTruthy()
    expect(validatePilotTeam(team({ packageAdoptionPct: -1 }), []).pkg).toBeTruthy()
    expect(validatePilotTeam(team({ packageAdoptionPct: null }), []).pkg).toBeUndefined()
    expect(validatePilotTeam(team({ packageAdoptionPct: 100 }), []).pkg).toBeUndefined()
  })
  it('adoption used <= total, integers, both or neither', () => {
    expect(validatePilotTeam(team({ actualAdoption: { used: 7, total: 6 } }), []).adoption).toBeTruthy()
    expect(validatePilotTeam(team({ actualAdoption: { used: 3, total: null } }), []).adoption).toBeTruthy()
    expect(validatePilotTeam(team({ actualAdoption: { used: -1, total: 6 } }), []).adoption).toBeTruthy()
    expect(validatePilotTeam(team({ actualAdoption: null }), []).adoption).toBeUndefined()
    expect(validatePilotTeam(team({ actualAdoption: { used: null, total: null } }), []).adoption).toBeUndefined()
  })
})

describe('validateWolfy', () => {
  const f = (o = {}) => ({ id: 'a', release: 'Release 1.0', name: 'Feat', description: '', status: 'Released', quarter: 'Q1 2026', ...o })
  it('valid', () => expect(validateWolfy({ features: [f()] }).hasError).toBe(false))
  it('name required + unique', () => {
    const r = validateWolfy({ features: [f({ name: '' }), f({ id: 'b', name: 'X' }), f({ id: 'c', name: 'x' })] })
    expect(r.features[0].name).toBeTruthy()
    expect(r.features[2].name).toBeTruthy()
    expect(r.features[1].name).toBeUndefined()
  })
  it('status must be known', () => expect(validateWolfy({ features: [f({ status: 'Maybe' })] }).features[0].status).toBeTruthy())
})

describe('validateDownloads', () => {
  it('valid', () => expect(validateDownloads({ items: [{ name: 'A', count: 0 }] }).hasError).toBe(false))
  it('name unique, count non-negative integer', () => {
    const r = validateDownloads({ items: [{ name: 'A', count: -1 }, { name: ' a ', count: 1.5 }, { name: '', count: null }] })
    expect(r.items[0].count).toBeTruthy()
    expect(r.items[1].name).toBeTruthy()
    expect(r.items[1].count).toBeTruthy()
    expect(r.items[2].name).toBeTruthy()
    expect(r.items[2].count).toBeTruthy()
  })
})

describe('isIsoDate', () => {
  it('validates real calendar dates', () => {
    expect(isIsoDate('2026-11-20')).toBe(true)
    expect(isIsoDate('2026-02-30')).toBe(false)
    expect(isIsoDate('20/11/2026')).toBe(false)
    expect(isIsoDate('')).toBe(false)
  })
})

describe('validateCerts', () => {
  const t = (o = {}) => ({ id: 't1', name: 'AWS AI Practitioner', provider: 'AWS', logo: null, ...o })
  const h = (o = {}) => ({ id: 'h1', typeId: 't1', holder: 'Somchai', date: '2026-10-15', credentialUrl: '', photo: null, proof: null, ...o })
  it('valid', () => expect(validateCerts({ types: [t()], holders: [h()] }).hasError).toBe(false))
  it('type name required + unique', () => {
    const r = validateCerts({ types: [t(), t({ id: 't2', name: 'aws ai practitioner' }), t({ id: 't3', name: '' })], holders: [] })
    expect(r.types[1].name).toBeTruthy()
    expect(r.types[2].name).toBeTruthy()
  })
  it('holder date empty ok, malformed bad', () => {
    expect(validateCerts({ types: [t()], holders: [h({ date: '' })] }).hasError).toBe(false)
    expect(validateCerts({ types: [t()], holders: [h({ date: '2026-13-01' })] }).holders[0].date).toBeTruthy()
  })
  it('credentialUrl empty ok; must pass safeHttpUrl', () => {
    expect(validateCerts({ types: [t()], holders: [h({ credentialUrl: 'https://x.io/c' })] }).hasError).toBe(false)
    expect(validateCerts({ types: [t()], holders: [h({ credentialUrl: 'javascript:alert(1)' })] }).holders[0].credentialUrl).toBeTruthy()
    expect(validateCerts({ types: [t()], holders: [h({ credentialUrl: 'x.io' })] }).holders[0].credentialUrl).toBeTruthy()
  })
  it('holder name required, type must exist, (type+name) unique', () => {
    const r = validateCerts({ types: [t()], holders: [h({ holder: '' }), h({ id: 'h2', typeId: 'zz' }), h({ id: 'h3' }), h({ id: 'h4', holder: ' SOMCHAI ' })] })
    expect(r.holders[0].holder).toBeTruthy()
    expect(r.holders[1].typeId).toBeTruthy()
    expect(r.holders[3].holder).toBeTruthy()
  })
})

describe('canRemoveType', () => {
  it('blocks while holders reference it', () => {
    expect(canRemoveType('t1', [{ typeId: 't1' }, { typeId: 't1' }])).toEqual({ ok: false, count: 2 })
    expect(canRemoveType('t1', [{ typeId: 't2' }])).toEqual({ ok: true, count: 0 })
  })
})
