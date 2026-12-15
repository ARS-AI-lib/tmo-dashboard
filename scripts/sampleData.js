// Pure parts of scripts/seed-sample-data.js: argument parsing + SAMPLE data for every section.
// Everything here is plain JSON (timestamps are added by the writer script).
import { SAMPLE } from '../src/import/template.js'
import { DEFAULT_STAGES } from '../src/import/sheets.js'

export const DEFAULT_PROJECT = 'wolfy-481609'
export const DEFAULT_DB = 'tmo-dashboard'
export const SEED_BY = 'seed-sample'
export const USAGE = 'node scripts/seed-sample-data.js [--yes] [--force] [--clear] [--project wolfy-481609] [--db tmo-dashboard]'

export function parseSeedSampleArgs(argv, env = {}) {
  const fail = (error) => ({ ok: false, error })
  let project = DEFAULT_PROJECT
  let db = DEFAULT_DB
  let yes = false, force = false, clear = false
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--yes') { yes = true; continue }
    if (a === '--force') { force = true; continue }
    if (a === '--clear') { clear = true; continue }
    const m = /^--(project|db)(?:=(.*))?$/.exec(a)
    if (m) {
      let v = m[2]
      if (v === undefined) {
        v = argv[i + 1]
        if (v === undefined || v.startsWith('--')) return fail(`--${m[1]} needs a value`)
        i++
      }
      v = v.trim()
      if (!v) return fail(`--${m[1]} needs a value`)
      if (m[1] === 'project') project = v
      else if (v !== DEFAULT_DB) return fail(`--db must be exactly ${DEFAULT_DB} (got ${v})`)
      continue
    }
    return fail(`unknown argument ${a}`)
  }
  if (clear && force) return fail('--clear and --force cannot be combined')
  const emulator = !!env.FIRESTORE_EMULATOR_HOST
  return { ok: true, project, db, yes, force, clear, emulator, refuse: !emulator && !yes }
}

const clone = (v) => JSON.parse(JSON.stringify(v))
const st = (stage, totalSkills, committed, using, evidence = '', owner = '') => ({ stage, totalSkills, committed, using, evidence, notes: '', owner })

// ---------- current sections ----------
function pilot() {
  const T = (name, mb, ma, ad, pkg, sat, stages, i) => ({ id: `sample-team-${i + 1}`, name, order: i, maturityBefore: mb, maturityAfter: ma, actualAdoption: ad, packageAdoptionPct: pkg, satisfaction: sat, stages })
  const S = DEFAULT_STAGES
  const rows = [
    ['VA', 'Team uses', 'Team uses', { used: 4, total: 6 }, 35, { score: 3.8, max: 4 }, [[2, 1, 1], [4, 3, 2, 'requirement-gathering'], [3, 2, 2], [13, 10, 6, 'Daily Scrum, Code Review'], [6, 4, 2], [2, 1, 0], [1, 0, 0]]],
    ['OpenAPI', 'Individual uses', 'Team uses', { used: 15, total: 20 }, 48, { score: 3.6, max: 4 }, [[1, 1, 1], [1, 1, 1, 'requirement-gathering'], [6, 6, 4, 'Wolfy - Story Maker, drawio-solution-design'], [12, 12, 9], [4, 4, 2], [2, 1, 1], [1, 1, 0]]],
    ['Capybara', 'Individual uses', 'Team uses', { used: 22, total: 30 }, 27, { score: 3.5, max: 4 }, [[1, 0, 0], [1, 1, 1], [12, 12, 7], [36, 33, 18], [5, 3, 1], [2, 1, 1], [1, 0, 0]]],
    ['SME', 'Individual uses', 'Individual uses', { used: 12, total: 20 }, 18, { score: 4.6, max: 5 }, [[1, 1, 0], [1, 1, 1], [4, 2, 1], [26, 26, 16], [4, 3, 3], [2, 2, 1], [1, 0, 0]]],
    ['Next', 'Individual uses', 'Individual uses', null, 9, { score: 4.2, max: 5 }, [[1, 0, 0], [2, 2, 2], [3, 3, 1], [10, 10, 3], [3, 1, 0], [1, 0, 0], [1, 0, 0]]],
  ]
  return {
    stages: [...S],
    teams: rows.map(([n, mb, ma, ad, pkg, sat, ss], i) => T(n, mb, ma, ad, pkg, sat, ss.slice(0, S.length).map(([t, c, u, ev], k) => st(S[k], t, c, u, ev || '', '')) /* the 7th column was the old Contribution stage */, i)),
  }
}

