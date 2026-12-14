import { describe, it, expect } from 'vitest'
import * as XLSX from 'xlsx'
import { parseWorkbook } from './parse.js'
import { buildTemplateBuffer, SAMPLE } from './template.js'
import { ALL_SHEETS, PILOT_METRIC_ROWS } from './sheets.js'

const H = Object.fromEntries(ALL_SHEETS.filter((s) => s.columns).map((s) => [s.name, s.columns.map((c) => c.header)]))

// book({ PilotTeams: [[...row], ...] }) with the correct headers unless an array starts with 'RAW'
function book(spec, { cellDates = true } = {}) {
  const wb = XLSX.utils.book_new()
  for (const [name, rows] of Object.entries(spec)) {
    const aoa = rows[0] === 'RAW' ? rows.slice(1) : [H[name], ...rows]
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(aoa, { cellDates }), name)
  }
  return XLSX.write(wb, { type: 'array', bookType: 'xlsx', cellDates })
}
const img = (n) => ({ storagePath: `p/${n}`, uploadedAt: 1, uploadedBy: 'a@arise.tech' })
const cur = () => ({
  pilot: { stages: SAMPLE.pilot.stages, teams: [{ id: 't1', name: 'OpenAPI', order: 0, maturityBefore: 'Individual uses', maturityAfter: 'Team uses',
    actualAdoption: { used: 13, total: 20 }, packageAdoptionPct: 20, satisfaction: { score: 3.8, max: 4 }, stages: [] }] },
  training: { programs: [{ id: 'p1', name: 'AI for Business', subtitle: 's', dateText: 'd', order: 0, scoreMax: 5, headline: 'h', targetLearners: 490, cover: img('cover'),
    sessions: [{ id: 's1', date: '2026-11-12', attendees: 10, respondents: 5, score: 4.5 }],
    journey: [{ id: 'j1', stepNo: 1, phase: 'Learn', title: 'T', description: 'D', duration: '1d', format: 'W', image: img('j1') }],
    schedule: { rule: null, holidays: [], overrides: {} } }], globalHolidays: [] },
  wolfy: { currentVersion: '1', highlight: 'h', features: [] },
  certificates: { types: [{ id: 'c1', name: 'AWS AI Practitioner', provider: 'AWS', logo: img('logo') }],
    holders: [{ id: 'h1', typeId: 'c1', holder: 'Tanyart Ruedeesirichot', date: '2026-10-15', credentialUrl: '', photo: img('photo'), proof: img('proof') }] },
  downloads: { items: [] },
})

