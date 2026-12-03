// Dev-only: seeds Auth + Firestore emulators with full sample data (mockup numbers) for UI verification.
// Run: FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 node functions/scripts/seed-dev-data.js
// Refuses to run without both emulator env vars. Test password for seeded users: test-pass-123
import { initializeApp } from 'firebase-admin/app'
import { getFirestore, Timestamp } from 'firebase-admin/firestore'
import { getAuth } from 'firebase-admin/auth'
import { SAMPLE } from '../../src/import/template.js'

if (!process.env.FIRESTORE_EMULATOR_HOST || !process.env.FIREBASE_AUTH_EMULATOR_HOST) {
  console.error('Refusing to run: set FIRESTORE_EMULATOR_HOST and FIREBASE_AUTH_EMULATOR_HOST.')
  process.exit(1)
}
const app = initializeApp({ projectId: 'wolfy-481609' })
const tmo = getFirestore(app, 'tmo-dashboard')
const lib = getFirestore(app, 'ai-agent-lib')

for (const [email, role] of [['admin@arise.tech', 'admin'], ['editor@arise.tech', 'editor'], ['viewer@arise.tech', 'viewer']]) {
  try { await getAuth(app).createUser({ uid: role, email, emailVerified: true, password: 'test-pass-123' }) } catch (e) { if (!/already/.test(e.code)) throw e }
  await tmo.collection('users').doc(email).set({ role, email })
}

// 8b: richer training / wolfy / certificates fixtures (images omitted: Storage emulator not running)
const ai4b = SAMPLE.training.programs[0]
ai4b.targetLearners = 490
ai4b.headline = 'From AI Skills to Business Impact'
ai4b.sessions = [{ id: 's-1', date: '2026-11-12', attendees: 21, respondents: 12, score: 4.83 }, { id: 's-2', date: '2026-11-13', attendees: 33, respondents: 18, score: 4.1 }]
ai4b.schedule.overrides = { B1: { status: 'Done' } }
ai4b.journey = [
  ['Build skill', 'Onsite Skill Training', 'ฝึกเขียน prompt ใช้ AI อย่างมีวิจารณญาณ และเตรียม use case ก่อนเข้าเรียน', '1 วัน', 'onsite'],
  ['Reinforce', 'Online Training', 'ทบทวนหลังเรียน ฝึกต่อด้วยตนเอง และนำทักษะไปใช้กับงานจริง', '2 วัน', 'online'],
  ['Apply', 'Team Use Case Workshop', 'TA และ Lead ช่วยเลือกโจทย์ map AS-IS เป็น TO-BE และทดลองใช้', '', 'ทำกับโจทย์ของทีม'],
  ['Scale', 'AI Clinic & Library', 'Showcase ปรึกษา วัดผล และอัปเดต skill ขึ้น AI Agent Library', '', 'Measure · Improve · Share'],
  ['Decision', 'จุดตัดสินใจหลัง Step 1', 'Grant license ทันที (USD 10 ต่อคน) หรือใช้เครื่องมือเดิมแล้วพิจารณาหลังจบ Step 2', '', ''],
].map(([phase, title, description, duration, format], i) => ({ id: `s-j${i + 1}`, stepNo: i + 1, phase, title, description, duration, format, image: null }))
const prog = (id, name, subtitle, dateText, scoreMax, scores) => ({ id, name, subtitle, dateText, order: 0, scoreMax, headline: '', targetLearners: null, cover: null, journey: [], schedule: { rule: null, holidays: [], overrides: {} }, sessions: scores.map(([a, r, sc], i) => ({ id: `${id}-${i}`, date: '2026-0' + (i + 1) + '-10', attendees: a, respondents: r, score: sc })) })
SAMPLE.training.programs.push(
  prog('s-agile', 'Agile Fundamental', 'Class 1-3', 'Jul - Sep 2026', 4, [[24, 20, 3.9], [22, 18, 3.8], [25, 20, 3.9]]),
  prog('s-talent', 'Workshop for Talent', 'One-day workshop', 'Oct 2026', 5, [[30, 25, 4.6]]),
)
SAMPLE.training.programs.forEach((p, i) => { p.order = i })
const rel = (r, status, quarter, names) => names.map(([name, description = '']) => ({ id: `s-${name}`, release: r, name, description, status, quarter }))
SAMPLE.wolfy = {
  currentVersion: '1.5.6', highlight: 'Integrate with Curator',
  features: [
    ...rel('MVP 1.0', 'Released', '', [['Epic & User Story generation'], ['Knowledge Base Management']]),
    ...rel('Version 1.5', 'Released', '', [['AI Chat Assistant'], ['Confluence & JIRA integration'], ['Session History'], ['Basic Access Control']]),
    ...rel('Version 2.0', 'Developing', 'Q1 2027', [['User Story Curator', 'Interactive chat & canvas สำหรับ refine PRD และ requirement'], ['Product-Level Access Control', 'จำกัดการเข้าถึงข้อมูล product ตามสิทธิ์ผู้ใช้']]),
    ...rel('', 'Upcoming', '', [['Cross Product Impact Analysis'], ['Task Splitter']]),
  ],
}
SAMPLE.certificates = {
  types: [{ id: 's-c1', name: 'AI Practitioner', provider: 'AWS', logo: null }, { id: 's-c2', name: 'Generative AI Leader', provider: 'Google Cloud', logo: null }],
  holders: [
    ['s-c2', 'Pisit Piamwattanamongkol', '2026-08-10'], ['s-c2', 'Supakit Chawchumnum', '2026-09-12'], ['s-c2', 'Tinnapat Pongtongmuang', '2026-11-05'], ['s-c2', 'Pornpan Thongwithan', '2026-11-18'],
    ['s-c1', 'Saranya Kaewsaard', '2026-07-09'], ['s-c1', 'Tanyarat Ruedeesirichot', '2026-10-15'],
  ].map(([typeId, holder, date], i) => ({ id: `s-h${i + 1}`, typeId, holder, date, credentialUrl: '', photo: null, proof: null })),
}
SAMPLE.tmoRoadmap = null

