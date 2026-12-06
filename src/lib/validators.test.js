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
  it('Using > Committed is a warning, not an error', () => {
    const r = validatePilotTeam(team({ stages: [stage({ using: 14, committed: 12 })] }), [])
    expect(r.stages[0].using).toBeUndefined()
    expect(r.stageWarnings[0].using).toMatch(/Using มากกว่า Committed/)
    expect(r.hasError).toBe(false)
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
  it('area optional, trimmed length <= 60', () => {
    const r = validateDownloads({ items: [{ name: 'A', count: 1 }, { name: 'B', count: 1, area: '  QA  ' }, { name: 'C', count: 1, area: 'x'.repeat(61) }, { name: 'D', count: 1, area: ` ${'y'.repeat(60)} ` }] })
    expect(r.items[0].area).toBeUndefined()
    expect(r.items[1].area).toBeUndefined()
    expect(r.items[2].area).toBeTruthy()
    expect(r.items[3].area).toBeUndefined()
    expect(r.hasError).toBe(true)
  })
  it('non-string area is an error', () => {
    expect(validateDownloads({ items: [{ name: 'A', count: 1, area: 5 }] }).items[0].area).toBeTruthy()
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

// ---- Task 9b: training / schedule / users / snapshots ----
import {
  validateProgram, validateTraining, validateHolidays, validateSchedule, normalizeTraining, renumberJourney,
  validateSnapshotLabel, canChangeUser, orphanOverrides, validateNewUser, setTargetLearners, legacyTargetLearnersText,
} from './validators.js'

const prog = (o = {}) => ({
  id: 'p1', name: 'AI for Business', subtitle: '', dateText: '', order: 0, scoreMax: 5, headline: '', targetLearners: 490, cover: null,
  sessions: [{ id: 's1', date: '2026-11-12', attendees: 20, respondents: 10, score: 4.5 }],
  journey: [{ id: 'j1', stepNo: 1, phase: 'Learn', title: 'Foundations', description: '', duration: '', format: '', image: null }],
  schedule: { rule: null, holidays: [], overrides: {} }, ...o,
})

describe('validateProgram', () => {
  it('valid program', () => expect(validateProgram(prog(), [prog()]).hasError).toBe(false))
  it('name required, whitespace-only rejected, unique case-insensitive incl Thai', () => {
    expect(validateProgram(prog({ name: '   ' }), []).name).toBeTruthy()
    expect(validateProgram(prog({ name: 'ai for business ' }), [prog(), prog({ id: 'p2', name: 'ai for business ' })]).name).toBe('ชื่อ program ซ้ำ')
    const th = [prog({ id: 'a', name: 'หลักสูตร เอไอ' }), prog({ id: 'b', name: ' หลักสูตร เอไอ' })]
    expect(validateProgram(th[1], th).name).toBe('ชื่อ program ซ้ำ')
  })
  it('scoreMax must be 4 or 5', () => {
    expect(validateProgram(prog({ scoreMax: 3 }), []).scoreMax).toBeTruthy()
    expect(validateProgram(prog({ scoreMax: NaN }), []).scoreMax).toBeTruthy()
    expect(validateProgram(prog({ scoreMax: 4 }), []).scoreMax).toBeUndefined()
  })
  it('targetLearners: null ok, integer >= 0 only', () => {
    expect(validateProgram(prog({ targetLearners: null }), []).targetLearners).toBeUndefined()
    expect(validateProgram(prog({ targetLearners: 0 }), []).targetLearners).toBeUndefined()
    for (const bad of [NaN, 1.5, -1]) expect(validateProgram(prog({ targetLearners: bad }), []).targetLearners).toBeTruthy()
    expect(validateProgram(prog({ targetLearners: 'Business, Product' }), []).targetLearners).toBeUndefined() // untouched legacy text is valid
  })
  it('session counts: NaN, decimal, negative rejected; empty ok', () => {
    const s = (o) => validateProgram(prog({ sessions: [{ id: 's', date: '', attendees: null, respondents: null, score: null, ...o }] }), []).sessions[0]
    expect(s({}).attendees).toBeUndefined()
    for (const bad of [NaN, 2.5, -1]) { expect(s({ attendees: bad }).attendees).toBeTruthy(); expect(s({ respondents: bad }).respondents).toBeTruthy() }
  })
  it('respondents must not exceed attendees when both present', () => {
    const r = validateProgram(prog({ sessions: [{ id: 's', date: '', attendees: 5, respondents: 6, score: null }] }), [])
    expect(r.sessions[0].respondents).toBe('Respondents มากกว่า Attendees')
    expect(validateProgram(prog({ sessions: [{ id: 's', date: '', attendees: 5, respondents: 5, score: null }] }), []).hasError).toBe(false)
    expect(validateProgram(prog({ sessions: [{ id: 's', date: '', attendees: null, respondents: 9, score: null }] }), []).hasError).toBe(false)
  })
  it('session date empty or real calendar date', () => {
    const d = (date) => validateProgram(prog({ sessions: [{ id: 's', date, attendees: null, respondents: null, score: null }] }), []).sessions[0].date
    expect(d('')).toBeUndefined(); expect(d('2026-11-12')).toBeUndefined()
    expect(d('2026-02-30')).toBeTruthy(); expect(d('12/11/2026')).toBeTruthy()
  })
  it('score between 0 and program scoreMax; re-validated when scoreMax drops 5 -> 4', () => {
    const p5 = prog({ scoreMax: 5, sessions: [{ id: 's', date: '', attendees: null, respondents: null, score: 4.6 }] })
    expect(validateProgram(p5, []).hasError).toBe(false)
    const p4 = { ...p5, scoreMax: 4 }
    expect(validateProgram(p4, []).sessions[0].score).toBe('คะแนนต้องอยู่ระหว่าง 0 ถึง 4')
    expect(validateProgram(prog({ sessions: [{ id: 's', date: '', attendees: null, respondents: null, score: -0.1 }] }), []).sessions[0].score).toBeTruthy()
    expect(validateProgram(prog({ sessions: [{ id: 's', date: '', attendees: null, respondents: null, score: NaN }] }), []).sessions[0].score).toBeTruthy()
  })
  it('journey: stepNo positive unique integer, title required', () => {
    const j = (o) => ({ id: 'j', stepNo: 1, phase: '', title: 'T', description: '', duration: '', format: '', image: null, ...o })
    const v = (list) => validateProgram(prog({ journey: list }), []).journey
    expect(v([j({ id: 'a', stepNo: 1 }), j({ id: 'b', stepNo: 1 })])[1].stepNo).toBe('ลำดับขั้นซ้ำ')
    for (const bad of [0, -1, 1.5, NaN, null]) expect(v([j({ stepNo: bad })])[0].stepNo).toBeTruthy()
    expect(v([j({ title: '  ' })])[0].title).toBeTruthy()
    expect(v([j({ stepNo: 1 }), j({ id: 'b', stepNo: 2 })]).every((r) => Object.keys(r).length === 0)).toBe(true)
  })
})

describe('validateTraining + normalizeTraining + renumberJourney', () => {
  it('aggregates programs', () => {
    const r = validateTraining({ programs: [prog(), prog({ id: 'p2', name: '' })], globalHolidays: [] })
    expect(r.programs[1].name).toBeTruthy(); expect(r.hasError).toBe(true)
    expect(validateTraining({ programs: [prog()], globalHolidays: [] }).hasError).toBe(false)
  })
  it('normalizeTraining fills defaults and turns legacy text targetLearners into a number', () => {
    const t = normalizeTraining({ programs: [{ id: 'p', name: 'X', targetLearners: '490 คน' }, { id: 'q', name: 'Y', targetLearners: 'Business' }] })
    expect(t.globalHolidays).toEqual([])
    expect(t.programs[0]).toMatchObject({ targetLearners: '490 คน', sessions: [], journey: [], cover: null, scoreMax: 4 })
    expect(t.programs[0].schedule).toEqual({ rule: null, holidays: [], overrides: {} })
    expect(t.programs[1].targetLearners).toBe('Business')
    expect(normalizeTraining({ programs: [{ id: 'z', name: 'Z' }] }).programs[0].targetLearners).toBeNull()
    expect(normalizeTraining(undefined).programs).toEqual([])
  })
  it('renumberJourney sorts by stepNo then renumbers 1..n', () => {
    const r = renumberJourney([{ id: 'a', stepNo: 5 }, { id: 'b', stepNo: 2 }, { id: 'c', stepNo: 2 }])
    expect(r.map((x) => [x.id, x.stepNo])).toEqual([['b', 1], ['c', 2], ['a', 3]])
  })
})

describe('validateHolidays', () => {
  it('date must be real, type valid; duplicates warn', () => {
    const r = validateHolidays([{ date: '2026-12-07', type: 'Holiday', label: '' }, { date: '2026-12-07', type: 'NoClass', label: '' }, { date: '2026-02-30', type: 'Holiday', label: '' }, { date: '', type: 'Holiday', label: '' }, { date: '2026-12-08', type: 'x', label: '' }])
    expect(r.rows[0].warn).toBeUndefined()
    expect(r.rows[1].warn).toBe('วันที่ซ้ำ')
    expect(r.rows[2].date).toBeTruthy(); expect(r.rows[3].date).toBeTruthy(); expect(r.rows[4].type).toBeTruthy()
    expect(r.hasError).toBe(true)
  })
  it('duplicates alone are warnings, not errors; also against the other list', () => {
    const r = validateHolidays([{ date: '2026-12-07', type: 'Holiday', label: '' }], [{ date: '2026-12-07', type: 'Holiday', label: 'g' }])
    expect(r.rows[0].warn).toBe('ซ้ำกับวันหยุดรวมของทุก program')
    expect(r.hasError).toBe(false)
  })
})

describe('validateSchedule', () => {
  const rule = (o = {}) => ({ startDate: '2026-11-30', endDate: '2027-03-08', weekdays: [1, 2, 3], batchesPerDay: 1, totalBatches: 10, seatsPerBatch: 12, ...o })
  const sch = (o = {}, r = {}) => ({ rule: rule(r), holidays: [], overrides: {}, ...o })
  it('null rule is allowed', () => expect(validateSchedule({ rule: null, holidays: [], overrides: {} }, []).hasError).toBe(false))
  it('valid rule', () => expect(validateSchedule(sch(), []).hasError).toBe(false))
  it('dates must be real calendar dates and end >= start', () => {
    expect(validateSchedule(sch({}, { startDate: '2026-02-30' }), []).rule.startDate).toBeTruthy()
    expect(validateSchedule(sch({}, { endDate: '' }), []).rule.endDate).toBeTruthy()
    expect(validateSchedule(sch({}, { endDate: '2026-11-01' }), []).rule.endDate).toBe('วันสิ้นสุดต้องไม่อยู่ก่อนวันเริ่ม')
    expect(validateSchedule(sch({}, { endDate: '2026-11-30' }), []).hasError).toBe(false)
  })
  it('weekdays non-empty 1..7', () => {
    expect(validateSchedule(sch({}, { weekdays: [] }), []).rule.weekdays).toBeTruthy()
    expect(validateSchedule(sch({}, { weekdays: [0] }), []).rule.weekdays).toBeTruthy()
    expect(validateSchedule(sch({}, { weekdays: [8] }), []).rule.weekdays).toBeTruthy()
  })
  it('counts', () => {
    for (const bad of [0, -1, 1.5, NaN, null]) {
      expect(validateSchedule(sch({}, { batchesPerDay: bad }), []).rule.batchesPerDay).toBeTruthy()
      expect(validateSchedule(sch({}, { totalBatches: bad }), []).rule.totalBatches).toBeTruthy()
    }
    expect(validateSchedule(sch({}, { seatsPerBatch: 0 }), []).rule.seatsPerBatch).toBeUndefined()
    for (const bad of [-1, 1.5, NaN, null]) expect(validateSchedule(sch({}, { seatsPerBatch: bad }), []).rule.seatsPerBatch).toBeTruthy()
  })
  it('override fields: date empty or real, seats count, status valid', () => {
    const o = (v) => validateSchedule(sch({ overrides: { B1: v } }), []).overrides.B1 || {}
    expect(o({ date: '2026-12-01' })).toEqual({}); expect(o({ date: '' })).toEqual({})
    expect(o({ date: '2026-13-01' }).date).toBeTruthy(); expect(o({ date: null }).date).toBeTruthy(); expect(o({ date: 'x' }).date).toBeTruthy()
    expect(o({ seats: -1 }).seats).toBeTruthy(); expect(o({ seats: NaN }).seats).toBeTruthy(); expect(o({ seats: 0 }).seats).toBeUndefined()
    expect(o({ status: 'Weird' }).status).toBeTruthy(); expect(o({ status: 'Cancelled' }).status).toBeUndefined()
  })
  it('orphan overrides (codes not generated) are reported and warn, not error', () => {
    const s = sch({ overrides: { B1: { status: 'Done' }, B99: { status: 'Done' } } })
    expect(orphanOverrides(s, [])).toEqual(['B99'])
    const r = validateSchedule(s, [])
    expect(r.orphans).toEqual(['B99']); expect(r.hasError).toBe(false)
  })
  it('holiday rows validated with global list for duplicates', () => {
    const r = validateSchedule(sch({ holidays: [{ date: '2026-12-07', type: 'Holiday', label: '' }, { date: 'zz', type: 'Holiday', label: '' }] }), [])
    expect(r.holidays.rows[1].date).toBeTruthy(); expect(r.hasError).toBe(true)
  })
})

describe('validateSnapshotLabel', () => {
  it('1..80 trimmed chars', () => {
    expect(validateSnapshotLabel('Q4 close')).toBeNull()
    expect(validateSnapshotLabel('   ')).toBeTruthy()
    expect(validateSnapshotLabel('')).toBeTruthy()
    expect(validateSnapshotLabel(null)).toBeTruthy()
    expect(validateSnapshotLabel('ก'.repeat(80))).toBeNull()
    expect(validateSnapshotLabel('ก'.repeat(81))).toBeTruthy()
    expect(validateSnapshotLabel(`  ${'a'.repeat(80)}  `)).toBeNull()
  })
})

describe('canChangeUser', () => {
  const users = [{ email: 'a@arise.tech', role: 'admin' }, { email: 'b@arise.tech', role: 'admin' }, { email: 'c@arise.tech', role: 'editor' }]
  const c = (o) => canChangeUser({ users, actingEmail: 'a@arise.tech', ...o })
  it('cannot delete or demote yourself', () => {
    expect(c({ targetEmail: 'a@arise.tech', newRole: null }).ok).toBe(false)
    expect(c({ targetEmail: 'A@Arise.tech', newRole: 'editor' }).ok).toBe(false)
    expect(c({ targetEmail: 'a@arise.tech', newRole: 'admin' }).ok).toBe(true)
  })
  it('other users can be changed or removed', () => {
    expect(c({ targetEmail: 'c@arise.tech', newRole: 'viewer' }).ok).toBe(true)
    expect(c({ targetEmail: 'c@arise.tech', newRole: null }).ok).toBe(true)
    expect(c({ targetEmail: 'b@arise.tech', newRole: 'editor' }).ok).toBe(true) // another admin remains (a)
  })
  it('the last admin cannot be demoted or deleted', () => {
    const only = [{ email: 'a@arise.tech', role: 'admin' }, { email: 'c@arise.tech', role: 'editor' }]
    expect(canChangeUser({ users: only, actingEmail: 'x@arise.tech', targetEmail: 'a@arise.tech', newRole: 'editor' }).ok).toBe(false)
    expect(canChangeUser({ users: only, actingEmail: 'x@arise.tech', targetEmail: 'a@arise.tech', newRole: null }).ok).toBe(false)
    expect(canChangeUser({ users: only, actingEmail: 'x@arise.tech', targetEmail: 'c@arise.tech', newRole: null }).ok).toBe(true)
  })
  it('invalid role rejected', () => expect(c({ targetEmail: 'c@arise.tech', newRole: 'boss' }).ok).toBe(false))
})

describe('validateNewUser', () => {
  const users = [{ email: 'a@arise.tech', role: 'admin' }]
  it('accepts allowed domains case-insensitively and trims', () => {
    expect(validateNewUser(' New@Arise.Tech ', users)).toBeNull()
    expect(validateNewUser('x@infinitaskt.com', users)).toBeNull()
  })
  it('rejects empty, malformed, foreign domain and existing users', () => {
    expect(validateNewUser('', users)).toBeTruthy()
    expect(validateNewUser('not-an-email', users)).toBeTruthy()
    expect(validateNewUser('x@gmail.com', users)).toBeTruthy()
    expect(validateNewUser('a b@arise.tech', users)).toBeTruthy()
    expect(validateNewUser('A@arise.tech', users)).toBe('มีผู้ใช้นี้อยู่แล้ว')
  })
})

describe('legacy targetLearners text', () => {
  const legacy = 'Business, Product, Operations'
  it('survives normalize + an unrelated edit + JSON round trip untouched', () => {
    const t = normalizeTraining({ programs: [{ id: 'p', name: 'X', targetLearners: legacy }] })
    t.programs[0].name = 'Y'
    expect(JSON.parse(JSON.stringify(t)).programs[0].targetLearners).toBe(legacy)
    expect(validateTraining(t).hasError).toBe(false)
  })
  it('legacyTargetLearnersText only for non-empty strings', () => {
    expect(legacyTargetLearnersText(legacy)).toBe(legacy)
    for (const v of [490, null, undefined, '  ', NaN]) expect(legacyTargetLearnersText(v)).toBe('')
  })
  it('setTargetLearners: number replaces, empty/null clears to null, NaN kept for validation', () => {
    expect(setTargetLearners({ id: 'p', targetLearners: legacy }, 300).targetLearners).toBe(300)
    expect(setTargetLearners({ id: 'p', targetLearners: legacy }, null).targetLearners).toBeNull()
    expect(Number.isNaN(setTargetLearners({ id: 'p', targetLearners: legacy }, NaN).targetLearners)).toBe(true)
  })
})

describe('validateTraining combined errors', () => {
  it('invalid globalHolidays alone makes hasError true', () => {
    expect(validateTraining({ programs: [prog()], globalHolidays: [{ date: 'zz', type: 'Holiday', label: '' }] }).hasError).toBe(true)
  })
})

describe('users guards', () => {
  it('validateNewUser refuses while the list is not loaded', () => {
    expect(validateNewUser('a@arise.tech', null)).toBeTruthy()
  })
  it('canChangeUser re-evaluated on a changed list blocks what was allowed before', () => {
    const before = [{ email: 'a@arise.tech', role: 'admin' }, { email: 'b@arise.tech', role: 'admin' }]
    const after = [{ email: 'a@arise.tech', role: 'admin' }, { email: 'b@arise.tech', role: 'editor' }]
    const q = (users) => canChangeUser({ users, actingEmail: 'x@arise.tech', targetEmail: 'a@arise.tech', newRole: 'editor' })
    expect(q(before).ok).toBe(true)
    expect(q(after).ok).toBe(false)
  })
})