describe('parseWorkbook', () => {
  it('rejects bad header', () => {
    const r = parseWorkbook(book({ PilotTeams: ['RAW', ['Name', 'x'], ['VA', 1]] }), cur())
    expect(r.errors[0]).toMatchObject({ sheet: 'PilotTeams', row: 1 })
    expect(r.sections.pilot).toBeUndefined()
    expect(r.blocked).toContain('pilot')
  })
  it('header is case-sensitive', () => {
    const h = [...H.Downloads]; h[0] = 'name'
    const r = parseWorkbook(book({ Downloads: ['RAW', h, ['x', 1]] }), cur())
    expect(r.errors[0].sheet).toBe('Downloads')
  })
  it('skips blank rows', () => {
    const r = parseWorkbook(book({ Downloads: [['A', 1], [null, null], ['', ''], ['B', 2]] }), cur())
    expect(r.errors).toEqual([])
    expect(r.sections.downloads.next.items.map((i) => i.name)).toEqual(['A', 'B'])
  })
  it("parses '3.8/4.0' and '58%'", () => {
    const r = parseWorkbook(book({ PilotTeams: [['VA', 'Team uses', 'Team uses', 3, 6, '58%', '3.8/4.0', null]] }), cur())
    expect(r.errors).toEqual([])
    const t = r.sections.pilot.next.teams[0]
    expect(t.packageAdoptionPct).toBe(58)
    expect(t.satisfaction).toEqual({ score: 3.8, max: 4 })
    const r2 = parseWorkbook(book({ PilotTeams: [['VA', '', '', null, null, '58', 4.6, 5]] }), cur())
    expect(r2.sections.pilot.next.teams[0]).toMatchObject({ packageAdoptionPct: 58, satisfaction: { score: 4.6, max: 5 } })
  })
  it('score above max is error', () => {
    const r = parseWorkbook(book({ PilotTeams: [['VA', '', '', null, null, null, 4.9, 4]] }), cur())
    expect(r.errors[0]).toMatchObject({ sheet: 'PilotTeams', row: 2 })
    expect(r.blocked).toEqual(['pilot'])
  })
  it('using above committed is a warning (legacy TeamStages)', () => {
    const r = parseWorkbook(book({ TeamStages: [['OpenAPI', 'Development', 12, 5, 7, '', '', '']] }), cur())
    expect(r.errors).toEqual([])
    expect(r.warnings.some((w) => w.sheet === 'TeamStages' && /Using 7 มากกว่า Committed 5/.test(w.message))).toBe(true)
    expect(r.sections.pilot.next.teams[0].stages[0]).toMatchObject({ committed: 5, using: 7 })
  })
  it('keeps id on case-insensitive match', () => {
    const r = parseWorkbook(book({ PilotTeams: [['  openapi ', 'Individual uses', 'Team uses', 15, 20, 20, 3.8, 4]] }), cur())
    const t = r.sections.pilot.next.teams[0]
    expect(t.id).toBe('t1')
    expect(r.sections.pilot.changed[0]).toContain('Adoption 13/20 → 15/20')
    expect(r.sections.pilot.added).toEqual([])
  })
  it('TeamStages for unknown team is error', () => {
    const r = parseWorkbook(book({ PilotTeams: [['VA', '', '', null, null, null, null, null]], TeamStages: [['Ghost', 'Test', 1, 1, 1, '', '', '']] }), cur())
    expect(r.errors.some((e) => e.sheet === 'TeamStages' && e.row === 2)).toBe(true)
  })
  it('missing sheet leaves section untouched', () => {
    const r = parseWorkbook(book({ Downloads: [['A', 1]] }), cur())
    expect(Object.keys(r.sections)).toEqual(['downloads'])
  })
  it("weekdays 'Mon,Tue,Wed' -> [1,2,3] and unknown token errors", () => {
    const ok = parseWorkbook(book({ ScheduleRules: [['AI for Business', '2026-11-30', '2027-03-08', 'Mon,Tue,Wed', 1, 38, 12]] }), cur())
    expect(ok.errors).toEqual([])
    expect(ok.sections.training.next.programs[0].schedule.rule.weekdays).toEqual([1, 2, 3])
    const bad = parseWorkbook(book({ ScheduleRules: [['AI for Business', '2026-11-30', '2027-03-08', 'Mon,Funday', 1, 38, 12]] }), cur())
    expect(bad.errors).toHaveLength(1)
  })
  it('holiday with Program * goes global', () => {
    const r = parseWorkbook(book({ ScheduleHolidays: [['*', '2026-12-31', 'Holiday', 'NYE'], ['AI for Business', '2026-12-07', 'NoClass', 'x']] }), cur())
    const t = r.sections.training.next
    expect(t.globalHolidays).toEqual([{ date: '2026-12-31', type: 'Holiday', label: 'NYE' }])
    expect(t.programs[0].schedule.holidays).toHaveLength(1)
  })
  it('similar-name remove+add yields warning', () => {
    const r = parseWorkbook(book({ Certificates: [['AWS AI Practitioner', 'AWS', 'Tanyarat Ruedeesirichot', '2026-10-15', '']] }), cur())
    expect(r.sections.certificates.added).toHaveLength(1)
    expect(r.sections.certificates.removed).toHaveLength(1)
    expect(r.warnings).toHaveLength(1)
    expect(r.warnings[0].sheet).toBe('Certificates')
  })
  it('template round-trip yields no changes', async () => {
    const sample = JSON.parse(JSON.stringify(SAMPLE))
    sample.training.programs[0].schedule.overrides = { B5: { date: '2027-01-06', seats: 10, status: 'Scheduled', note: 'ย้าย' } }
    sample.training.globalHolidays = [{ date: '2026-12-25', type: 'Holiday', label: 'x' }]
    const buf = await buildTemplateBuffer(sample)
    const r = parseWorkbook(buf, sample)
    expect(r.errors).toEqual([])
    expect(Object.keys(r.sections).sort()).toEqual(['certificates', 'downloads', 'pilot', 'training', 'wolfy'])
    for (const s of Object.values(r.sections)) {
      expect(s.added).toEqual([]); expect(s.changed).toEqual([]); expect(s.removed).toEqual([])
    }
    expect(r.sections.training.next.programs[0].schedule.rule.weekdays).toEqual([1, 2, 3])
  })
  it('template with no current uses sample and parses clean', async () => {
    const r = parseWorkbook(await buildTemplateBuffer(), {})
    expect(r.errors).toEqual([])
  })
  it('TargetLearners must be a non-negative integer', () => {
    const ok = parseWorkbook(book({ TrainingPrograms: [['AI for Business', 'x', 'd', 5, 'h', '1,200']] }), cur())
    expect(ok.errors).toEqual([])
    expect(ok.sections.training.next.programs[0].targetLearners).toBe(1200)
    const empty = parseWorkbook(book({ TrainingPrograms: [['AI for Business', 'x', 'd', 5, 'h', '']] }), cur())
    expect(empty.sections.training.next.programs[0].targetLearners).toBeNull()
    for (const bad of ['Business, Product', 12.5, -3]) {
      const r = parseWorkbook(book({ TrainingPrograms: [['AI for Business', 'x', 'd', 5, 'h', bad]] }), cur())
      expect(r.errors.some((e) => e.sheet === 'TrainingPrograms' && /TargetLearners/.test(e.message))).toBe(true)
    }
  })
  it('preserves image fields on name match', () => {
    const r = parseWorkbook(book({
      TrainingPrograms: [[' ai for business', 'new sub', 'd', 5, 'h', 490]],
      JourneySteps: [['AI for Business', 1, 'Learn', 'T2', 'D', '1d', 'W']],
      Certificates: [['aws ai practitioner', 'AWS', 'Tanyart Ruedeesirichot', '2026-10-15', 'https://x']],
    }), cur())
    const p = r.sections.training.next.programs[0]
    expect(p.id).toBe('p1'); expect(p.cover).toEqual(img('cover')); expect(p.journey[0].image).toEqual(img('j1')); expect(p.journey[0].id).toBe('j1')
    const c = r.sections.certificates.next
    expect(c.types[0].logo).toEqual(img('logo')); expect(c.holders[0].photo).toEqual(img('photo')); expect(c.holders[0].proof).toEqual(img('proof')); expect(c.holders[0].id).toBe('h1')
  })
  it('absent child sheet keeps existing sessions', () => {
    const r = parseWorkbook(book({ TrainingPrograms: [['AI for Business', 'x', 'd', 5, 'h', 490]] }), cur())
    expect(r.sections.training.next.programs[0].sessions[0].id).toBe('s1')
    expect(r.sections.training.removed).toEqual([])
  })
  it('unknown program in TrainingSessions is an error', () => {
    const r = parseWorkbook(book({ TrainingSessions: [['Nope', '2026-11-12', 1, 1, 4]] }), cur())
    expect(r.errors[0]).toMatchObject({ sheet: 'TrainingSessions', row: 2 })
    expect(r.blocked).toEqual(['training'])
  })
  it('Excel date cell and ISO string give the same yyyy-mm-dd', () => {
    const d = new Date(Date.UTC(2026, 10, 12))
    const a = parseWorkbook(book({ TrainingSessions: [['AI for Business', d, 10, 5, 4.5]] }), cur())
    const b = parseWorkbook(book({ TrainingSessions: [['AI for Business', '2026-11-12', 10, 5, 4.5]] }), cur())
    expect(a.errors).toEqual([]); expect(b.errors).toEqual([])
    expect(a.sections.training.next.programs[0].sessions[0].date).toBe('2026-11-12')
    expect(b.sections.training.next.programs[0].sessions[0].date).toBe('2026-11-12')
    expect(a.sections.training.changed).toEqual([]) // matched the existing session by date
  })
  it('invalid date text is an error', () => {
    const r = parseWorkbook(book({ TrainingSessions: [['AI for Business', '2026-02-31', 10, 5, 4.5]] }), cur())
    expect(r.errors).toHaveLength(1)
  })
  it('Downloads Area column is optional (old files without it still import)', () => {
    const r = parseWorkbook(book({ Downloads: ['RAW', ['Name', 'Count'], ['A', 1]] }), cur())
    expect(r.errors).toEqual([])
    expect(r.sections.downloads.next.items).toEqual([{ name: 'A', count: 1 }])
  })
  it('Downloads Area is read and trimmed; blank area omitted; >60 chars is an error', () => {
    const r = parseWorkbook(book({ Downloads: [['A', 1, '  QA  '], ['B', 2, '']] }), cur())
    expect(r.sections.downloads.next.items).toEqual([{ name: 'A', count: 1, area: 'QA' }, { name: 'B', count: 2 }])
    const bad = parseWorkbook(book({ Downloads: [['A', 1, 'x'.repeat(61)]] }), cur())
    expect(bad.errors).toHaveLength(1)
  })
  it('Downloads Area change is reported as a change', () => {
    const c = cur(); c.downloads = { items: [{ name: 'A', count: 1, area: 'QA' }] }
    const r = parseWorkbook(book({ Downloads: [['A', 1, 'SIT']] }), c)
    expect(r.sections.downloads.changed).toHaveLength(1)
  })
  it('extra columns are ignored', () => {
    const r = parseWorkbook(book({ Downloads: ['RAW', ['Name', 'Count', 'Extra'], ['A', 1, 'zzz']] }), cur())
    expect(r.errors).toEqual([])
    expect(r.sections.downloads.next.items).toEqual([{ name: 'A', count: 1 }])
  })
  it('blocked lists the section with an error while other sections still import', () => {
    const r = parseWorkbook(book({ Downloads: [['A', 'many']], WolfyFeatures: [['R1', 'F', '', 'Released', 'Q1']] }), cur())
    expect(r.blocked).toEqual(['downloads'])
    expect(r.sections.wolfy.added).toEqual(['F'])
  })
  it('validates enums', () => {
    const r = parseWorkbook(book({ WolfyFeatures: [['R', 'F', '', 'Done', 'Q']], PilotTeams: [['VA', 'Solo', '', null, null, null, null, null]] }), cur())
    expect(r.errors.map((e) => e.sheet).sort()).toEqual(['PilotTeams', 'WolfyFeatures'])
  })
  describe('Pilot_Common + renamed Adoption package row', () => {
    it('reads PilotAgents / PilotSkills; blank = not set; negative or fraction = error', () => {
      const ok = parseWorkbook(book({ Pilot_Common: [[12, null]] }), cur())
      expect(ok.errors).toEqual([])
      expect(ok.sections.pilot.next).toMatchObject({ pilotAgents: 12, pilotSkills: null })
      const bad = parseWorkbook(book({ Pilot_Common: [[-1, 2.5]] }), cur())
      expect(bad.errors.map((e) => e.sheet)).toEqual(['Pilot_Common', 'Pilot_Common'])
    })
    it('a file without Pilot_Common keeps the current common values', () => {
      const c = cur(); c.pilot.pilotAgents = 7; c.pilot.pilotSkills = 9
      const r = parseWorkbook(book({ PilotTeams: [['OpenAPI', 'Individual uses', 'Team uses', 13, 20, 20, 3.8, 4]] }), c)
      expect(r.sections.pilot.next).toMatchObject({ pilotAgents: 7, pilotSkills: 9 })
    })
    it("the metric row is labelled 'Adoption package %' and the old 'AI Package adoption %' still imports", () => {
      expect(PILOT_METRIC_ROWS.find((m) => m.key === 'PackageAdoptionPct').label).toBe('Adoption package %')
      for (const label of ['AI Package adoption %', 'Adoption package %']) {
        const r = parseWorkbook(book({ Pilot_Teams: ['RAW', ['Metric', 'VA'], [label, 42]] }), cur())
        expect(r.errors).toEqual([])
        expect(r.sections.pilot.next.teams[0].packageAdoptionPct).toBe(42)
      }
    })
  })
  describe('review fixes', () => {
    const pctBook = (cell) => {
      const wb = XLSX.utils.book_new()
      const ws = XLSX.utils.aoa_to_sheet([H.PilotTeams, ['VA', '', '', null, null, 0, null, null]])
      ws.F2 = cell
      XLSX.utils.book_append_sheet(wb, ws, 'PilotTeams')
      return XLSX.write(wb, { type: 'array', bookType: 'xlsx', cellStyles: true })
    }
    it('percent-formatted numeric cell 0.58 -> 58, plain 58 -> 58', () => {
      const a = parseWorkbook(pctBook({ t: 'n', v: 0.58, z: '0%' }), cur())
      expect(a.sections.pilot.next.teams[0].packageAdoptionPct).toBe(58)
      const b = parseWorkbook(pctBook({ t: 'n', v: 58 }), cur())
      expect(b.sections.pilot.next.teams[0].packageAdoptionPct).toBe(58)
    })
    it('header-only sheet warns when current has items', () => {
      const c = cur(); c.pilot.teams[0].stages = [{ stage: 'Test', totalSkills: 1, committed: 1, using: 1, evidence: '', notes: '', owner: '' }]
      const r = parseWorkbook(book({ TeamStages: [] }), c)
      expect(r.warnings.some((w) => w.sheet === 'TeamStages')).toBe(true)
      expect(r.sections.pilot.removed).toHaveLength(1)
      const r2 = parseWorkbook(book({ TrainingPrograms: [] }), cur())
      expect(r2.warnings.some((w) => w.sheet === 'TrainingPrograms')).toBe(true)
      const r3 = parseWorkbook(book({ Downloads: [] }), cur())
      expect(r3.warnings).toEqual([])
    })
    it('blank stage counts stay null without error', () => {
      const r = parseWorkbook(book({ PilotTeams: [['OpenAPI', '', '', null, null, null, null, null]], TeamStages: [['OpenAPI', 'Test', null, null, null, '', '', '']] }), cur())
      expect(r.errors).toEqual([])
      expect(r.sections.pilot.next.teams[0].stages[0]).toMatchObject({ totalSkills: null, committed: null, using: null })
    })
    it('session score is validated against the program ScoreMax', () => {
      const a = parseWorkbook(book({ TrainingPrograms: [['AI for Business', '', '', 4, '', '']], TrainingSessions: [['AI for Business', '2026-11-12', 10, 5, 4.9]] }), cur())
      expect(a.errors[0]).toMatchObject({ sheet: 'TrainingSessions', row: 2 })
      expect(a.errors[0].message).toContain('ScoreMax')
      const b = parseWorkbook(book({ TrainingPrograms: [['AI for Business', '', '', 4, '', '']], TrainingSessions: [['AI for Business', '2026-11-12', 10, 5, '4.9/5']] }), cur())
      expect(b.errors).toHaveLength(1)
      const c = parseWorkbook(book({ TrainingSessions: [['AI for Business', '2026-11-12', 10, 5, 4.9]] }), cur())
      expect(c.errors).toEqual([])
    })
    it('rejects prototype-like batch codes', () => {
      const r = parseWorkbook(book({ ScheduleOverrides: [['AI for Business', '__proto__', null, 5, '', '']] }), cur())
      expect(r.errors).toHaveLength(1)
    })
  })
})

