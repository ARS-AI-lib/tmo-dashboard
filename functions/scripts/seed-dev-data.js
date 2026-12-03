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

for (const [k, v] of Object.entries(SAMPLE)) await tmo.doc(`current/${k}`).set({ ...v, updatedAt: Timestamp.now(), updatedBy: 'editor@arise.tech' })

// Snapshots: Oct (older: Next absent, lower numbers) and Nov.
const clone = (v) => JSON.parse(JSON.stringify(v))
const oct = clone(SAMPLE); oct.pilot.teams = oct.pilot.teams.filter((t) => t.name !== 'Next')
oct.pilot.teams[1].packageAdoptionPct = 18; oct.pilot.teams[1].maturityBefore = 'Individual uses'; oct.pilot.teams[1].maturityAfter = 'Individual uses'
oct.pilot.teams[1].actualAdoption = { used: 10, total: 20 }
oct.pilot.teams[2].satisfaction = { score: 3.7, max: 4 }
oct.pilot.teams[2].stages.find((s) => s.stage === 'Design (HLD, requirement)').using = 4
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
