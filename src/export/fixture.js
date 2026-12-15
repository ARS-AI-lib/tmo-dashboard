// Sample report view for the export smoke script and tests (no DOM, no Firebase).
import { SAMPLE } from '../import/template.js'
import { DEFAULT_STAGES } from '../import/sheets.js'

const stages = DEFAULT_STAGES
export const AI_SDLC = {
  agents: 120, skills: 85, processes: 41, total: 144,
  status: { ru: 60, pilot: 30, ip: 34, td: 20 },
  stages: stages.map((stage, i) => ({ phase: i < 2 ? 'DISCOVERY' : i < 4 ? 'DEVELOPMENT' : 'POST DEV', stage, sampleProcess: `2.${i + 1} Sample process for ${stage}`, ru: 8 - i, pilot: 4 + i })),
}

const FEATURE_DESC = { 's-f1': 'สร้าง Epic และ User Story จากเอกสารความต้องการ', 's-f2': 'ผู้ช่วยสนทนาสำหรับค้นหาและสรุปข้อมูลโปรเจกต์', 's-f4': 'แบ่ง task จาก story อัตโนมัติ' }
export const sampleView = () => {
  const v = { ...structuredClone(SAMPLE), aiSdlc: structuredClone(AI_SDLC), tmoRoadmap: null }
  delete v.pilot.pilotAgents // pilot common line = sum of team actualAdoption.total (no separate agents/skills counts)
  delete v.pilot.pilotSkills
  v.wolfy.features = v.wolfy.features.map((f) => ({ ...f, description: f.description || FEATURE_DESC[f.id] || '' }))
  // a second course with more holders so the certificate columns have different heights
  v.training.programs[0].coach = 'agile' // Tech coach now comes from screenshots of the external page, so our own sample program is Agile coach
  v.certificates.holders.push({ id: 's-h3', typeId: 's-c1', holder: 'Saranya Kaewsaard', date: '2026-09-24', credentialUrl: '', photo: null, proof: null })
  // the shared template sample no longer carries downloads (they come from AI Library usage): define them here
  v.downloads = { items: [['Daily Scrum', 312, 'Delivery Management'], ['Daily Scrum Detail', 268, 'Delivery Management'], ['Drawio Solution Design', 215, 'Architecture'], ['ConfigRadar', 187, 'Platform, DevOps & Operations'], ['Test Case Generator', 142, 'SIT']].map(([name, count, area]) => ({ name, count, area })) }
  v.downloads.items.push({ name: 'Story Maker', count: 120, area: 'Product' }, { name: 'sql optimization', count: 90, area: 'Data' }, { name: 'Gherkin-Test-Writer', count: 80, area: 'SIT' })
  // Contribution per team and stage (its own slide since 2026-12-15); one team without any number is still listed
  v.contribution = { stages: ['Initiation', 'Discovery', 'Design', 'Development', 'Test', 'Deployment'], teams: [
    { id: 'c1', name: 'VA', order: 0, totals: { Initiation: 1, Discovery: 3, Design: 2, Development: 8, Test: 1, Deployment: null } },
    { id: 'c2', name: 'OpenAPI', order: 1, totals: { Initiation: 0, Discovery: 2, Design: 5, Development: 12, Test: 4, Deployment: 1 } },
    { id: 'c3', name: 'Capybara', order: 2, totals: { Initiation: null, Discovery: null, Design: null, Development: null, Test: null, Deployment: null } },
  ] }
  return v
}

// a plausible earlier snapshot: smaller numbers so compare mode shows positive deltas
export function samplePrev() {
  const v = sampleView()
  v.aiSdlc.agents -= 15
  v.aiSdlc.status.ru -= 10
  v.pilot.teams[0].actualAdoption = { used: 2, total: 6 }
  v.pilot.teams = v.pilot.teams.slice(0, 4)
  v.downloads.items = v.downloads.items.map((i) => ({ ...i, count: i.count - 20 }))
  v.wolfy.features = v.wolfy.features.slice(0, 3)
  v.certificates.holders = v.certificates.holders.slice(0, 1)
  return v
}

// 1x1 PNG
export const PNG_1PX = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='

const THAI_LONG = 'ระบบผู้ช่วยอัจฉริยะสำหรับการพัฒนาซอฟต์แวร์ที่ช่วยวิเคราะห์ความต้องการและสร้างเอกสารอัตโนมัติสำหรับทีมงานทั้งองค์กร '.repeat(6)
// Long Thai strings, 9 teams x 7 stages, many features: stress fixture for layout checks
export function stressView({ steps = 4, programs = 1 } = {}) {
  const v = sampleView()
  const L = (n) => THAI_LONG.slice(0, n)
    const stages = ['Initiation', 'Discovery', 'Design (HLD, requirement)', 'Development', 'Test', 'Deployment', 'Contribution']
    v.pilot = { stages, teams: Array.from({ length: 9 }, (_, i) => ({ id: `t${i}`, name: `ทีม${L(25)}${i}`, order: i, maturityBefore: 'Individual uses', maturityAfter: 'Team uses', actualAdoption: { used: 123, total: 456 }, packageAdoptionPct: 55, satisfaction: { score: 3.8, max: 4 }, stages: stages.map((st) => ({ stage: st, totalSkills: 20, committed: 20, using: 20, evidence: '', notes: '', owner: '' })) })) }
    v.training.programs[0].journey = Array.from({ length: steps }, (_, i) => ({ id: `j${i}`, stepNo: i + 1, phase: 'Learn', title: L(60), description: L(400), duration: L(30), format: L(30), image: null }))
    v.training.programs[0].name = L(80); v.training.programs[0].headline = L(120); v.training.programs[0].subtitle = L(80)
    v.wolfy.highlight = L(300)
    v.wolfy.features = Array.from({ length: 14 }, (_, i) => ({ id: `f${i}`, release: i < 5 ? 'Release 1.0' : 'Release 2.0', name: L(60), description: L(160), status: ['Released', 'Developing', 'Upcoming'][i % 3], quarter: 'Q1 2027' }))
    v.certificates.holders = Array.from({ length: 5 }, (_, i) => ({ id: `h${i}`, typeId: 's-c1', holder: L(70), date: '2026-10-15', credentialUrl: '', photo: null, proof: null }))
    v.aiSdlc.stages = stages.map((st, i) => ({ phase: i < 2 ? 'DISCOVERY' : i < 5 ? 'DEVELOPMENT' : 'POST DEV', stage: `${st} ${L(40)}`, sampleProcess: L(120), ru: 1, pilot: 1 }))
    v.downloads.items = [{ name: L(100), count: 5 }, ...v.downloads.items]
  for (let i = 1; i < programs; i++) v.training.programs.push({ ...structuredClone(v.training.programs[0]), id: `px${i}`, name: `Program ${i + 1} ${L(30)}`, order: i, coach: 'agile' })
  return v
}