for (const [k, v] of Object.entries(SAMPLE)) await tmo.doc(`current/${k}`).set({ ...(v || { image: null }), updatedAt: Timestamp.now(), updatedBy: 'editor@arise.tech' })

// Snapshots: Oct (older: Next absent, lower numbers) and Nov.
const clone = (v) => JSON.parse(JSON.stringify(v))
const oct = clone(SAMPLE); oct.pilot.teams = oct.pilot.teams.filter((t) => t.name !== 'Next')
oct.pilot.teams[1].packageAdoptionPct = 18; oct.pilot.teams[1].maturityBefore = 'Individual uses'; oct.pilot.teams[1].maturityAfter = 'Individual uses'
oct.pilot.teams[1].actualAdoption = { used: 10, total: 20 }
oct.pilot.teams[2].satisfaction = { score: 3.7, max: 4 }
oct.pilot.teams[2].stages.find((s) => s.stage === 'Design (HLD, requirement)').using = 4
oct.wolfy.features = oct.wolfy.features.filter((f) => f.name !== 'User Story Curator'); oct.certificates.holders = oct.certificates.holders.slice(0, 4)
oct.training.programs.pop()
const nov = clone(SAMPLE)
const aiOct = { agents: 70, skills: 250, processes: 50, total: 320, status: { ru: 120, pilot: 50, ip: 110, td: 40 }, stages: [] }
await tmo.collection('snapshots').doc('snap-oct').set({ takenAt: Timestamp.fromDate(new Date('2026-10-30T11:00:00Z')), takenBy: 'system', label: 'Auto W44 2026', kind: 'auto', data: { ...oct, tmoRoadmap: null, aiSdlc: aiOct } })
await tmo.collection('snapshots').doc('snap-nov').set({ takenAt: Timestamp.fromDate(new Date('2026-11-28T11:00:00Z')), takenBy: 'system', label: 'Auto W48 2026', kind: 'auto', data: { ...nov, tmoRoadmap: null, aiSdlc: { ...aiOct, total: 340, agents: 75, skills: 265, status: { ru: 140, pilot: 58, ip: 105, td: 37 } } } })
await tmo.collection('snapshots').doc('snap-old').set({ takenAt: Timestamp.fromDate(new Date('2026-09-26T11:00:00Z')), takenBy: 'system', label: 'Auto W39 2026 (no ai-sdlc)', kind: 'auto', data: { ...oct, tmoRoadmap: null, aiSdlc: null } })

// ai-agent-lib: processes + 357 approved items matching the mockup (ru 152, pilot 63, ip 107, td 35; 79 agents + 278 skills)
const procs = [['1.1', 'Deep Research & Benchmark', 'Initiation'], ['2.1', 'Requirement Gathering', 'Discovery'], ['3.1', 'High-level Design', 'Design'], ['4.1', 'Development Support', 'Build'], ['5.1', 'Test Case Development', 'Test'], ['6.1', 'Runbook Development', 'Deployment'], ['7.1', 'Capacity Monitoring', 'Post Development'], ['7.2', 'Unmapped Process', 'Post Development']]
for (const [id, name, stage] of procs) await lib.doc(`sdlcProcesses/${id}`).set({ id, name, stage })
const progress = [...Array(152).fill(100), ...Array(63).fill(95), ...Array(107).fill(50), ...Array(35).fill(5)]
const batch = lib.batch()
progress.forEach((p, i) => {
  const isAgent = Math.floor(((i + 1) * 79) / 357) !== Math.floor((i * 79) / 357) // exactly 79 agents
  const [pid, pname] = procs[i % 7]
  batch.set(lib.doc(`agents/seed-${i}`), { approvalStatus: 'approved', aiAgent: isAgent, skillMd: !isAgent, devProgress: p, sdlcProcessMapping: `${pid} ${pname}` })
})
await batch.commit()
console.log('seeded dev data')
