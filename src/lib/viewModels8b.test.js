import { describe, it, expect } from 'vitest'
import { trainingVM, targetLearnersText, trainingSummaryVM, wolfyVM, certVM } from './viewModels8b.js'

const hol = (type, label, ...dates) => dates.map((date) => ({ date, type, label }))
const AI4B = () => ({
  id: 'p1', name: 'AI for Business', scoreMax: 5, targetLearners: '490 คน', subtitle: 'Hands-on', dateText: 'Nov 2026 - Mar 2027',
  sessions: [], journey: [],
  schedule: {
    rule: { startDate: '2026-11-30', endDate: '2027-03-08', weekdays: [1, 2, 3], batchesPerDay: 1, totalBatches: 38, seatsPerBatch: 12 },
    holidays: [...hol('Holiday', 'หยุด', '2026-12-07', '2026-12-10', '2026-12-31', '2027-01-01', '2027-02-22'),
      ...hol('NoClass', 'MVP Summit', '2027-03-15', '2027-03-16', '2027-03-17', '2027-03-22', '2027-03-23', '2027-03-24')],
    overrides: { B1: { status: 'Done' } },
  },
})
const cell = (m, day) => m.cells.find((c) => c && c.day === day)

describe('learner progress (target vs attended)', () => {
  it('attended = sum of session attendees, pct of the target', () => {
    const p = { ...AI4B(), targetLearners: 490, sessions: [{ date: '2026-11-30', attendees: 12 }, { date: '2026-12-01', attendees: 11 }, { date: '2026-12-02' }] }
    expect(trainingVM(p, []).kpis.progress).toEqual({ attended: 23, target: 490, pct: 5 })
    expect(trainingVM({ ...p, targetLearners: null }, []).kpis.progress).toEqual({ attended: 23, target: null, pct: null })
    expect(trainingVM({ ...p, targetLearners: 10 }, []).kpis.progress.pct).toBe(100) // capped
    expect(trainingVM({ ...p, sessions: [] }, []).kpis.progress).toEqual({ attended: 0, target: 490, pct: 0 })
  })
})

describe('targetLearners', () => {
  it('numeric value feeds the KPI, legacy strings still parse their first number', () => {
    expect(trainingVM({ ...AI4B(), targetLearners: 1200 }, []).kpis.learners).toBe(1200)
    expect(trainingVM({ ...AI4B(), targetLearners: 0 }, []).kpis.learners).toBe(0)
    expect(trainingVM({ ...AI4B(), targetLearners: '1,200 คน' }, []).kpis.learners).toBe(1200)
    expect(trainingVM({ ...AI4B(), targetLearners: 'Business, Product' }, []).kpis.learners).toBeNull()
    expect(trainingVM({ ...AI4B(), targetLearners: null }, []).kpis.learners).toBeNull()
  })
  it('targetLearnersText formats numbers and passes legacy text', () => {
    expect(targetLearnersText(490)).toBe('490 คน')
    expect(targetLearnersText(1200)).toBe('1,200 คน')
    expect(targetLearnersText(0)).toBe('0 คน')
    expect(targetLearnersText('Business, Ops')).toBe('Business, Ops')
    expect(targetLearnersText(null)).toBe('')
    expect(targetLearnersText('  ')).toBe('')
  })
})

