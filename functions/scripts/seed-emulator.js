// Seeds the local emulators (Auth + Firestore) for manual / scripted verification.
// Run: FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 node functions/scripts/seed-emulator.js
// Never targets production: refuses to run without both emulator env vars.
import { initializeApp } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'
import { getAuth } from 'firebase-admin/auth'

if (!process.env.FIRESTORE_EMULATOR_HOST || !process.env.FIREBASE_AUTH_EMULATOR_HOST) {
  console.error('Refusing to run: set FIRESTORE_EMULATOR_HOST and FIREBASE_AUTH_EMULATOR_HOST.')
  process.exit(1)
}
const app = initializeApp({ projectId: 'wolfy-481609' })
const tmo = getFirestore(app, 'tmo-dashboard')
const lib = getFirestore(app, 'ai-agent-lib')

const USERS = [['admin@arise.tech', 'admin'], ['editor@arise.tech', 'editor'], ['viewer@arise.tech', 'viewer']]
for (const [email, role] of USERS) {
  try { await getAuth(app).createUser({ uid: role, email, emailVerified: true, password: 'test-pass-123' }) } catch (e) { if (e.code !== 'auth/uid-already-exists' && e.code !== 'auth/email-already-exists') throw e }
  await tmo.collection('users').doc(email).set({ role, email })
}

const stages = ['Initiation', 'Discovery', 'Design (HLD, requirement)', 'Development', 'Test', 'Deployment', 'Contribution']
await tmo.doc('current/pilot').set({
  stages,
  teams: [{ id: 't1', name: 'Team A', order: 1, maturityBefore: 'Individual uses', maturityAfter: 'Team uses',
    actualAdoption: { used: 8, total: 10 }, packageAdoptionPct: 80, satisfaction: { score: 4.5, max: 5 },
    stages: stages.map((stage) => ({ stage, totalSkills: 5, committed: 3, using: 2, evidence: '', notes: '', owner: '' })) }],
})
await tmo.doc('current/wolfy').set({ currentVersion: '1.2', highlight: 'Sample', features: [{ id: 'f1', release: '1.2', name: 'Chat', description: '', status: 'Released', quarter: 'Q4' }] })
await tmo.doc('current/downloads').set({ items: [{ name: 'Skill A', count: 120 }, { name: 'Skill B', count: 80 }] })

await lib.doc('sdlcProcesses/2.2').set({ id: '2.2', name: 'High-Level User Story Development', stage: 'Discovery' })
await lib.doc('sdlcProcesses/4.1').set({ id: '4.1', name: 'Coding', stage: 'Build' })
await lib.doc('agents/a1').set({ approvalStatus: 'approved', aiAgent: true, skillMd: false, devProgress: '90%', sdlcProcessMapping: '2.2 High-Level User Story Development' })
await lib.doc('agents/a2').set({ approvalStatus: 'approved', aiAgent: false, skillMd: true, devProgress: 100, sdlcProcessMapping: '4.1 Coding' })
await lib.doc('agents/a3').set({ approvalStatus: 'pending', aiAgent: true, devProgress: 100, sdlcProcessMapping: '4.1 Coding' })
console.log('seeded')