function training() {
  const base = clone(SAMPLE.training.programs[0])
  const ai4b = {
    ...base, id: 'sample-prog-ai4b', order: 0,
    sessions: [
      { id: 'sample-s1', date: '2026-11-12', attendees: 21, respondents: 12, score: 4.83 },
      { id: 'sample-s2', date: '2026-11-19', attendees: 24, respondents: 18, score: 4.61 },
      { id: 'sample-s3', date: '2026-11-26', attendees: 22, respondents: 15, score: 4.7 },
    ],
    journey: [
      { id: 'sample-j1', stepNo: 1, phase: 'Learn', title: 'AI Foundations', description: 'พื้นฐาน AI และ use case ในงานธุรกิจ', duration: '1 วัน', format: 'Workshop', image: null },
      { id: 'sample-j2', stepNo: 2, phase: 'Practice', title: 'Prompt Lab', description: 'ฝึกเขียน prompt กับงานจริงของทีม', duration: '1 วัน', format: 'Hands-on', image: null },
      { id: 'sample-j3', stepNo: 3, phase: 'Build', title: 'Mini Project', description: 'สร้าง workflow ด้วย AI agent ของทีม', duration: '2 สัปดาห์', format: 'Project', image: null },
      { id: 'sample-j4', stepNo: 4, phase: 'Share', title: 'Demo Day', description: 'นำเสนอผลงานและแลกเปลี่ยน', duration: 'ครึ่งวัน', format: 'Showcase', image: null },
    ],
  }
  ai4b.schedule.overrides = {
    B1: { status: 'Done', note: 'จัดแล้ว' },
    B2: { status: 'Done', note: 'จัดแล้ว' },
    B4: { status: 'Cancelled', note: 'วิทยากรติดภารกิจ' },
    B6: { date: '2026-12-17', seats: 10, note: 'ย้ายห้องเรียน' },
  }
  const P = (i, name, subtitle, dateText, scoreMax, headline, targetLearners, sessions) => ({
    id: `sample-prog-${i}`, name, subtitle, dateText, order: i, scoreMax, headline, targetLearners, cover: null,
    sessions: sessions.map(([date, attendees, respondents, score], k) => ({ id: `sample-p${i}-s${k + 1}`, date, attendees, respondents, score })),
    journey: [], schedule: { rule: null, holidays: [], overrides: {} },
  })
  return {
    programs: [
      ai4b,
      P(1, 'AI SmartFlow', 'Batch 4', 'Nov 2026 - Jan 2027', 4, 'ออกแบบ flow งานด้วย AI', 120, [['2026-11-05', 30, 26, 3.8], ['2026-11-20', 28, 22, 3.7]]),
      P(2, 'Prompt Engineering 101', 'สำหรับทุกตำแหน่ง', 'Oct - Dec 2026', 5, 'เขียน prompt ให้ได้ผลจริง', 300, [['2026-10-08', 45, 40, 4.5], ['2026-11-11', 52, 41, 4.6]]),
      P(3, 'AI for Developers', 'Coding with agents', 'Nov 2026 - Feb 2027', 5, 'ใช้ AI agent ในงานพัฒนา', 200, [['2026-11-18', 35, 30, 4.4]]),
      P(4, 'AI for Testers', 'Test automation', 'Dec 2026 - Feb 2027', 4, 'สร้าง test case ด้วย AI', 80, [['2026-11-27', 18, 15, 3.6]]),
      P(5, 'AI Leadership', 'สำหรับผู้บริหาร', 'Q1 2027', 5, 'วางแผนนำ AI เข้าองค์กร', 40, []),
    ],
    globalHolidays: [],
  }
}

