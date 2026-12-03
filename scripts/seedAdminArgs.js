// Pure argument parsing/validation for scripts/seed-admin.js.
import { isAllowedEmail } from '../src/lib/auth.js'

export const DEFAULT_PROJECT = 'wolfy-481609'
export const DEFAULT_DB = 'tmo-dashboard'
export const USAGE = 'node scripts/seed-admin.js <email> [--project wolfy-481609] [--db tmo-dashboard] [--yes]'

export function parseSeedAdminArgs(argv, env = {}) {
  const fail = (error) => ({ ok: false, error })
  let project = DEFAULT_PROJECT
  let db = DEFAULT_DB
  let yes = false
  const positional = []
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--yes') { yes = true; continue }
    const m = /^--(project|db)(?:=(.*))?$/.exec(a)
    if (m) {
      let v = m[2]
      if (v === undefined) {
        v = argv[i + 1]
        if (v === undefined || v.startsWith('--')) return fail(`--${m[1]} needs a value`)
        i++
      }
      if (!v.trim()) return fail(`--${m[1]} needs a value`)
      if (m[1] === 'project') project = v.trim()
      else {
        // the shared GCP project also hosts other databases (e.g. the AI Library); never write there
        if (v.trim() !== DEFAULT_DB) return fail(`--db must be exactly ${DEFAULT_DB} (got ${v.trim()})`)
        db = v.trim()
      }
      continue
    }
    if (a.startsWith('--')) return fail(`unknown option ${a}`)
    positional.push(a)
  }
  if (positional.length !== 1) return fail('exactly one email is required')
  const email = positional[0].trim().toLowerCase()
  if (!/^[^\s@]+@[^\s@]+$/.test(email) || !isAllowedEmail(email)) return fail('email must be an @arise.tech or @infinitaskt.com address')
  const emulator = !!env.FIRESTORE_EMULATOR_HOST
  return { ok: true, email, project, db, yes, emulator, refuse: !emulator && !yes }
}
