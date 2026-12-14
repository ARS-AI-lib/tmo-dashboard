// Excel template writer (exceljs, loaded lazily) built from current data or a sample.
import { SHEETS, DEFAULT_STAGES, WEEKDAY_NAMES, PROVIDERS, LEGACY_SHEETS, PILOT_METRIC_ROWS, TEMPLATE_PAGES, SECTION_LABEL } from './sheets.js'
import { stampRows, templateFileName } from './stamp.js'
import { learnersCount } from '../lib/viewModels8b.js'

const FONT = 'IBM Plex Sans Thai'

// Total skills is one number per stage shared by all teams (SDLC_Pilot column B)
const SAMPLE_TOTALS = { Initiation: 2, Discovery: 4, 'Design (HLD, requirement)': 12, Development: 36, Test: 6, Deployment: 1, Contribution: 0 }
const stage = (stg, committed, using, extra = {}) => ({ stage: stg, totalSkills: SAMPLE_TOTALS[stg], committed, using, evidence: '', notes: '', owner: '', ...extra })
const team = (name, mb, ma, ad, pkg, sat, stages) => ({
  id: `s-${name}`, name, order: 0, maturityBefore: mb, maturityAfter: ma, actualAdoption: ad,
  packageAdoptionPct: pkg, satisfaction: sat, stages,
})

export const SAMPLE = {
  pilot: {
    pilotAgents: 12,
    pilotSkills: 34,
    stages: DEFAULT_STAGES,
    teams: [
      team('VA', 'Team uses', 'Team uses', { used: 3, total: 6 }, 12, { score: 3.8, max: 4 },
        [stage('Initiation', 0, 0), stage('Discovery', 2, 2), stage('Design (HLD, requirement)', 2, 2), stage('Development', 10, 4), stage('Test', 0, 0)]),
      team('OpenAPI', 'Individual uses', 'Team uses', { used: 13, total: 20 }, 20, { score: 3.8, max: 4 },
        [stage('Discovery', 1, 1, { evidence: 'requirement-gathering' }), stage('Design (HLD, requirement)', 6, 2, { evidence: 'Wolfy - Story Maker, drawio-solution-design' }), stage('Development', 12, 7), stage('Test', 4, 0)]),
      team('Capybara', 'Individual uses', 'Individual uses', { used: 20, total: 30 }, 6, { score: 3.5, max: 4 },
        [stage('Discovery', 1, 1), stage('Design (HLD, requirement)', 12, 6), stage('Development', 33, 15)]),
      team('SME', 'Individual uses', 'Individual uses', { used: 10, total: 20 }, 3, { score: 4.6, max: 5 },
        [stage('Discovery', 1, 1), stage('Development', 26, 15), stage('Test', 3, 3)]),
      team('Next', 'Individual uses', 'Individual uses', null, 5, { score: 4.9, max: 5 },
        [stage('Discovery', 2, 2), stage('Design (HLD, requirement)', 3, 0), stage('Development', 10, 0)]),
    ].map((t, i) => ({ ...t, order: i })),
  },
  training: {
    programs: [{
      id: 's-ai4b', name: 'AI for Business', subtitle: 'Hands-on AI workshop', dateText: 'Nov 2026 - Mar 2027', order: 0, scoreMax: 5,
      headline: 'ใช้ AI ในงานธุรกิจจริง', targetLearners: 490, cover: null,
      sessions: [{ id: 's-1', date: '2026-11-12', attendees: 21, respondents: 12, score: 4.83 }],
      journey: [{ id: 's-j1', stepNo: 1, phase: 'Learn', title: 'AI Foundations', description: 'พื้นฐานและ use case', duration: '1 วัน', format: 'Workshop', image: null }],
      schedule: {
        rule: { startDate: '2026-11-30', endDate: '2027-03-08', weekdays: [1, 2, 3], batchesPerDay: 1, totalBatches: 38, seatsPerBatch: 12 },
        holidays: [
          { date: '2026-12-07', type: 'Holiday', label: 'วันหยุด' }, { date: '2026-12-10', type: 'Holiday', label: 'วันรัฐธรรมนูญ' },
          { date: '2026-12-31', type: 'Holiday', label: 'วันสิ้นปี' }, { date: '2027-01-01', type: 'Holiday', label: 'วันปีใหม่' },
          { date: '2027-02-22', type: 'Holiday', label: 'วันหยุดชดเชย' },
          ...['2027-03-15', '2027-03-16', '2027-03-17', '2027-03-22', '2027-03-23', '2027-03-24'].map((date) => ({ date, type: 'NoClass', label: 'MVP Summit' })),
        ],
        overrides: {},
      },
    }],
    globalHolidays: [],
  },
  wolfy: {
    currentVersion: 'Release 1.5', highlight: 'AI Chat Assistant และ Confluence & JIRA Integration',
    features: [
      { id: 's-f1', release: 'Release 1.0', name: 'Epic & User Story generation', description: '', status: 'Released', quarter: 'Q1 2026' },
      { id: 's-f2', release: 'Release 1.5', name: 'AI Chat Assistant', description: '', status: 'Released', quarter: 'Q2 2026' },
      { id: 's-f3', release: 'Release 2.0', name: 'Product-Level Access Control', description: 'Restrict product data access based on user permissions', status: 'Developing', quarter: 'Q1 2027' },
      { id: 's-f4', release: 'N/A', name: 'Task Splitter', description: '', status: 'Upcoming', quarter: 'Q2 2027' },
    ],
  },
  certificates: {
    types: [
      { id: 's-c1', name: 'AWS AI Practitioner', provider: 'AWS', logo: null },
      { id: 's-c2', name: 'Google Cloud Generative AI Leader', provider: 'Google Cloud', logo: null },
    ],
    holders: [
      { id: 's-h1', typeId: 's-c1', holder: 'Tanyarat Ruedeesirichot', date: '2026-10-15', credentialUrl: '', photo: null, proof: null },
      { id: 's-h2', typeId: 's-c2', holder: 'Pisit Piamwattanamongkol', date: '2026-09-20', credentialUrl: '', photo: null, proof: null },
    ],
  },
  downloads: {
    items: [['Daily Scrum', 312, 'Delivery Management'], ['Daily Scrum Detail', 268, 'Delivery Management'], ['Drawio Solution Design', 215, 'Architecture'],
      ['ConfigRadar', 187, 'Platform, DevOps & Operations'], ['Test Case Generator', 142, 'SIT']].map(([name, count, area]) => ({ name, count, area })),
  },
}