function wolfy() {
  const F = (i, release, name, status, quarter, description = '') => ({ id: `sample-f${i}`, release, name, description, status, quarter })
  return {
    currentVersion: '1.5.6',
    highlight: 'AI Chat Assistant และ Confluence & JIRA Integration',
    features: [
      F(1, 'Release 1.0', 'Epic & User Story generation', 'Released', 'Q1 2026'),
      F(2, 'Release 1.0', 'Story Maker', 'Released', 'Q1 2026'),
      F(3, 'Release 1.5', 'AI Chat Assistant', 'Released', 'Q2 2026'),
      F(4, 'Release 1.5', 'Confluence & JIRA Integration', 'Released', 'Q3 2026'),
      F(5, 'Release 1.5', 'Duplicate detection on pre-registration', 'Released', 'Q3 2026'),
      F(6, 'Release 2.0', 'Product-Level Access Control', 'Developing', 'Q1 2027', 'Restrict product data access based on user permissions'),
      F(7, 'Release 2.0', 'Usage analytics dashboard', 'Developing', 'Q1 2027'),
      F(8, 'Release 2.0', 'Agent marketplace', 'Upcoming', 'Q2 2027'),
      F(9, 'N/A', 'Task Splitter', 'Upcoming', 'Q2 2027'),
      F(10, 'N/A', 'Multi-language support', 'Upcoming', 'Q3 2027'),
    ],
  }
}

function certificates() {
  const H = (i, typeId, holder, date) => ({ id: `sample-h${i}`, typeId, holder, date, credentialUrl: '', photo: null, proof: null })
  return {
    types: [
      { id: 'sample-c1', name: 'Google Cloud Generative AI Leader', provider: 'Google Cloud', logo: null },
      { id: 'sample-c2', name: 'AWS AI Practitioner', provider: 'AWS', logo: null },
    ],
    holders: [
      H(1, 'sample-c1', 'ผู้ได้รับตัวอย่าง 1', '2026-08-14'),
      H(2, 'sample-c2', 'ผู้ได้รับตัวอย่าง 2', '2026-09-02'),
      H(3, 'sample-c1', 'ผู้ได้รับตัวอย่าง 3', '2026-09-20'),
      H(4, 'sample-c2', 'ผู้ได้รับตัวอย่าง 4', '2026-10-15'),
      H(5, 'sample-c1', 'ผู้ได้รับตัวอย่าง 5', '2026-11-06'),
      H(6, 'sample-c2', 'ผู้ได้รับตัวอย่าง 6', '2026-11-24'),
    ],
  }
}

// Area names are those used by the AI Agent Library approver areas (sample data only).
function downloads() {
  const rows = [
    ['Daily Scrum', 312, 'Delivery Management'], ['Daily Scrum Detail', 268, 'Delivery Management'], ['Sprint Report', 96, 'Delivery Management'],
    ['Drawio Solution Design', 215, 'Architecture'], ['HLD Reviewer', 88, 'Architecture'],
    ['Code Review Assistant', 241, 'Development'], ['Unit Test Writer', 173, 'Development'], ['API Doc Generator', 64, 'Development'],
    ['Test Case Generator', 142, 'SIT'], ['SIT Defect Triage', 77, 'SIT'],
    ['ConfigRadar', 187, 'Platform, DevOps & Operations'], ['Runbook Builder', 59, 'Platform, DevOps & Operations'],
    ['Requirement Gathering', 158, 'Business Analysis'], ['User Story Refiner', 121, 'Business Analysis'],
    ['UAT Checklist', 45, 'QA'],
  ]
  return { items: rows.map(([name, count, area]) => ({ name, count, area })) }
}

export function buildCurrent() {
  return { pilot: pilot(), training: training(), wolfy: wolfy(), certificates: certificates(), downloads: downloads(), tmoRoadmap: null }
}