describe('certificate credential url', () => {
  it('rejects non-http(s) CredentialUrl with a Thai error', () => {
    const r = parseWorkbook(book({ Certificates: [['AWS AI Practitioner', 'AWS', 'Tanyarat Ruedeesirichot', '2026-10-15', 'javascript:alert(1)']] }), cur())
    expect(r.errors.some((e) => e.sheet === 'Certificates' && /http/.test(e.message))).toBe(true)
  })
  it('accepts https', () => {
    const r = parseWorkbook(book({ Certificates: [['AWS AI Practitioner', 'AWS', 'Tanyarat Ruedeesirichot', '2026-10-15', 'https://x.com/c']] }), cur())
    expect(r.errors.filter((e) => e.sheet === 'Certificates')).toEqual([])
  })
})

describe('legacy workbook guidance', () => {
  const legacy = () => {
    const wb = XLSX.utils.book_new()
    for (const n of ['SDLC2', 'Metric', 'SDLC_Dashboard', 'Wolfy feature', 'Training&Activities', 'Roadmap', 'Certificate']) {
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['a', 'b'], [1, 2]]), n)
    }
    return XLSX.write(wb, { type: 'array', bookType: 'xlsx' })
  }
  it('legacy-only workbook: unrecognised notice + mapping hint, no sections, no errors', () => {
    const r = parseWorkbook(legacy(), cur())
    expect(r.sections).toEqual({})
    expect(r.errors).toEqual([])
    expect(r.notices.some((n) => n.level === 'warn' && n.message.includes('ไม่พบ sheet ที่ระบบรู้จัก') && n.message.includes('ดาวน์โหลด Template'))).toBe(true)
    const hint = r.notices.find((n) => n.level === 'info')
    expect(hint.message).toMatch(/SDLC2.*SDLC_Pilot/)
    expect(hint.message).toMatch(/Metric.*Pilot_Teams/)
    expect(hint.message).toMatch(/Wolfy feature.*WolfyFeatures/)
    expect(hint.message).toMatch(/Training&Activities.*TrainingPrograms/)
    expect(hint.message).toMatch(/Certificate.*Certificates/)
    expect(hint.message).toMatch(/Roadmap.*TMO Roadmap/)
  })
  it('only lists the legacy sheets actually present', () => {
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['a']]), 'Metric')
    const r = parseWorkbook(XLSX.write(wb, { type: 'array', bookType: 'xlsx' }), cur())
    const hint = r.notices.find((n) => n.level === 'info')
    expect(hint.message).toMatch(/Metric/)
    expect(hint.message).not.toMatch(/SDLC2/)
  })
  it('a workbook with a template sheet has no unrecognised notice', () => {
    const r = parseWorkbook(book({ Downloads: [['A', 1]] }), cur())
    expect(r.notices).toEqual([])
  })
  it('unrelated sheet names without legacy ones: warn only, no mapping hint', () => {
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['a']]), 'Foo')
    const r = parseWorkbook(XLSX.write(wb, { type: 'array', bookType: 'xlsx' }), cur())
    expect(r.notices.map((n) => n.level)).toEqual(['warn'])
  })
  it('template README sheet carries the migration mapping', async () => {
    const buf = await buildTemplateBuffer(null)
    const wb = XLSX.read(buf, { type: 'array' })
    const text = XLSX.utils.sheet_to_json(wb.Sheets.README, { header: 1 }).flat().join('\n')
    expect(text).toContain('ย้ายข้อมูลจากไฟล์เดิม')
    for (const [from, to] of [['SDLC2', 'SDLC_Pilot'], ['Metric', 'Pilot_Teams'], ['Wolfy feature', 'WolfyFeatures'], ['Training&Activities', 'TrainingPrograms'], ['Certificate', 'Certificates'], ['Roadmap', 'TMO Roadmap']]) {
      expect(text).toContain(from)
      expect(text).toContain(to)
    }
  })
})