describe('trainingVM', () => {
  const vm = trainingVM(AI4B(), [])
  it('kpis', () => {
    expect(vm.kpis.durationWeeks).toBe(15)
    expect(vm.kpis.learners).toBe(490)
    expect(vm.kpis.batches).toEqual({ total: 38, done: 1, remaining: 37 })
    expect(vm.kpis.satisfaction).toBeNull()
  })
  it('months span Nov 2026..Mar 2027 in one page', () => {
    expect(vm.months.map((m) => m.key)).toEqual(['2026-11', '2026-12', '2027-01', '2027-02', '2027-03'])
    expect(vm.pages).toHaveLength(1)
    expect(vm.pages[0]).toHaveLength(5)
    expect(vm.months[1].labelBE).toBe('ธันวาคม 2569')
    expect(vm.months[1].count).toBe(vm.schedule.byMonth['2026-12'])
  })
  it('flags holidays and no-class days, no batch on holiday', () => {
    const dec = vm.months[1]
    expect(cell(dec, 7).holiday).toEqual({ type: 'Holiday', label: 'หยุด' })
    expect(cell(dec, 7).batches).toEqual([])
    expect(cell(vm.months[4], 15).holiday.type).toBe('NoClass')
    expect(cell(dec, 1).batches[0]).toMatchObject({ code: expect.stringMatching(/^B\d+$/), seats: 12, status: 'Scheduled', conflict: false })
  })
  it('Mon-first leading blanks', () => {
    // 2026-11-01 is Sunday -> 6 blanks; 2026-12-01 Tuesday -> 1
    expect(vm.months[0].cells.findIndex((c) => c)).toBe(6)
    expect(vm.months[1].cells.findIndex((c) => c)).toBe(1)
    const aug = trainingVM({ ...AI4B(), schedule: { ...AI4B().schedule, rule: { ...AI4B().schedule.rule, startDate: '2027-08-02', endDate: '2027-08-20' } } }, [])
    expect(aug.months[0].cells.findIndex((c) => c)).toBe(6) // 2027-08-01 Sunday
    const jun = trainingVM({ schedule: { rule: { startDate: '2026-06-01', endDate: '2026-06-10', weekdays: [1], batchesPerDay: 1, totalBatches: 2, seatsPerBatch: 5 }, holidays: [], overrides: {} } }, [])
    expect(jun.months[0].cells.findIndex((c) => c)).toBe(0) // 2026-06-01 Monday
  })
  it('footer', () => {
    expect(vm.footer.done).toBe(1)
    expect(vm.footer.busiestMonth.count).toBe(Math.max(...Object.values(vm.schedule.byMonth)))
    expect(vm.footer.busiestMonth.label).toMatch(/\d{2}$/)
    expect(vm.footer.seatsBooked).toBe(38 * 12)
    expect(vm.footer.seatsTotal).toBe(38 * 12)
    expect(vm.footer.holidays).toBe(2) // Mon 2026-12-07 and Mon 2027-02-22 only (others fall on Thu/Fri)
    expect(vm.footer.noClass).toBe(6)
  })
  it('holidays count ignores dates outside range or off class weekdays, dedups by date', () => {
    const p = AI4B()
    p.schedule.holidays.push({ date: '2026-12-07', type: 'Holiday', label: 'dup' }, { date: '2027-04-05', type: 'Holiday', label: 'out' })
    const v = trainingVM(p, hol('Holiday', 'g', '2026-12-08'))
    expect(v.footer.holidays).toBe(3)
  })
  it('merges global holidays', () => {
    const g = trainingVM(AI4B(), hol('Holiday', 'ชาติ', '2026-12-08'))
    expect(cell(g.months[1], 8).holiday.label).toBe('ชาติ')
    expect(cell(g.months[1], 8).batches).toEqual([])
  })
  it('chunks more than 6 months into pages', () => {
    const p = AI4B()
    p.schedule = { rule: { startDate: '2026-11-30', endDate: '2027-06-30', weekdays: [1], batchesPerDay: 1, totalBatches: 30, seatsPerBatch: 10 }, holidays: [], overrides: {} }
    const v = trainingVM(p, [])
    expect(v.months).toHaveLength(8)
    expect(v.pages.map((x) => x.length)).toEqual([6, 2])
  })
  it('null schedule -> empty', () => {
    const v = trainingVM({ id: 'x', name: 'X', schedule: null }, [])
    expect(v.months).toEqual([])
    expect(v.pages).toEqual([])
    expect(v.kpis.durationWeeks).toBeNull()
    expect(v.kpis.batches).toEqual({ total: 0, done: 0, remaining: 0 })
    expect(v.footer.busiestMonth).toBeNull()
  })
  it('satisfaction is mean of session scores', () => {
    const p = AI4B()
    p.sessions = [{ id: 'a', date: '2026-11-12', attendees: 21, respondents: 12, score: 4.83 }, { id: 'b', date: '2026-11-13', attendees: 33, respondents: 20, score: 3.5 }, { id: 'c', date: 'x', attendees: 5, respondents: null, score: null }]
    const s = trainingVM(p, []).kpis.satisfaction
    expect(s).toEqual({ score: 4.17, max: 5, respondents: 32, attendees: 59 })
  })
  it('journey sorted, decision step becomes gate', () => {
    const p = AI4B()
    p.journey = [{ id: 'j2', stepNo: 2, phase: 'Decision', title: 'จุดตัดสินใจหลัง Step 1', description: 'Grant license', duration: '', format: '', image: null },
      { id: 'j1', stepNo: 1, phase: 'Build skill', title: 'Onsite', description: 'd', duration: '1 วัน', format: 'onsite', image: null }]
    const v = trainingVM(p, [])
    expect(v.journey.map((j) => j.id)).toEqual(['j1'])
    expect(v.gate).toMatchObject({ title: 'จุดตัดสินใจหลัง Step 1', description: 'Grant license' })
    expect(trainingVM({ ...AI4B(), journey: [] }, []).gate).toBeNull()
  })
})

