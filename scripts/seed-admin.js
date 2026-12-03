// Create/refresh the first admin: users/{email} = { role: 'admin', createdBy: 'seed-admin', updatedAt }.
// Usage: node scripts/seed-admin.js <email> [--project wolfy-481609] [--db tmo-dashboard] [--yes]
//
// Safety: with FIRESTORE_EMULATOR_HOST set it writes to the emulator without prompting.
// Otherwise it targets PRODUCTION (Application Default Credentials) and refuses unless --yes is given.
// firebase-admin is resolved from functions/node_modules (run `npm --prefix functions install` once).
import { createRequire } from 'node:module'
import { parseSeedAdminArgs, USAGE } from './seedAdminArgs.js'

const args = parseSeedAdminArgs(process.argv.slice(2), process.env)
if (!args.ok) {
  console.error(`Error: ${args.error}\nUsage: ${USAGE}`)
  process.exit(2)
}
const target = args.emulator ? `EMULATOR ${process.env.FIRESTORE_EMULATOR_HOST}` : 'PRODUCTION'
console.log(`Target:  ${target}\nProject: ${args.project}\nDatabase: ${args.db}\nEmail:   ${args.email}\nRole:    admin`)
if (args.refuse) {
  console.error('\nRefusing to write to PRODUCTION without --yes. Re-run with --yes after checking the target above.')
  process.exit(1)
}

const require = createRequire(new URL('../functions/package.json', import.meta.url))
const { initializeApp } = require('firebase-admin/app')
const { getFirestore, FieldValue } = require('firebase-admin/firestore')

const db = getFirestore(initializeApp({ projectId: args.project }), args.db)
await db.collection('users').doc(args.email).set({ role: 'admin', createdBy: 'seed-admin', updatedAt: FieldValue.serverTimestamp() }, { merge: true })
console.log(`Done: users/${args.email} is now admin.`)
process.exit(0)