// a sheet whose used range (dimension) starts at Excel row `startRow`, not A1
function offsetSheet(aoa, startRow) {
  const ws = XLSX.utils.aoa_to_sheet(aoa, { origin: `A${startRow}` })
  const r = XLSX.utils.decode_range(ws['!ref'])
  r.s.r = startRow - 1
  ws['!ref'] = XLSX.utils.encode_range(r)
  return ws
}

describe('row numbers with an offset range', () => {
  it('reports the real Excel row when the sheet starts below row 1', () => {
    const wb = XLSX.utils.book_new()
    // header on Excel row 3, data on rows 4-5; row 5 has an empty required Name
    XLSX.utils.book_append_sheet(wb, offsetSheet([H.Downloads, ['A', 1], ['', 2]], 3), 'Downloads')
    const r = parseWorkbook(XLSX.write(wb, { type: 'array', bookType: 'xlsx' }), cur())
    expect(r.errors.length).toBeGreaterThan(0)
    expect(r.errors[0]).toMatchObject({ sheet: 'Downloads', row: 5 })
  })
  it('reports the real row for a bad header too', () => {
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, offsetSheet([['x', 'y']], 3), 'Downloads')
    const r = parseWorkbook(XLSX.write(wb, { type: 'array', bookType: 'xlsx' }), cur())
    expect(r.errors[0]).toMatchObject({ sheet: 'Downloads', row: 3 })
  })
})