describe('trainingSummaryVM', () => {
  const t = {
    programs: [
      { id: 'a', name: 'A', subtitle: 's', dateText: 'd', scoreMax: 4, sessions: [{ id: '1', attendees: 10, respondents: 8, score: 3.8 }, { id: '2', attendees: 20, respondents: 10, score: 4 }] },
      { id: 'b', name: 'B', scoreMax: 5, sessions: [{ id: '3', attendees: null, respondents: null, score: 5 }] },
      { id: 'c', name: 'C', sessions: [] },
    ],
  }
  const vm = trainingSummaryVM(t)
  it('kpis', () => {
    expect(vm.kpis.programs).toBe(3)
    expect(vm.kpis.sessions).toBe(3)
    expect(vm.kpis.attendees).toBe(30)
    expect(vm.kpis.avgScore4).toBe(3.93) // (3.8/4 + 4/4 + 5/5)/3*4
  })
  it('cards', () => {
    expect(vm.cards[0]).toMatchObject({ id: 'a', sessionCount: 2, attendees: 30, respondents: 18, score: { value: 3.9, max: 4 }, sessionScores: [3.8, 4] })
    expect(vm.cards[1].attendees).toBeNull()
    expect(vm.cards[2].score).toBeNull()
  })
  it('null training', () => {
    expect(trainingSummaryVM(null).cards).toEqual([])
    expect(trainingSummaryVM(null).kpis.avgScore4).toBeNull()
  })
})

const WF = () => ({
  currentVersion: '1.5.6', highlight: 'Curator',
  features: [
    { id: '1', release: 'MVP 1.0', name: 'Epic', description: '', status: 'Released', quarter: '' },
    { id: '2', release: 'MVP 1.0', name: 'KB', description: '', status: 'Released', quarter: '' },
    { id: '3', release: 'Version 1.5', name: 'Chat', description: '', status: 'Released', quarter: '' },
    { id: '4', release: 'Version 1.5', name: 'Confluence', description: '', status: 'Released', quarter: '' },
    { id: '5', release: 'Version 1.5', name: 'History', description: '', status: 'Released', quarter: '' },
    { id: '6', release: 'Version 1.5', name: 'ACL', description: '', status: 'Released', quarter: '' },
    { id: '7', release: 'Version 2.0', name: 'Curator', description: 'desc', status: 'Developing', quarter: 'Q1 2027' },
    { id: '8', release: 'Version 2.0', name: 'Product ACL', description: '', status: 'Developing', quarter: 'Q1 2027' },
    { id: '9', release: '', name: 'Impact', description: '', status: 'Upcoming', quarter: '' },
    { id: '10', release: 'N/A', name: 'Splitter', description: '', status: 'Upcoming', quarter: '' },
  ],
})
describe('wolfyVM', () => {
  const vm = wolfyVM(WF())
  it('progress', () => expect(vm.progress).toEqual({ Released: 6, Developing: 2, Upcoming: 2, total: 10 }))
  it('current', () => expect(vm.current).toEqual({ version: '1.5.6', highlight: 'Curator' }))
  it('columns and release grouping in first-seen order', () => {
    expect(vm.columns.map((c) => c.status)).toEqual(['Released', 'Developing', 'Upcoming'])
    expect(vm.columns[0].releases.map((r) => [r.release, r.features.length])).toEqual([['MVP 1.0', 2], ['Version 1.5', 4]])
    expect(vm.columns[1].target).toBe('Q1 2027')
    expect(vm.columns[2].releases).toHaveLength(1)
    expect(vm.columns[2].releases[0].release).toBe('')
    expect(vm.columns[2].releases[0].features).toHaveLength(2)
    expect(vm.columns[0].target).toBeNull()
  })
  it('isNew vs prev by name', () => {
    expect(vm.columns[0].releases[0].features[0].isNew).toBe(false)
    const prev = WF(); prev.features = prev.features.filter((f) => f.name !== 'Curator')
    const v = wolfyVM(WF(), prev)
    expect(v.columns[1].releases[0].features.map((f) => f.isNew)).toEqual([true, false])
  })
  it('null wolfy', () => {
    const v = wolfyVM(null)
    expect(v.progress.total).toBe(0)
    expect(v.columns.every((c) => c.count === 0)).toBe(true)
  })
})

