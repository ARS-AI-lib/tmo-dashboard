// Write SAMPLE data for every section + 3 sample snapshots so every page has something to show.
// Usage: node scripts/seed-sample-data.js [--yes] [--force] [--clear] [--project wolfy-481609] [--db tmo-dashboard]
//
// Safety: with FIRESTORE_EMULATOR_HOST set it writes to the emulator without prompting.
// Otherwise it targets PRODUCTION (Application Default Credentials) and refuses unless --yes is given.
// Only database tmo-dashboard. A non-empty current/* section is never overwritten unless --force.
// --clear removes only what this script created: current docs with sample:true, snapshots with takenBy 'seed-sample'.
// firebase-admin is resolved from functions/node_modules (run `npm --prefix functions install` once).
import { createRequire } from 'node:module'
import { parseSeedSampleArgs, buildCurrent, buildSnapshots, SEED_BY, USAGE } from './sampleData.js'

const args = parseSeedSampleArgs(process.argv.slice(2), process.env)
if (!args.ok) {
  console.error(`Error: ${args.error}\nUsage: ${USAGE}`)
  process.exit(2)
}
const target = args.emulator ? `EMULATOR ${process.env.FIRESTORE_EMULATOR_HOST}` : 'PRODUCTION'
console.log(`Target:   ${target}\nProject:  ${args.project}\nDatabase: ${args.db}\nMode:     ${args.clear ? 'CLEAR sample data' : `seed sample data${args.force ? ' (--force)' : ''}`}`)
if (args.refuse) {
  console.error('\nRefusing to write to PRODUCTION without --yes. Re-run with --yes after checking the target above.')
  process.exit(1)
}

const require = createRequire(new URL('../functions/package.json', import.meta.url))
const { initializeApp } = require('firebase-admin/app')
const { getFirestore, FieldValue, Timestamp } = require('firebase-admin/firestore')
const db = getFirestore(initializeApp({ projectId: args.project }), args.db)

const SECTIONS = ['pilot', 'training', 'wolfy', 'tmoRoadmap', 'certificates', 'downloads']

if (args.clear) {
  let n = 0
  for (const s of SECTIONS) {
    const ref = db.collection('current').doc(s)
    const snap = await ref.get()
    if (snap.exists && snap.data().sample === true) { await ref.delete(); n++; console.log(`deleted current/${s}`) }
  }
  const snaps = await db.collection('snapshots').where('takenBy', '==', SEED_BY).get()
  for (const d of snaps.docs) { await d.ref.delete(); n++; console.log(`deleted snapshots/${d.id}`) }
  console.log(`Done: removed ${n} sample docs.`)
  process.exit(0)
}

const isEmpty = (data) => {
  if (!data) return true
  const { updatedAt, updatedBy, sample, ...rest } = data
  return Object.values(rest).every((v) => v == null || (Array.isArray(v) && v.length === 0) || (typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length === 0))
}

const cur = buildCurrent()
const blocked = []
for (const s of SECTIONS) {
  const snap = await db.collection('current').doc(s).get()
  if (snap.exists && !isEmpty(snap.data()) && snap.data().sample !== true && !args.force) blocked.push(s)
}
if (blocked.length) {
  console.error(`\nRefusing: current/${blocked.join(', current/')} already has real data. Nothing was written. Use --force to overwrite.`)
  process.exit(1)
}

const batch = db.batch()
for (const s of SECTIONS) {
  const data = s === 'tmoRoadmap' ? { image: null } : cur[s]
  batch.set(db.collection('current').doc(s), { ...data, sample: true, updatedAt: FieldValue.serverTimestamp(), updatedBy: SEED_BY })
}
for (const s of buildSnapshots(cur)) {
  batch.set(db.collection('snapshots').doc(s.id), { ...s.doc, takenAt: Timestamp.fromDate(new Date(s.takenAtIso)) })
}
await batch.commit()
console.log(`Done: wrote ${SECTIONS.length} current sections and 3 sample snapshots.`)
process.exit(0)
