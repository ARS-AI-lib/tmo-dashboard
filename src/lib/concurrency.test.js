import { describe, it, expect } from 'vitest'
import { isStale, toMillis } from './concurrency.js'

const d = (ms) => new Date(ms)

describe('toMillis', () => {
  it('handles Date, Timestamp-like, number and missing', () => {
    expect(toMillis(d(5))).toBe(5)
    expect(toMillis({ toMillis: () => 7 })).toBe(7)
    expect(toMillis(9)).toBe(9)
    expect(toMillis(null)).toBeNull()
    expect(toMillis(undefined)).toBeNull()
    expect(toMillis(new Date('x'))).toBeNull()
  })
})

describe('isStale', () => {
  it('both missing is fine', () => expect(isStale(null, null)).toBe(false))
  it('same time is fine', () => expect(isStale(d(100), { toMillis: () => 100 })).toBe(false))
  it('stored newer is stale', () => expect(isStale(d(100), d(200))).toBe(true))
  it('stored different (older) is stale', () => expect(isStale(d(200), d(100))).toBe(true))
  it('form loaded empty but doc now exists is stale', () => expect(isStale(null, d(100))).toBe(true))
  it('stored doc without updatedAt is never stale', () => expect(isStale(d(100), null)).toBe(false))
})