const CERT = () => ({
  types: [
    { id: 'g', name: 'Generative AI Leader', provider: 'Google Cloud', logo: null },
    { id: 'a', name: 'AI Practitioner', provider: 'AWS', logo: { storagePath: 'x' } },
    { id: 'z', name: 'Empty Type', provider: 'AWS', logo: null },
  ],
  holders: [
    { id: '1', typeId: 'g', holder: 'Pisit', date: '2026-08-10', photo: { storagePath: 'p' }, proof: { storagePath: 'q' }, credentialUrl: '' },
    { id: '2', typeId: 'g', holder: 'Supakit', date: '2026-09-10', photo: null, proof: { storagePath: 'q' }, credentialUrl: '' },
    { id: '3', typeId: 'g', holder: 'Tinnapat', date: '2026-11-10', photo: null, proof: { storagePath: 'q' }, credentialUrl: '' },
    { id: '4', typeId: 'g', holder: 'Pornpan', date: '2026-11-11', photo: null, proof: null, credentialUrl: '' },
    { id: '5', typeId: 'a', holder: 'Saranya', date: '2026-07-10', photo: null, proof: { storagePath: 'q' }, credentialUrl: '' },
    { id: '6', typeId: 'a', holder: 'Tanyarat', date: '2026-10-10', photo: null, proof: null, credentialUrl: '' },
  ],
})
describe('certVM', () => {
  const vm = certVM(CERT())
  it('totals', () => {
    expect(vm.total).toBe(6)
    expect(vm.byProvider.map((p) => [p.provider, p.count])).toEqual([['Google Cloud', 4], ['AWS', 2]])
    expect(vm.byProvider[0].typeNames).toEqual(['Generative AI Leader'])
    expect(vm.withProof).toEqual({ have: 4, total: 6 })
  })
  it('groups sorted by count then name, empty omitted', () => {
    expect(vm.groups.map((g) => [g.type.name, g.holders.length])).toEqual([['Generative AI Leader', 4], ['AI Practitioner', 2]])
    expect(vm.groups[0].holders[0]).toMatchObject({ id: '1', holder: 'Pisit', isNew: false })
  })
  it('isNew vs prev (type+name, trim, case-insensitive)', () => {
    const prev = CERT(); prev.holders = prev.holders.filter((h) => h.id !== '3' && h.id !== '4'); prev.holders[0].holder = '  PISIT '
    const v = certVM(CERT(), prev)
    expect(v.groups[0].holders.map((h) => h.isNew)).toEqual([false, false, true, true])
  })
  it('null', () => {
    expect(certVM(null)).toMatchObject({ total: 0, groups: [], withProof: { have: 0, total: 0 } })
  })
})

describe('certVM holder order', () => {
  it('lists holders by date, oldest first; no date last; equal dates keep input order', () => {
    const certs = { types: [{ id: 't', name: 'T' }], holders: [
      { id: 'a', typeId: 't', holder: 'A', date: '2026-11-24' }, { id: 'b', typeId: 't', holder: 'B', date: '' },
      { id: 'c', typeId: 't', holder: 'C', date: '2026-09-16' }, { id: 'd', typeId: 't', holder: 'D', date: '2026-09-16' },
    ] }
    expect(certVM(certs).groups[0].holders.map((h) => h.id)).toEqual(['c', 'd', 'a', 'b'])
  })
})

describe('trainingSummaryVM target learners over all programs', () => {
  it('sums target and attended only over programs that have a target', () => {
    const training = { programs: [
      { id: 'a', name: 'A', targetLearners: 100, sessions: [{ attendees: 40 }, { attendees: 39 }] },
      { id: 'b', name: 'B', targetLearners: null, sessions: [{ attendees: 45 }] },
      { id: 'c', name: 'C', targetLearners: 199, sessions: [{ attendees: 199 }] },
    ] }
    const t = trainingSummaryVM(training).kpis.target
    expect(t).toEqual({ goal: 299, attended: 278, pct: 93, programsWithGoal: 2, programs: 3 })
  })
  it('no targets at all gives goal 0 and no percentage', () => {
    expect(trainingSummaryVM({ programs: [{ id: 'a', name: 'A', sessions: [{ attendees: 5 }] }] }).kpis.target).toMatchObject({ goal: 0, pct: null, programsWithGoal: 0 })
  })
})

describe('sessionsOverride', () => {
  const t = (o) => ({ programs: [{ id: 'a', name: 'A', sessionsOverride: o, sessions: [{ attendees: 5 }, { attendees: 6 }] }] })
  it('replaces the counted sessions on the card and in the KPI; blank keeps the count; 0 is a real value', () => {
    expect(trainingSummaryVM(t(12)).cards[0].sessionCount).toBe(12)
    expect(trainingSummaryVM(t(12)).kpis.sessions).toBe(12)
    expect(trainingSummaryVM(t(null)).cards[0].sessionCount).toBe(2)
    expect(trainingSummaryVM(t(0)).cards[0].sessionCount).toBe(0)
  })
})
