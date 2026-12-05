// Excel template writer (exceljs, loaded lazily) built from current data or a sample.
import { SHEETS, DEFAULT_STAGES, WEEKDAY_NAMES, PROVIDERS, LEGACY_SHEETS } from './sheets.js'
import { learnersCount } from '../lib/viewModels8b.js'

export const TEMPLATE_FILE_NAME = 'TMO_Import_Template.xlsx'
const FONT = 'IBM Plex Sans Thai'

const stage = (stg, totalSkills, committed, using, extra = {}) => ({ stage: stg, totalSkills, committed, using, evidence: '', notes: '', owner: '', ...extra })
const team = (name, mb, ma, ad, pkg, sat, stages) => ({
  id: `s-${name}`, name, order: 0, maturityBefore: mb, maturityAfter: ma, actualAdoption: ad,
  packageAdoptionPct: pkg, satisfaction: sat, stages,
})

export const SAMPLE = {
  pilot: {
    stages: DEFAULT_STAGES,
    teams: [
      team('VA', 'Team uses', 'Team uses', { used: 3, total: 6 }, 12, { score: 3.8, max: 4 },
        [stage('Initiation', 2, 0, 0), stage('Discovery', 4, 2, 2), stage('Design (HLD, requirement)', 3, 2, 2), stage('Development', 13, 10, 4), stage('Test', 6, 0, 0)]),
      team('OpenAPI', 'Individual uses', 'Team uses', { used: 13, total: 20 }, 20, { score: 3.8, max: 4 },
        [stage('Discovery', 1, 1, 1, { evidence: 'requirement-gathering' }), stage('Design (HLD, requirement)', 6, 6, 2, { evidence: 'Wolfy - Story Maker, drawio-solution-design' }), stage('Development', 12, 12, 7), stage('Test', 4, 4, 0)]),
      team('Capybara', 'Individual uses', 'Individual uses', { used: 20, total: 30 }, 6, { score: 3.5, max: 4 },
        [stage('Discovery', 1, 1, 1), stage('Design (HLD, requirement)', 12, 12, 6), stage('Development', 36, 33, 15)]),
      team('SME', 'Individual uses', 'Individual uses', { used: 10, total: 20 }, 3, { score: 4.6, max: 5 },
        [stage('Discovery', 1, 1, 1), stage('Development', 26, 26, 15), stage('Test', 4, 3, 3)]),
      team('Next', 'Individual uses', 'Individual uses', null, 5, { score: 4.9, max: 5 },
        [stage('Discovery', 2, 2, 2), stage('Design (HLD, requirement)', 3, 3, 0), stage('Development', 10, 10, 0)]),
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
  rows.PilotTeams = (pilot.teams || []).map((t) => ({
    Team: t.name, MaturityBefore: nz(t.maturityBefore), MaturityAfter: nz(t.maturityAfter),
    AdoptionUsed: nz(t.actualAdoption?.used), AdoptionTotal: nz(t.actualAdoption?.total),
    PackageAdoptionPct: nz(t.packageAdoptionPct), Satisfaction: nz(t.satisfaction?.score), SatisfactionMax: nz(t.satisfaction?.max),
  }))
  rows.TeamStages = (pilot.teams || []).flatMap((t) => (t.stages || []).map((s) => ({
    Team: t.name, Stage: s.stage, TotalSkills: nz(s.totalSkills), Committed: nz(s.committed), Using: nz(s.using),
    Evidence: nz(s.evidence), Notes: nz(s.notes), Owner: nz(s.owner),
  })))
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

const README_RULES = [
  'ห้ามเปลี่ยนชื่อ sheet และหัวคอลัมน์ (แถวที่ 1) ระบบจะอ่านตามชื่อที่กำหนดไว้ คอลัมน์เพิ่มเองได้ ระบบจะข้ามไป',
  'วันที่ใช้ปี ค.ศ. รูปแบบ yyyy-mm-dd เช่น 2026-11-30',
  'เปอร์เซ็นต์ใส่ 58 หรือ 58% ก็ได้ คะแนนใส่ 3.8 หรือ 3.8/4 ก็ได้ (คะแนนต้องไม่เกินคะแนนเต็ม 4 หรือ 5)',
  'sheet ที่ไม่ใส่ในไฟล์ = ไม่แตะข้อมูลส่วนนั้น ส่วน sheet ที่ใส่ = ข้อมูลในไฟล์ถือเป็นฉบับเต็ม รายการเดิมที่ไม่อยู่ในไฟล์จะถูกลบ (ดูตัวอย่างก่อนยืนยันเสมอ)',
  'ระบบจับคู่รายการด้วยชื่อ (ไม่สนตัวพิมพ์เล็กใหญ่และช่องว่างหัวท้าย) ถ้าแก้ชื่อ ระบบจะนับเป็นรายการใหม่ ควรแก้ชื่อผ่านฟอร์มในเว็บ',
  'รูปภาพ (cover, journey, โลโก้, รูปผู้ได้รับ, หลักฐาน, TMO Roadmap) อัปโหลดผ่านเว็บเท่านั้น รูปเดิมจะคงอยู่เมื่อชื่อรายการตรงกัน',
]
const README_SHEET_DESC = {
  PilotTeams: 'ผลรายทีม: Maturity, Adoption, Package adoption, Satisfaction',
  TeamStages: 'ข้อมูลรายทีมแยกตาม SDLC stage (Using ต้องไม่เกิน Committed)',
  TrainingPrograms: 'หลักสูตร Training', TrainingSessions: 'รอบการจัดอบรมและคะแนน feedback',
  JourneySteps: 'ขั้นตอน Learning journey', ScheduleRules: 'กติกาสร้างตารางเรียนอัตโนมัติ',
  ScheduleHolidays: 'วันหยุด / งดเรียน (Program = * คือทุกหลักสูตร)', ScheduleOverrides: 'แก้ไขรายรุ่น (ย้ายวัน ที่นั่ง สถานะ)',
  WolfyInfo: 'เวอร์ชันปัจจุบันและไฮไลต์', WolfyFeatures: 'รายการ feature ใน roadmap',
  Certificates: 'ประเภท certificate และผู้ได้รับ', Downloads: 'จำนวนดาวน์โหลดรายชื่อ (Top 5 คำนวณอัตโนมัติ)',
}

export async function buildTemplateBuffer(current) {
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

  for (const def of SHEETS) {
    const ws = wb.addWorksheet(def.name)
    if (def.name === 'README') {
      ws.getColumn(1).width = 26
      ws.getColumn(2).width = 110
      ws.addRow(['TMO Performance Dashboard: Import Template']).font = { name: FONT, bold: true, size: 14 }
      ws.addRow([])
      ws.addRow(['วิธีใช้']).font = { name: FONT, bold: true }
      README_RULES.forEach((t, i) => ws.addRow([`${i + 1}`, t]))
      ws.addRow([])
      ws.addRow(['Sheet', 'ข้อมูลที่ใส่']).font = { name: FONT, bold: true }
      SHEETS.filter((s) => s.name !== 'README').forEach((s) => ws.addRow([s.name, README_SHEET_DESC[s.name]]))
      ws.addRow([])
      ws.addRow(['ย้ายข้อมูลจากไฟล์เดิม']).font = { name: FONT, bold: true }
      ws.addRow(['Sheet เดิม', 'ย้ายไปที่ (sheet ในไฟล์นี้)']).font = { name: FONT, bold: true }
      LEGACY_SHEETS.forEach((l) => ws.addRow([l.name, l.to]))
      ws.eachRow((row) => row.eachCell((c) => { c.font = { name: FONT, ...(c.font || {}) }; c.alignment = { vertical: 'top', wrapText: true } }))
      continue
    }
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
  const lists = wb.addWorksheet('Lists', { state: 'hidden' })
  Object.values(listCols).forEach((arr, i) => arr.forEach((v, r) => { lists.getCell(r + 1, i + 1).value = v }))
  return wb.xlsx.writeBuffer()
}

export async function downloadTemplate(current) {
  const buf = await buildTemplateBuffer(current)
  const blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = TEMPLATE_FILE_NAME
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
