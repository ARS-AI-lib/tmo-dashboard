import { describe, it, expect } from 'vitest'
import * as XLSX from 'xlsx'
import { parseWorkbook } from './parse.js'
import { buildTemplateBuffer, SAMPLE } from './template.js'
import { TEMPLATE_PAGES, SECTION_LABEL, pageImportSheets, sheetsForPage } from './sheets.js'
import { templateFileName, bangkokDate, staleSections, defaultPicked, formatBangkokTime, STAMP_TAG } from './stamp.js'

const sample = () => {
  const s = JSON.parse(JSON.stringify(SAMPLE))
  s.training.programs[0].schedule.overrides = { B5: { date: '2027-01-06', seats: 10, status: 'Scheduled', note: 'ย้าย' } }
  s.training.globalHolidays = [{ date: '2026-12-25', type: 'Holiday', label: 'x' }]
  return s
}
const AT = new Date('2026-12-05T03:00:00Z')
const meta = (at = AT, by = 'a@arise.tech') => Object.fromEntries(Object.keys(SECTION_LABEL).map((k) => [k, { updatedAt: at, updatedBy: by }]))

describe('section -> sheets mapping (one place)', () => {
  it('maps every manage page to its sheets', () => {
    expect(sheetsForPage('pilot')).toEqual(['Pilot_Teams', 'SDLC_Pilot', 'Pilot_Common'])
    expect(sheetsForPage('training')).toEqual(['TrainingPrograms', 'TrainingSessions', 'JourneySteps'])
    expect(sheetsForPage('schedule')).toEqual(['ScheduleRules', 'ScheduleHolidays', 'ScheduleOverrides'])
    expect(sheetsForPage('wolfy')).toEqual(['WolfyInfo', 'WolfyFeatures'])
    expect(sheetsForPage('certificates')).toEqual(['Certificates'])
    expect(sheetsForPage('downloads')).toEqual(['Downloads'])
    expect(TEMPLATE_PAGES.schedule.section).toBe('training')
    expect(Object.values(TEMPLATE_PAGES).every((p) => /^[A-Za-z]+$/.test(p.slug))).toBe(true)
  })
  it('import scope includes aliases and legacy sheets of the page', () => {
    expect(pageImportSheets('pilot')).toEqual(expect.arrayContaining(['Pilot_Teams', 'SDLC_Pilot', 'Template_SDLC_Pilot', 'PilotTeams', 'TeamStages']))
    expect(pageImportSheets('schedule')).not.toContain('TrainingPrograms')
  })
})

describe('filename builder (Asia/Bangkok date)', () => {
  it('uses the Bangkok calendar date', () => {
    expect(bangkokDate(new Date('2026-12-05T17:30:00Z'))).toBe('2026-12-06') // 00:30 Bangkok
    expect(bangkokDate(new Date('2026-12-05T16:59:00Z'))).toBe('2026-12-05')
    expect(templateFileName('pilot', new Date('2026-12-05T17:30:00Z'))).toBe('TMO_Pilot_2026-12-06.xlsx')
    expect(templateFileName('schedule', AT)).toBe('TMO_Schedule_2026-12-05.xlsx')
    expect(templateFileName(null, AT)).toBe('TMO_All_2026-12-05.xlsx')
  })
  it('formats a time in Bangkok', () => {
    expect(formatBangkokTime(new Date('2026-12-05T17:30:00Z'))).toBe('6 ธ.ค. 2026 00:30')
  })
})

describe('per-section template', () => {
  it.each(Object.keys(TEMPLATE_PAGES))('%s: README + only its sheets, round-trips with no changes', async (page) => {
    const s = sample()
    const buf = await buildTemplateBuffer(s, { page, meta: meta(), now: AT })
    const wb = XLSX.read(buf, { type: 'array' })
    const visible = wb.SheetNames.filter((n) => n !== 'Lists')
    expect(visible).toEqual(['README', ...sheetsForPage(page)])
    const r = parseWorkbook(buf, s, { page })
    expect(r.errors).toEqual([])
    const sec = TEMPLATE_PAGES[page].section
    expect(Object.keys(r.sections)).toEqual([sec])
    expect(r.sections[sec].added).toEqual([])
    expect(r.sections[sec].changed).toEqual([])
    expect(r.sections[sec].removed).toEqual([])
  })
  it('pilot common settings (Agents / Skills used in Pilot) round-trip and changes are listed', async () => {
    const s = sample()
    expect(s.pilot).toMatchObject({ pilotAgents: expect.any(Number), pilotSkills: expect.any(Number) })
    const buf = await buildTemplateBuffer(s, { page: 'pilot' })
    const back = parseWorkbook(buf, s, { page: 'pilot' })
    expect(back.sections.pilot.next).toMatchObject({ pilotAgents: s.pilot.pilotAgents, pilotSkills: s.pilot.pilotSkills })
    const older = sample(); older.pilot.pilotAgents = 1; delete older.pilot.pilotSkills
    const r = parseWorkbook(buf, older, { page: 'pilot' })
    expect(r.sections.pilot.changed.join(' ')).toMatch(/Agents.*1.*→/)
    expect(r.sections.pilot.next.pilotSkills).toBe(s.pilot.pilotSkills)
  })
  it('adds the hidden Lists sheet only when a dropdown needs it', async () => {
    const names = async (page) => XLSX.read(await buildTemplateBuffer(sample(), { page }), { type: 'array' }).SheetNames
    expect(await names('pilot')).toContain('Lists')
    expect(await names('certificates')).toContain('Lists')
    expect(await names('downloads')).not.toContain('Lists')
  })
})