// ---------- v2 matrix sheets ----------
const rawBook = (sheets) => {
  const wb = XLSX.utils.book_new()
  for (const [name, aoa, merges] of sheets) {
    const ws = XLSX.utils.aoa_to_sheet(aoa)
    if (merges) ws['!merges'] = merges.map((m) => XLSX.utils.decode_range(m))
    XLSX.utils.book_append_sheet(wb, ws, name)
  }
  return XLSX.write(wb, { type: 'array', bookType: 'xlsx' })
}
const M = PILOT_METRIC_ROWS.map((m) => m.label)
// exactly the layout and values of the user's Template_SDLC_Pilot sheet (title rows, merged team header, totals row)
const USER_SDLC = [
  ['AI ADOPTION COACHING · BY TEAM'], [], [], ['SDLC STAGES IMPLEMENTATION'],
  ['Skill Info', null, 'VA', null, 'OpenAPI', null, 'Capybara', null, 'SME', null, 'Next', null],
  ['Stages', 'Total Current skills', 'Committed', 'Using', 'Committed', 'Using', 'Committed', 'Using', 'Committed', 'Using', 'Committed', 'Using'],
  ['Initiation ', 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  ['Discovery', 12, 2, 2, 1, 1, 1, 1, 1, 1, 2, 2],
  ['Design (HLD, requirement)', 1, 2, 4, 6, 2, 12, 6, 5, 4, 3, 0],
  ['Development', 36, 10, 2, 12, 7, 33, 15, 26, 15, 10, 0],
  ['Test', 4, 0, 2, 4, 0, 4, 0, 3, 3, 2, 0],
  ['Deployment', 1, 0, 4, 1, 1, 0, 0, 0, 0, 1, 0],
  ['Contribution', 0, 0, 4, 0, 0, 0, 0, null, null, 2, 0],
  [null, 56, 14, 18, 24, 11, 50, 22, 35, 23, 20, 2],
]
const USER_MERGES = ['A1:L1', 'A4:L4', 'A5:B5', 'C5:D5', 'E5:F5', 'G5:H5', 'I5:J5', 'K5:L5']
const legacyCur = () => {
  const c = cur()
  c.pilot.teams = ['VA', 'OpenAPI', 'Cabibara', 'SME', 'Next'].map((name, i) => ({ id: `t${i}`, name, order: i, maturityBefore: null, maturityAfter: null,
    actualAdoption: null, packageAdoptionPct: null, satisfaction: null, stages: [{ stage: 'Development', totalSkills: 9, committed: 1, using: 1, evidence: 'ev', notes: 'n', owner: 'o' }] }))
  return c
}

describe('SDLC_Pilot matrix', () => {
  it("imports the user's Template_SDLC_Pilot layout: totals row ignored, Using>Committed warns, shared total", () => {
    const r = parseWorkbook(rawBook([['SDLC_Pilot', USER_SDLC, USER_MERGES]]), legacyCur())
    expect(r.errors).toEqual([])
    const teams = r.sections.pilot.next.teams
    expect(teams.map((t) => t.name)).toEqual(['VA', 'OpenAPI', 'Cabibara', 'SME', 'Next', 'Capybara'])
    const va = teams[0]
    expect(va.stages.map((s) => s.stage)).toEqual(['Initiation', 'Discovery', 'Design (HLD, requirement)', 'Development', 'Test', 'Deployment', 'Contribution'])
    expect(va.stages[2]).toMatchObject({ totalSkills: 1, committed: 2, using: 4 })
    expect(va.stages[3]).toMatchObject({ totalSkills: 36, committed: 10, using: 2, evidence: 'ev', notes: 'n', owner: 'o' })
    expect(va.id).toBe('t0')
    // SME Contribution is blank in the file -> no row
    expect(teams[3].stages.map((s) => s.stage)).not.toContain('Contribution')
    // every team stores the same total per stage
    for (const t of teams) for (const st of t.stages) if (st.stage === 'Development') expect(st.totalSkills).toBe(36)
    expect(r.warnings.some((w) => w.sheet === 'SDLC_Pilot' && /VA.*Design.*Using 4 มากกว่า Committed 2/.test(w.message))).toBe(true)
    expect(r.warnings.some((w) => /Capybara/.test(w.message) && /Cabibara/.test(w.message))).toBe(true)
    // Cabibara is not in the matrix: its stage rows are cleared (sheet is the full version)
    expect(teams[2].stages).toEqual([])
  })
  it('the sheet name Template_SDLC_Pilot is accepted as SDLC_Pilot', () => {
    const r = parseWorkbook(rawBook([['Template_SDLC_Pilot', USER_SDLC, USER_MERGES]]), legacyCur())
    expect(r.errors).toEqual([])
    expect(r.sections.pilot.next.teams).toHaveLength(6)
  })
  it('single-row header "<Team> Committed / <Team> Using" also parses', () => {
    const r = parseWorkbook(rawBook([['SDLC_Pilot', [
      ['Stage', 'Total skills', 'VA Committed', 'VA Using', 'OpenAPI · Committed', 'OpenAPI · Using'],
      ['Development', 13, 10, 4, 12, 7], ['รวม', 13, 10, 4, 12, 7],
    ]]]), legacyCur())
    expect(r.errors).toEqual([])
    expect(r.sections.pilot.next.teams.find((t) => t.name === 'OpenAPI').stages).toEqual([
      { stage: 'Development', totalSkills: 13, committed: 12, using: 7, evidence: 'ev', notes: 'n', owner: 'o' }])
  })
  it('unknown stage, duplicate stage and a team missing from Pilot_Teams are errors', () => {
    const teamsSheet = [['Metric', 'VA'], ...M.map((l) => [l, null])]
    const r = parseWorkbook(rawBook([
      ['Pilot_Teams', teamsSheet],
      ['SDLC_Pilot', [['Stage', 'Total skills', 'VA', null, 'Ghost', null], [null, null, 'Committed', 'Using', 'Committed', 'Using'],
        ['Planning', 1, 1, 1, 1, 1], ['Test', 1, 1, 1, 1, 1], ['test', 1, 1, 1, 1, 1]]],
    ]), legacyCur())
    const msgs = r.errors.filter((e) => e.sheet === 'SDLC_Pilot').map((e) => e.message).join('\n')
    expect(msgs).toMatch(/Ghost/)
    expect(msgs).toMatch(/Planning/)
    expect(msgs).toMatch(/ซ้ำ/)
    expect(r.blocked).toContain('pilot')
  })
})

describe('Pilot_Teams matrix', () => {
  const sheet = (cols) => [['Metric', ...cols.map((c) => c[0])], ...M.map((l, i) => [l, ...cols.map((c) => c[i + 1])])]
  it('rows = metrics, columns = teams; aliases for maturity', () => {
    const r = parseWorkbook(rawBook([['Pilot_Teams', sheet([
      ['  open  api ', 'Individual AI Used', 'Team Uses', 13, 20, '20%', 3.8, 4],
      ['New Team', 'individual uses', 'team uses', null, null, null, '4.6/5', null],
    ])]]), cur())
    expect(r.errors).toEqual([])
    const [a, b] = r.sections.pilot.next.teams
    expect(a).toMatchObject({ name: 'open api', maturityBefore: 'Individual uses', maturityAfter: 'Team uses', actualAdoption: { used: 13, total: 20 }, packageAdoptionPct: 20, satisfaction: { score: 3.8, max: 4 } })
    expect(b).toMatchObject({ name: 'New Team', actualAdoption: null, satisfaction: { score: 4.6, max: 5 } })
  })
  it('errors carry the metric row and the team name', () => {
    const r = parseWorkbook(rawBook([['Pilot_Teams', sheet([['VA', 'Solo', '', 9, 3, null, null, null]])]]), cur())
    expect(r.errors.find((e) => /Maturity/.test(e.message))).toMatchObject({ sheet: 'Pilot_Teams', row: 2 })
    expect(r.errors.find((e) => /AdoptionUsed|ใช้แล้ว/.test(e.message)).message).toMatch(/VA/)
  })
  it("accepts the user's Metric sheet shape (title rows, long labels, notes column)", () => {
    const r = parseWorkbook(rawBook([['Pilot_Teams', [
      ['AI ADOPTION COACHING · BY TEAM'], [],
      ['Metric', 'VA', 'OpenAPI'],
      ['AI Maturity Level (Before)', 'Team Uses', 'Individual AI Used', null, ' เอามาจาก survey'],
      ['AI Maturity Level (After)', 'Team Uses', 'Individual AI Used', null, ' เอามาจาก survey'],
      ['AI Satisfaction Score', '3.8/4.0', '3.8/4.0', null, 'กรอกมือ'],
    ]]]), cur())
    expect(r.errors).toEqual([])
    expect(r.sections.pilot.next.teams.map((t) => [t.name, t.maturityBefore, t.satisfaction])).toEqual([
      ['VA', 'Team uses', { score: 3.8, max: 4 }], ['OpenAPI', 'Individual uses', { score: 3.8, max: 4 }]])
  })
  it('near-duplicate team rename still warns (Cabibara vs Capybara)', () => {
    const c = legacyCur()
    const r = parseWorkbook(rawBook([['Pilot_Teams', sheet(['VA', 'OpenAPI', 'Capybara', 'SME', 'Next'].map((n) => [n]))]]), c)
    expect(r.warnings.some((w) => w.sheet === 'Pilot_Teams' && /Capybara/.test(w.message) && /Cabibara/.test(w.message))).toBe(true)
  })
})

describe('import aliases and clean-up', () => {
  it("Wolfy 'Up coming' -> Upcoming, double spaces trimmed, 'Name\\n- description' split", () => {
    const r = parseWorkbook(book({ WolfyFeatures: [
      ['Release 2.0', 'User story  Curator \n- Interative chat & canvas to refine PRDs', '', 'Developing', 'Q1 2027'],
      ['N/A', 'Task Splitter', '', 'Up coming', ''],
      ['R', 'Keep\n- this', 'own description', 'upcoming', ''],
    ] }), cur())
    expect(r.errors).toEqual([])
    const f = r.sections.wolfy.next.features
    expect(f[0]).toMatchObject({ name: 'User story Curator', description: 'Interative chat & canvas to refine PRDs' })
    expect(f[1].status).toBe('Upcoming')
    expect(f[2]).toMatchObject({ name: 'Keep - this', description: 'own description', status: 'Upcoming' })
  })
})

describe('template v2 layout', () => {
  it('has README, Pilot_Teams, SDLC_Pilot first and no legacy pilot sheets', async () => {
    const wb = XLSX.read(await buildTemplateBuffer(null), { type: 'array' })
    expect(wb.SheetNames.slice(0, 3)).toEqual(['README', 'Pilot_Teams', 'SDLC_Pilot'])
    expect(wb.SheetNames).not.toContain('PilotTeams')
    expect(wb.SheetNames).not.toContain('TeamStages')
    const pt = XLSX.utils.sheet_to_json(wb.Sheets.Pilot_Teams, { header: 1 })
    expect(pt[0][0]).toBe('Metric')
    expect(pt.slice(1).map((r) => r[0])).toEqual(M)
    const sp = XLSX.utils.sheet_to_json(wb.Sheets.SDLC_Pilot, { header: 1, defval: null })
    expect(sp[0].slice(0, 3)).toEqual(['Stage', 'Total skills', 'VA'])
    expect(sp[1].slice(2, 4)).toEqual(['Committed', 'Using'])
  })
})