const nz = (v) => (v == null ? '' : v)
const dayNames = (arr) => (arr || []).map((n) => WEEKDAY_NAMES[n - 1]).filter(Boolean).join(',')

// current (possibly with null sections) -> { sheetName: array of row objects keyed by header }
export function toRows(current) {
  const cur = {}
  for (const k of Object.keys(SAMPLE)) cur[k] = current?.[k] || SAMPLE[k]
  const rows = {}
  const { pilot, training, wolfy, certificates, downloads } = cur
  const teams = [...(pilot.teams || [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
  const metric = {
    MaturityBefore: (t) => t.maturityBefore, MaturityAfter: (t) => t.maturityAfter,
    AdoptionUsed: (t) => t.actualAdoption?.used, AdoptionTotal: (t) => t.actualAdoption?.total,
    PackageAdoptionPct: (t) => t.packageAdoptionPct, Satisfaction: (t) => t.satisfaction?.score, SatisfactionMax: (t) => t.satisfaction?.max,
  }
  // matrices (array of arrays): same shape as the web Pilot page
  rows.Pilot_Teams = [['Metric', ...teams.map((t) => t.name)], ...PILOT_METRIC_ROWS.map((m) => [m.label, ...teams.map((t) => nz(metric[m.key](t)))])]
  rows.Pilot_Common = [{ PilotAgents: nz(pilot.pilotAgents), PilotSkills: nz(pilot.pilotSkills) }]
  const stages = pilot.stages?.length ? pilot.stages : DEFAULT_STAGES
  const rowOf = (t, st) => (t.stages || []).find((r) => r.stage === st)
  rows.SDLC_Pilot = [
    ['Stage', 'Total skills', ...teams.flatMap((t) => [t.name, ''])],
    ['', '', ...teams.flatMap(() => ['Committed', 'Using'])],
    ...stages.map((st) => {
      const totals = teams.map((t) => rowOf(t, st)?.totalSkills).filter((v) => v != null)
      return [st, totals.length ? Math.max(...totals) : '', ...teams.flatMap((t) => [nz(rowOf(t, st)?.committed), nz(rowOf(t, st)?.using)])]
    }),
  ]
  const progs = training.programs || []
  rows.TrainingPrograms = progs.map((p) => ({ Program: p.name, Subtitle: nz(p.subtitle), DateText: nz(p.dateText), ScoreMax: nz(p.scoreMax), Headline: nz(p.headline), TargetLearners: nz(learnersCount(p.targetLearners)) }))
  rows.TrainingSessions = progs.flatMap((p) => (p.sessions || []).map((s) => ({ Program: p.name, Date: s.date, Attendees: nz(s.attendees), Respondents: nz(s.respondents), Score: nz(s.score) })))
  rows.JourneySteps = progs.flatMap((p) => (p.journey || []).map((j) => ({ Program: p.name, StepNo: j.stepNo, Phase: nz(j.phase), Title: nz(j.title), Description: nz(j.description), Duration: nz(j.duration), Format: nz(j.format) })))
  rows.ScheduleRules = progs.filter((p) => p.schedule?.rule).map((p) => {
    const r = p.schedule.rule
    return { Program: p.name, StartDate: r.startDate, EndDate: r.endDate, Weekdays: dayNames(r.weekdays), BatchesPerDay: nz(r.batchesPerDay), TotalBatches: nz(r.totalBatches), SeatsPerBatch: nz(r.seatsPerBatch) }
  })
  rows.ScheduleHolidays = [
    ...(training.globalHolidays || []).map((h) => ({ Program: '*', Date: h.date, Type: h.type, Label: nz(h.label) })),
    ...progs.flatMap((p) => (p.schedule?.holidays || []).map((h) => ({ Program: p.name, Date: h.date, Type: h.type, Label: nz(h.label) }))),
  ]
  rows.ScheduleOverrides = progs.flatMap((p) => Object.entries(p.schedule?.overrides || {}).map(([code, o]) => ({
    Program: p.name, Batch: code, Date: nz(o.date), Seats: nz(o.seats), Status: nz(o.status), Note: nz(o.note),
  })))
  rows.WolfyInfo = [{ Key: 'CurrentVersion', Value: nz(wolfy.currentVersion) }, { Key: 'Highlight', Value: nz(wolfy.highlight) }]
  rows.WolfyFeatures = (wolfy.features || []).map((f) => ({ Release: nz(f.release), Feature: f.name, Description: nz(f.description), Status: f.status, Quarter: nz(f.quarter) }))
  const types = certificates.types || []
  rows.Certificates = types.flatMap((t) => {
    const hs = (certificates.holders || []).filter((h) => h.typeId === t.id)
    if (!hs.length) return [{ Certificate: t.name, Provider: nz(t.provider), Holder: '', Date: '', CredentialUrl: '' }]
    return hs.map((h) => ({ Certificate: t.name, Provider: nz(t.provider), Holder: h.holder, Date: nz(h.date), CredentialUrl: nz(h.credentialUrl) }))
  })
  rows.Downloads = (downloads.items || []).map((i) => ({ Name: i.name, Count: i.count, Area: nz(i.area) }))
  return rows
}

// sheets: [] = rule for every template; otherwise only when one of these sheets is in the file
const README_RULES = [
  { sheets: [], text: 'ห้ามเปลี่ยนชื่อ sheet และหัวตาราง (แถวบนสุด) ระบบอ่านตามชื่อที่กำหนดไว้ คอลัมน์ที่ไม่มีหัวหรือไม่รู้จักจะถูกข้าม คำอธิบายแต่ละคอลัมน์ดูได้จาก note ที่หัวคอลัมน์' },
  { sheets: ['Pilot_Teams'], text: 'Pilot_Teams: แถว = ตัวชี้วัด คอลัมน์ = ทีม (เพิ่มทีม = เพิ่มคอลัมน์ ชื่อทีมอยู่แถวที่ 1) Maturity ใช้ Individual uses หรือ Team uses' },
  { sheets: ['SDLC_Pilot'], text: 'SDLC_Pilot: แถว = SDLC stage, Total skills ใส่ครั้งเดียวต่อ stage (ใช้ร่วมทุกทีม) แล้วแต่ละทีมมีคู่คอลัมน์ Committed / Using ทีมต้องมีใน Pilot_Teams ไม่ต้องใส่แถวรวม (เว็บคำนวณให้) ช่องว่างทั้งคู่ = ทีมไม่มี stage นี้ Using มากกว่า Committed ได้ (ระบบเตือน และแสดง adoption สูงสุด 100%) ส่วน Evidence / Notes / Owner แก้ในฟอร์มบนเว็บ' },
  { sheets: ['Pilot_Common'], text: 'Pilot_Common: กรอกแถวเดียวใต้หัวตาราง PilotAgents / PilotSkills = จำนวน Agents และ Skills ที่ถูกนำไปใช้ Pilot (ใช้ร่วมทุกทีม) เว้นว่าง = ไม่แสดงตัวเลข' },
  { sheets: ['TrainingSessions', 'ScheduleRules', 'ScheduleHolidays', 'ScheduleOverrides', 'Certificates'], text: 'วันที่ใช้ปี ค.ศ. รูปแบบ yyyy-mm-dd เช่น 2026-11-30' },
  { sheets: ['Pilot_Teams', 'TrainingSessions'], text: 'เปอร์เซ็นต์ใส่ 58 หรือ 58% ก็ได้ คะแนนใส่ 3.8 หรือ 3.8/4 ก็ได้ (คะแนนต้องไม่เกินคะแนนเต็ม 4 หรือ 5)' },
  { sheets: [], text: 'sheet ที่ไม่ใส่ในไฟล์ = ไม่แตะข้อมูลส่วนนั้น ส่วน sheet ที่ใส่ = ข้อมูลในไฟล์ถือเป็นฉบับเต็ม รายการเดิมที่ไม่อยู่ในไฟล์จะถูกลบ (ดูตัวอย่างก่อนยืนยันเสมอ)' },
  { sheets: [], text: 'ระบบจับคู่รายการด้วยชื่อ (ไม่สนตัวพิมพ์เล็กใหญ่และช่องว่างหัวท้าย) ถ้าแก้ชื่อ ระบบจะนับเป็นรายการใหม่ ควรแก้ชื่อผ่านฟอร์มในเว็บ' },
  { sheets: ['Pilot_Teams', 'TrainingPrograms', 'JourneySteps', 'Certificates'], text: 'รูปภาพ (cover, journey, โลโก้, รูปผู้ได้รับ, หลักฐาน, TMO Roadmap) อัปโหลดผ่านเว็บเท่านั้น รูปเดิมจะคงอยู่เมื่อชื่อรายการตรงกัน' },
  { sheets: ['ScheduleRules', 'ScheduleHolidays', 'ScheduleOverrides'], text: 'Program ต้องเป็นชื่อหลักสูตรที่มีอยู่แล้วบนเว็บ (เพิ่มหลักสูตรที่หน้า Training & Community)' },
]
const README_SHEET_DESC = {
  Pilot_Teams: 'ผลรายทีม (ตัวชี้วัด × ทีม): Maturity, Actual adoption, Adoption package, Satisfaction',
  Pilot_Common: 'ค่าร่วมทุกทีม: จำนวน Agents และ Skills ที่ถูกนำไปใช้ Pilot (แสดงใต้หัวหน้า ผลการ Pilot by AI Package)',
  SDLC_Pilot: 'SDLC stage × ทีม: Total skills ต่อ stage และ Committed / Using ของแต่ละทีม',
  TrainingPrograms: 'หลักสูตร Training', TrainingSessions: 'รอบการจัดอบรมและคะแนน feedback',
  JourneySteps: 'ขั้นตอน Learning journey', ScheduleRules: 'กติกาสร้างตารางเรียนอัตโนมัติ',
  ScheduleHolidays: 'วันหยุด / งดเรียน (Program = * คือทุกหลักสูตร)', ScheduleOverrides: 'แก้ไขรายรุ่น (ย้ายวัน ที่นั่ง สถานะ)',
  WolfyInfo: 'เวอร์ชันปัจจุบันและไฮไลต์', WolfyFeatures: 'รายการ feature ใน roadmap',
  Certificates: 'ประเภท certificate และผู้ได้รับ', Downloads: 'จำนวนดาวน์โหลดรายชื่อ (Top 5 คำนวณอัตโนมัติ)',
}

const HEAD = { font: { name: FONT, bold: true, color: { argb: 'FFFFFFFF' } }, fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1A2138' } } }
const styleHead = (cell, note) => {
  cell.font = HEAD.font; cell.fill = HEAD.fill
  cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true }
  if (note) cell.note = note
}
const LAST_COL = 60 // dropdowns / validations cover this many team columns

function writeMatrix(ws, def, aoa, listRef) {
  aoa.forEach((r) => { ws.addRow(r).eachCell((c) => { c.font = { name: FONT } }) })
  const col = (i) => ws.getColumn(i).letter
  if (def.matrix === 'teams') {
    const nTeams = aoa[0].length - 1
    ws.getColumn(1).width = 28
    for (let i = 2; i <= Math.max(nTeams + 1, 8); i++) ws.getColumn(i).width = 16
    styleHead(ws.getCell(1, 1), 'แถวบนสุด = ชื่อทีม (ใช้จับคู่กับข้อมูลเดิม ห้ามซ้ำ) เพิ่มทีม = เพิ่มคอลัมน์ทางขวา')
    for (let c = 2; c <= nTeams + 1; c++) styleHead(ws.getCell(1, c))
    PILOT_METRIC_ROWS.forEach((m, i) => {
      const r = i + 2
      const label = ws.getCell(r, 1)
      label.font = { name: FONT, bold: true }
      label.note = m.note
      if (m.list) ws.dataValidations.add(`B${r}:${col(LAST_COL)}${r}`, { type: 'list', allowBlank: true, formulae: [`"${m.list.join(',')}"`], showErrorMessage: true, errorTitle: 'ค่าไม่ถูกต้อง', error: 'เลือกจากรายการ' })
    })
    ws.views = [{ state: 'frozen', xSplit: 1, ySplit: 1 }]
    return
  }
  // stages: two header rows (team name merged over its Committed / Using pair)
  const nTeams = (aoa[0].length - 2) / 2
  ws.getColumn(1).width = 28
  ws.getColumn(2).width = 13
  for (let i = 3; i <= nTeams * 2 + 2; i++) ws.getColumn(i).width = 12
  ws.mergeCells(1, 1, 2, 1)
  ws.mergeCells(1, 2, 2, 2)
  styleHead(ws.getCell(1, 1), 'SDLC stage ตามลำดับที่ตั้งไว้ (เลือกจากรายการ) ห้ามซ้ำ ไม่ต้องใส่แถวรวม')
  styleHead(ws.getCell(1, 2), 'จำนวน skill ทั้งหมดของ stage นี้ ใช้ร่วมกันทุกทีม')
  for (let t = 0; t < nTeams; t++) {
    const c = 3 + t * 2
    ws.mergeCells(1, c, 1, c + 1)
    styleHead(ws.getCell(1, c), 'ชื่อทีม ต้องมีใน Pilot_Teams')
    styleHead(ws.getCell(2, c), 'จำนวน skill ที่ทีม commit')
    styleHead(ws.getCell(2, c + 1), 'จำนวน skill ที่ใช้งานจริง (มากกว่า Committed ได้ ระบบจะเตือน)')
  }
  ws.getRow(1).height = 22
  ws.dataValidations.add('A3:A60', { type: 'list', allowBlank: true, formulae: [listRef.stages], showErrorMessage: true, errorTitle: 'ค่าไม่ถูกต้อง', error: 'เลือกจากรายการ' })
  ws.views = [{ state: 'frozen', xSplit: 1, ySplit: 2 }]
}

// opts.page (TEMPLATE_PAGES key): README + only that page's sheets (+ hidden Lists when a dropdown needs it).
// opts.meta ({section: {updatedAt}}) + opts.now: written to README as the export stamp (TMO_STAMP rows).
export async function buildTemplateBuffer(current, opts = {}) {
  const { page = null, meta = null, now = new Date() } = opts
  const pg = page ? TEMPLATE_PAGES[page] : null
  if (page && !pg) throw new Error(`unknown template page ${page}`)
  const defs = pg ? SHEETS.filter((d) => d.name === 'README' || pg.sheets.includes(d.name)) : SHEETS
  const inFile = new Set(defs.map((d) => d.name))
  const stamped = pg ? [pg.section] : Object.keys(SECTION_LABEL)
  const { default: ExcelJS } = await import('exceljs')
  const wb = new ExcelJS.Workbook()
  wb.creator = 'TMO Performance Dashboard'
  const data = toRows(current)
  const stages = (current?.pilot?.stages?.length ? current.pilot.stages : DEFAULT_STAGES)

  const listCols = { stages, providers: PROVIDERS }
  const listRef = {}
  Object.keys(listCols).forEach((name, i) => {
    const col = String.fromCharCode(65 + i)
    listRef[name] = `Lists!$${col}$1:$${col}$${listCols[name].length}`
  })

  for (const def of defs) {
    const ws = wb.addWorksheet(def.name)
    if (def.name === 'README') {
      ws.getColumn(1).width = 26
      ws.getColumn(2).width = 110
      ws.addRow([pg ? `TMO Performance Dashboard: Template ${pg.label}` : 'TMO Performance Dashboard: Import Template']).font = { name: FONT, bold: true, size: 14 }
      if (pg) ws.addRow(['', `ไฟล์นี้มีเฉพาะข้อมูลหน้า ${pg.label} นำเข้าได้ที่ปุ่ม Import Excel ของหน้านี้ หรือหน้า Import Excel`])
      ws.addRow([])
      ws.addRow(['วิธีใช้']).font = { name: FONT, bold: true }
      README_RULES.filter((r) => !r.sheets.length || r.sheets.some((n) => inFile.has(n))).forEach((r, i) => ws.addRow([`${i + 1}`, r.text]))
      ws.addRow([])
      ws.addRow(['Sheet', 'ข้อมูลที่ใส่']).font = { name: FONT, bold: true }
      defs.filter((s) => s.name !== 'README').forEach((s) => ws.addRow([s.name, README_SHEET_DESC[s.name]]))
      if (!pg) {
        ws.addRow([])
        ws.addRow(['ย้ายข้อมูลจากไฟล์เดิม']).font = { name: FONT, bold: true }
        ws.addRow(['', 'ไฟล์ Template เดิม (sheet PilotTeams / TeamStages) ยังนำเข้าได้ และ sheet Template_SDLC_Pilot ของไฟล์เดิมนำเข้าได้ตรงๆ (อ่านเป็น SDLC_Pilot)'])
        ws.addRow(['Sheet เดิม', 'ย้ายไปที่ (sheet ในไฟล์นี้)']).font = { name: FONT, bold: true }
        LEGACY_SHEETS.forEach((l) => ws.addRow([l.name, l.to]))
      }
      if (meta) {
        ws.addRow([])
        ws.addRow(['ข้อมูลสำหรับระบบ (ห้ามแก้)', 'ใช้ตรวจว่าข้อมูลบนเว็บถูกแก้หลังดาวน์โหลดไฟล์นี้หรือไม่ (เวลาเป็น UTC)']).font = { name: FONT, bold: true }
      }
      if (meta) stampRows({ page, sections: stamped, meta, now }).forEach((r) => { ws.addRow(r).getCell(1).font = { name: FONT, color: { argb: 'FF8A93A6' } } })
      ws.eachRow((row) => row.eachCell((c) => { c.font = { name: FONT, ...(c.font || {}) }; c.alignment = { vertical: 'top', wrapText: true } }))
      continue
    }
    if (def.matrix) { writeMatrix(ws, def, data[def.name], listRef); continue }
    ws.columns = def.columns.map((c) => ({ header: c.header, key: c.key, width: c.width }))
    const head = ws.getRow(1)
    head.height = 22
    def.columns.forEach((c, i) => {
      const cell = head.getCell(i + 1)
      cell.font = { name: FONT, bold: true, color: { argb: 'FFFFFFFF' } }
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1A2138' } }
      cell.alignment = { vertical: 'middle' }
      cell.note = c.note
      if (c.list) {
        const col = i + 1
        const range = `${ws.getColumn(col).letter}2:${ws.getColumn(col).letter}500`
        const formulae = typeof c.list === 'string' ? [listRef[c.list]] : [`"${c.list.join(',')}"`]
        ws.dataValidations.add(range, { type: 'list', allowBlank: true, formulae, showErrorMessage: c.list !== 'providers', errorTitle: 'ค่าไม่ถูกต้อง', error: 'เลือกจากรายการ' })
      }
    })
    for (const r of data[def.name] || []) {
      const row = ws.addRow(def.columns.map((c) => r[c.key] ?? ''))
      row.eachCell((cell) => { cell.font = { name: FONT } })
    }
    ws.views = [{ state: 'frozen', ySplit: 1 }]
  }
  // hidden list source for dropdowns (stage names contain commas, so inline lists would break)
  const needsLists = defs.some((d) => d.matrix === 'stages' || (d.columns || []).some((c) => typeof c.list === 'string'))
  if (needsLists) {
    const lists = wb.addWorksheet('Lists', { state: 'hidden' })
    Object.values(listCols).forEach((arr, i) => arr.forEach((v, r) => { lists.getCell(r + 1, i + 1).value = v }))
  }
  return wb.xlsx.writeBuffer()
}

// page = TEMPLATE_PAGES key, or null for the full all-sections template
export async function downloadTemplate(current, { page = null, meta = null } = {}) {
  const now = new Date()
  const buf = await buildTemplateBuffer(current, { page, meta, now })
  const blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = templateFileName(page, now)
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