describe('scoped import', () => {
  it('ignores sheets of other pages and lists them', async () => {
    const s = sample()
    const full = await buildTemplateBuffer(s)
    const r = parseWorkbook(full, s, { page: 'downloads' })
    expect(Object.keys(r.sections)).toEqual(['downloads'])
    expect(r.ignored).toEqual(expect.arrayContaining(['Pilot_Teams', 'TrainingPrograms', 'ScheduleRules', 'Certificates']))
    expect(r.ignored).not.toContain('Downloads')
    expect(r.ignored).not.toContain('README')
  })
  it('schedule scope keeps programs / sessions from the live data', async () => {
    const s = sample()
    const full = await buildTemplateBuffer(s)
    const other = sample()
    other.training.programs[0].subtitle = 'live subtitle'
    const r = parseWorkbook(full, other, { page: 'schedule' })
    expect(r.sections.training.changed).toEqual([])
    expect(r.sections.training.next.programs[0].subtitle).toBe('live subtitle')
  })
  it('warns when the file has none of the page sheets', async () => {
    const buf = await buildTemplateBuffer(sample(), { page: 'wolfy' })
    const r = parseWorkbook(buf, sample(), { page: 'downloads' })
    expect(r.sections).toEqual({})
    expect(r.notices.some((n) => n.level === 'warn' && n.message.includes('Downloads'))).toBe(true)
  })
  it('reports which sections a full file touches', async () => {
    const buf = await buildTemplateBuffer(sample(), { page: 'pilot' })
    const r = parseWorkbook(buf, sample())
    expect(r.touched).toEqual(['pilot'])
  })
})

describe('export stamp', () => {
  it('writes and parses back the export time and per-section updatedAt', async () => {
    const m = meta()
    const buf = await buildTemplateBuffer(sample(), { page: 'schedule', meta: m, now: AT })
    const wb = XLSX.read(buf, { type: 'array' })
    const readme = XLSX.utils.sheet_to_json(wb.Sheets.README, { header: 1 })
    expect(readme.some((row) => row[0] === STAMP_TAG)).toBe(true)
    const r = parseWorkbook(buf, sample())
    expect(r.stamp.exportedAt.toISOString()).toBe(AT.toISOString())
    expect(r.stamp.page).toBe('schedule')
    expect(Object.keys(r.stamp.sections)).toEqual(['training'])
    expect(r.stamp.sections.training.toISOString()).toBe(AT.toISOString())
  })
  it('stamps every section in the full template; blank when the section did not exist', async () => {
    const m = meta()
    m.downloads = { updatedAt: null, updatedBy: null }
    const r = parseWorkbook(await buildTemplateBuffer(sample(), { meta: m, now: AT }), sample())
    expect(Object.keys(r.stamp.sections).sort()).toEqual(['certificates', 'downloads', 'pilot', 'training', 'wolfy'])
    expect(r.stamp.sections.downloads).toBeNull()
  })
  it('files without a stamp give stamp = null', async () => {
    const r = parseWorkbook(await buildTemplateBuffer(sample()), sample())
    expect(r.stamp).toBeNull()
  })
})

describe('stale detection', () => {
  const stamp = { exportedAt: AT, sections: { pilot: AT, downloads: null, wolfy: AT } }
  it('flags sections edited on the web after the download', () => {
    const later = new Date(AT.getTime() + 60000)
    const live = { ...meta(), pilot: { updatedAt: later, updatedBy: 'b@arise.tech' }, downloads: { updatedAt: later, updatedBy: 'c@arise.tech' } }
    const s = staleSections(stamp, live)
    expect(Object.keys(s).sort()).toEqual(['downloads', 'pilot'])
    expect(s.pilot).toEqual({ updatedAt: later, updatedBy: 'b@arise.tech' })
  })
  it('unstamped files and sections are never stale', () => {
    expect(staleSections(null, meta(new Date()))).toEqual({})
    expect(staleSections(stamp, meta(new Date(AT.getTime() + 1)))).not.toHaveProperty('training')
    expect(staleSections(stamp, { ...meta(), downloads: { updatedAt: null, updatedBy: null } })).toEqual({})
  })
  it('stale sections default to unchecked; others keep the old default', () => {
    const sections = {
      pilot: { added: [1], changed: [], removed: [] },
      wolfy: { added: [1], changed: [], removed: [] },
      downloads: { added: [], changed: [], removed: [1] },
    }
    const stale = { pilot: { updatedAt: AT, updatedBy: 'x' } }
    expect(defaultPicked('pilot', sections, stale)).toBe(false)
    expect(defaultPicked('wolfy', sections, stale)).toBe(true)
    expect(defaultPicked('downloads', sections, stale)).toBe(false)
  })
})
