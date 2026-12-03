import { describe, it, expect } from 'vitest'
import { isAllowedUser, roleAtLeast, deniedReason } from './auth.js'

describe('isAllowedUser', () => {
  it('accepts verified company domains, case-insensitive', () => {
    expect(isAllowedUser({ email: 'a@arise.tech', emailVerified: true })).toBe(true)
    expect(isAllowedUser({ email: 'a@INFINITASKT.com', emailVerified: true })).toBe(true)
  })
  it('rejects other domains and unverified email', () => {
    expect(isAllowedUser({ email: 'a@krungthai.com', emailVerified: true })).toBe(false)
    expect(isAllowedUser({ email: 'a@arise.tech', emailVerified: false })).toBe(false)
    expect(isAllowedUser(null)).toBe(false)
  })
})

describe('roleAtLeast', () => {
  it('orders viewer < editor < admin', () => {
    expect(roleAtLeast('editor', 'viewer')).toBe(true)
    expect(roleAtLeast('viewer', 'editor')).toBe(false)
    expect(roleAtLeast('admin', 'admin')).toBe(true)
    expect(roleAtLeast(null, 'viewer')).toBe(false)
  })
})

describe('deniedReason', () => {
  it('maps user to a denial reason', () => {
    expect(deniedReason(null)).toBe(null)
    expect(deniedReason({ email: 'a@arise.tech', emailVerified: true })).toBe(null)
    expect(deniedReason({ email: 'a@krungthai.com', emailVerified: true })).toBe('domain')
    expect(deniedReason({ email: 'a@krungthai.com', emailVerified: false })).toBe('domain')
    expect(deniedReason({ email: 'a@arise.tech', emailVerified: false })).toBe('unverified')
  })
})
