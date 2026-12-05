import { describe, it, expect } from 'vitest'
import { parseSeedSampleArgs, buildCurrent, buildSnapshots, buildAiSdlc, SNAPSHOT_SPECS } from './sampleData.js'
import { validatePilotTeam, validateWolfy, validateDownloads, validateCerts, validateTraining, validateSchedule } from '../src/lib/validators.js'
import { generateSchedule } from '../src/lib/schedule.js'
import { downloadsVM } from '../src/lib/downloadsVM.js'
import { summarizeAiSdlc } from '../functions/lib/aiSdlc.js'

describe('parseSeedSampleArgs', () => {
  it('production requires --yes; emulator does not', () => {
    expect(parseSeedSampleArgs([], {})).toMatchObject({ ok: true, refuse: true, emulator: false, project: 'wolfy-481609', db: 'tmo-dashboard' })
    expect(parseSeedSampleArgs(['--yes'], {}).refuse).toBe(false)
    expect(parseSeedSampleArgs([], { FIRESTORE_EMULATOR_HOST: '127.0.0.1:8080' })).toMatchObject({ refuse: false, emulator: true })
  })
  it('only the tmo-dashboard db; flags parsed; junk rejected', () => {
    expect(parseSeedSampleArgs(['--db', 'ai-agent-lib']).ok).toBe(false)
    expect(parseSeedSampleArgs(['--db=tmo-dashboard', '--force']).force).toBe(true)
    expect(parseSeedSampleArgs(['--clear']).clear).toBe(true)
    expect(parseSeedSampleArgs(['--clear', '--force']).ok).toBe(false)
    expect(parseSeedSampleArgs(['--project']).ok).toBe(false)
    expect(parseSeedSampleArgs(['x']).ok).toBe(false)
  })
})

describe('buildCurrent', () => {
  const c = buildCurrent()
  it('pilot: 5 teams with all 7 stages, /4 and /5 satisfaction, valid', () => {
    expect(c.pilot.teams.map((t) => t.name)).toEqual(['VA', 'OpenAPI', 'Capybara', 'SME', 'Next'])
    for (const t of c.pilot.teams) {
      expect(t.stages.map((s) => s.stage)).toEqual(c.pilot.stages)
      expect(validatePilotTeam(t, c.pilot.teams).hasError).toBe(false)
    }
    expect(new Set(c.pilot.teams.map((t) => t.satisfaction.max))).toEqual(new Set([4, 5]))
  })
  it('training: 6 programs, AI for Business journey 4 + schedule rule, valid', () => {
    expect(c.training.programs).toHaveLength(6)
    const p = c.training.programs.find((x) => x.name === 'AI for Business')
    expect(p.journey).toHaveLength(4)
    expect(p.schedule.rule).toEqual({ startDate: '2026-11-30', endDate: '2027-03-08', weekdays: [1, 2, 3], batchesPerDay: 1, totalBatches: 38, seatsPerBatch: 12 })
    expect(p.schedule.holidays.some((h) => h.type === 'NoClass' && h.label === 'MVP Summit')).toBe(true)
    const statuses = Object.values(p.schedule.overrides).map((o) => o.status)
    expect(statuses).toContain('Done'); expect(statuses).toContain('Cancelled')
    expect(validateTraining(c.training).hasError).toBe(false)
    const v = validateSchedule(p.schedule, c.training.globalHolidays)
    expect(v.hasError).toBe(false); expect(v.orphans).toEqual([])
    expect(generateSchedule(p.schedule, []).batches).toHaveLength(38)
  })
  it('wolfy, certificates, downloads valid; tmoRoadmap null', () => {
    expect(c.wolfy.currentVersion).toBe('1.5.6'); expect(c.wolfy.features).toHaveLength(10)
    expect(validateWolfy(c.wolfy).hasError).toBe(false)
    expect(c.certificates.types).toHaveLength(2); expect(c.certificates.holders).toHaveLength(6)
    expect(validateCerts(c.certificates).hasError).toBe(false)
    expect(validateDownloads(c.downloads).hasError).toBe(false)
    expect(c.downloads.items.length).toBeGreaterThanOrEqual(14)
    expect(downloadsVM(c.downloads).areas.length + downloadsVM(c.downloads).otherAreasCount).toBeGreaterThanOrEqual(6)
    expect(c.tmoRoadmap).toBeNull()
  })
})

describe('buildSnapshots / aiSdlc', () => {
  it('aiSdlc matches summarizeAiSdlc output keys and totals', () => {
    const a = buildAiSdlc()
    expect(Object.keys(a).sort()).toEqual(Object.keys(summarizeAiSdlc([], [])).sort())
    expect(a.agents + a.skills).toBe(a.total)
    expect(a.status.ru + a.status.pilot + a.status.ip + a.status.td).toBe(a.total)
  })
  it('3 manual snapshots with growing numbers and valid sections', () => {
    const cur = buildCurrent()
    const s = buildSnapshots(cur)
    expect(s.map((x) => x.doc.label)).toEqual(['ตัวอย่าง ก.ย. 2026', 'ตัวอย่าง ต.ค. 2026', 'ตัวอย่าง พ.ย. 2026'])
    expect(s.map((x) => new Date(x.takenAtIso).toISOString())).toEqual(SNAPSHOT_SPECS.map((x) => x.takenAtIso))
    const tot = (d) => downloadsVM(d.downloads).total
    expect(tot(s[0].doc.data)).toBeLessThan(tot(s[1].doc.data))
    expect(tot(s[2].doc.data)).toBeLessThan(tot(cur))
    for (const x of s) {
      expect(x.doc).toMatchObject({ kind: 'manual', takenBy: 'seed-sample' })
      expect(Object.keys(x.doc.data).sort()).toEqual(['aiSdlc', 'certificates', 'downloads', 'pilot', 'tmoRoadmap', 'training', 'wolfy'])
      for (const t of x.doc.data.pilot.teams) expect(validatePilotTeam(t).hasError).toBe(false)
      expect(validateTraining(x.doc.data.training).hasError).toBe(false)
    }
  })
})
