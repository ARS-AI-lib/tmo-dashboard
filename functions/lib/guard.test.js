import { describe, it, expect } from 'vitest'
import { roleAtLeast, requireRole } from './guard.js'

describe('roleAtLeast', () => {
  const rows = [
    ['viewer', 'viewer', true], ['viewer', 'editor', false], ['viewer', 'admin', false],
    ['editor', 'viewer', true], ['editor', 'editor', true], ['editor', 'admin', false],
    ['admin', 'viewer', true], ['admin', 'editor', true], ['admin', 'admin', true],
    ['bogus', 'viewer', false], [undefined, 'viewer', false],
  ]
  it.each(rows)('%s >= %s is %s', (r, min, exp) => expect(roleAtLeast(r, min)).toBe(exp))
})

describe('requireRole', () => {
  const mk = (role) => ({ collection: () => ({ doc: (id) => ({ get: async () => ({ exists: role != null, data: () => ({ role }), id }) }) }) })
  const req = (o = {}) => ({ auth: { token: { email: 'Ed@Arise.tech', email_verified: true, ...o } } })
  const code = async (p) => p.then(() => 'ok', (e) => e.code)
  it('unauthenticated', async () => expect(await code(requireRole({}, 'viewer', mk('admin')))).toBe('unauthenticated'))
  it('unverified', async () => expect(await code(requireRole(req({ email_verified: false }), 'viewer', mk('admin')))).toBe('permission-denied'))
  it('bad domain', async () => expect(await code(requireRole(req({ email: 'a@krungthai.com' }), 'viewer', mk('admin')))).toBe('permission-denied'))
  it('no user doc', async () => expect(await code(requireRole(req(), 'viewer', mk(null)))).toBe('permission-denied'))
  it('viewer cannot editor', async () => expect(await code(requireRole(req(), 'editor', mk('viewer')))).toBe('permission-denied'))
  it('editor passes, returns email+role', async () => {
    expect(await requireRole(req(), 'editor', mk('editor'))).toEqual({ email: 'ed@arise.tech', role: 'editor' })
  })
})