// ---------- aiSdlc (shape of functions/lib/aiSdlc.js summarizeAiSdlc) ----------
const AI_STAGES = [
  ['DISCOVERY', 'Initiation', 'Deep Research & Benchmark', 1, 2],
  ['DISCOVERY', 'Discovery', 'Requirement Gathering', 6, 2],
  ['DEVELOPMENT', 'Design', 'High-level Design', 7, 2],
  ['DEVELOPMENT', 'Build', 'Development Support', 9, 3],
  ['DEVELOPMENT', 'Test', 'Test Case Development', 12, 9],
  ['POST DEV', 'Deployment', 'Runbook Development', 3, 1],
  ['POST DEV', 'Post Development', 'Capacity Monitoring', 1, 2],
]
export function buildAiSdlc(f = 1) {
  const k = (n) => Math.round(n * f)
  const status = { ru: k(48), pilot: k(26), ip: k(61), td: k(37) }
  const total = status.ru + status.pilot + status.ip + status.td
  const skills = k(64)
  return {
    agents: total - skills, skills, processes: k(41), total, status,
    readyAgents: k(30), readySkills: status.ru - k(30), totalProcesses: 57,
    stages: AI_STAGES.map(([phase, stage, sampleProcess, ru, pilot]) => ({ phase, stage, sampleProcess, ru: k(ru), pilot: k(pilot) })),
  }
}

// ---------- snapshots: same shape, smaller earlier numbers ----------
function shrink(cur, f, monthEnd) {
  const k = (n) => (n == null ? n : Math.floor(n * f))
  const c = clone(cur)
  for (const t of c.pilot.teams) {
    if (t.actualAdoption) t.actualAdoption.used = k(t.actualAdoption.used)
    t.packageAdoptionPct = k(t.packageAdoptionPct)
    for (const s of t.stages) { s.committed = k(s.committed); s.using = Math.min(k(s.using), s.committed) }
  }
  for (const p of c.training.programs) {
    p.sessions = p.sessions.filter((s) => s.date <= monthEnd)
    p.schedule.overrides = monthEnd < '2026-11-30' ? {} : p.schedule.overrides
  }
  c.certificates.holders = c.certificates.holders.filter((h) => h.date <= monthEnd)
  c.downloads.items = c.downloads.items.map((i) => ({ ...i, count: k(i.count) }))
  const released = Math.round(5 * f)
  c.wolfy.features = c.wolfy.features.map((x, i) => (x.status === 'Released' && i >= released ? { ...x, status: 'Developing' } : x))
  if (f < 0.8) c.wolfy.currentVersion = '1.5.2'
  else c.wolfy.currentVersion = '1.5.4'
  return c
}

// takenAt = 18:00 Asia/Bangkok (UTC+7) -> 11:00Z
export const SNAPSHOT_SPECS = [
  { id: 'sample-2026-09', label: 'ตัวอย่าง ก.ย. 2026', takenAtIso: '2026-09-25T11:00:00.000Z', f: 0.55, monthEnd: '2026-09-25' },
  { id: 'sample-2026-10', label: 'ตัวอย่าง ต.ค. 2026', takenAtIso: '2026-10-30T11:00:00.000Z', f: 0.72, monthEnd: '2026-10-30' },
  { id: 'sample-2026-11', label: 'ตัวอย่าง พ.ย. 2026', takenAtIso: '2026-11-27T11:00:00.000Z', f: 0.88, monthEnd: '2026-11-27' },
]

export function buildSnapshots(cur = buildCurrent()) {
  return SNAPSHOT_SPECS.map((s) => {
    const d = shrink(cur, s.f, s.monthEnd)
    return {
      id: s.id, takenAtIso: s.takenAtIso,
      doc: { takenBy: SEED_BY, label: s.label, kind: 'manual', sample: true, data: { ...d, aiSdlc: buildAiSdlc(s.f) } },
    }
  })
}
