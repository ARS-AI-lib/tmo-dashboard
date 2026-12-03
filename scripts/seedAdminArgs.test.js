import { describe, it, expect } from 'vitest'
import { parseSeedAdminArgs } from './seedAdminArgs.js'

const run = (argv, env = {}) => parseSeedAdminArgs(argv, env)

describe('parseSeedAdminArgs', () => {
  it('defaults project/db and lowercases + trims the email', () => {
    expect(run([' Boss@Arise.Tech '])).toMatchObject({ ok: true, email: 'boss@arise.tech', project: 'wolfy-481609', db: 'tmo-dashboard', yes: false })
  })
  it('accepts both company domains, rejects others', () => {
    expect(run(['a@infinitaskt.com']).ok).toBe(true)
    for (const bad of ['a@gmail.com', 'a@krungthai.com', 'a@arise.tech.evil.com', 'nodomain', 'a@']) expect(run([bad]).ok).toBe(false)
  })
  it('requires exactly one email', () => {
    expect(run([]).error).toMatch(/email/i)
    expect(run(['a@arise.tech', 'b@arise.tech']).ok).toBe(false)
  })
  it('parses --project, --db (space and = forms) and --yes', () => {
    expect(run(['a@arise.tech', '--project', 'p1', '--db=tmo-dashboard', '--yes'])).toMatchObject({ ok: true, project: 'p1', db: 'tmo-dashboard', yes: true })
    expect(run(['a@arise.tech', '--db', 'tmo-dashboard'])).toMatchObject({ ok: true, db: 'tmo-dashboard' })
  })
  it('--db is restricted to tmo-dashboard (never the AI Library database)', () => {
    for (const bad of ['ai-agent-lib', '(default)', 'tmo-dashboard2', 'TMO-DASHBOARD']) {
      const r = run(['a@arise.tech', '--db', bad, '--yes'])
      expect(r.ok).toBe(false)
      expect(r.error).toMatch(/tmo-dashboard/)
    }
    expect(run(['a@arise.tech', '--db=ai-agent-lib', '--yes']).ok).toBe(false)
  })
  it('rejects unknown flags and flags missing a value', () => {
    expect(run(['a@arise.tech', '--force']).ok).toBe(false)
    expect(run(['a@arise.tech', '--project']).ok).toBe(false)
    expect(run(['a@arise.tech', '--db', '--yes']).ok).toBe(false)
  })
  it('emulator mode never needs --yes; production refuses without it', () => {
    expect(run(['a@arise.tech'], { FIRESTORE_EMULATOR_HOST: '127.0.0.1:8080' })).toMatchObject({ ok: true, emulator: true, refuse: false })
    expect(run(['a@arise.tech'], {})).toMatchObject({ ok: true, emulator: false, refuse: true })
    expect(run(['a@arise.tech', '--yes'], {})).toMatchObject({ ok: true, emulator: false, refuse: false })
  })
})
