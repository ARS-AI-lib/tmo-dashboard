import { describe, it, expect } from 'vitest'
import { resolveReport } from './resolveReport.js'

const d = (s) => new Date(s)
const snaps = [
  { id: 'a', label: 'Oct', takenAt: d('2026-10-20T05:00:00Z'), data: { pilot: { n: 1 } } },
  { id: 'b', label: 'Nov early', takenAt: d('2026-11-10T05:00:00Z'), data: { pilot: { n: 2 } } },
  { id: 'c', label: 'Nov late', takenAt: { toDate: () => d('2026-11-28T11:00:00Z') }, data: { pilot: { n: 3 } } },
]
const current = { pilot: { n: 9 } }
const ai = { total: 5 }

describe('resolveReport', () => {
  it('live = current + aiSdlc, no prev', () => {
    const r = resolveReport({ mode: 'live' }, current, ai, snaps)
    expect(r.view).toEqual({ pilot: { n: 9 }, aiSdlc: ai })
    expect(r.prev).toBeNull()
    expect(r.isSnapshot).toBe(false)
    expect(r.title).toBe('ล่าสุด')
  })
  it('period without snapshot gives null view, not live', () => {
    const r = resolveReport({ mode: 'month', periodKey: '2026-09' }, current, ai, snaps)
    expect(r.view).toBeNull()
    expect(r.isSnapshot).toBe(true)
  })
  it('picks latest snapshot in period (handles Timestamp-like)', () => {
    const r = resolveReport({ mode: 'month', periodKey: '2026-11' }, current, ai, snaps)
    expect(r.view).toEqual({ pilot: { n: 3 } })
    expect(r.title).toContain('Nov late')
  })
  it('compare picks snapshot data as prev', () => {
    const r = resolveReport({ mode: 'live', compareKey: 'a' }, current, ai, snaps)
    expect(r.prev).toEqual({ pilot: { n: 1 } })
    expect(resolveReport({ mode: 'live', compareKey: 'zzz' }, current, ai, snaps).prev).toBeNull()
  })
  it('returns the picked snapshot object (null for live / empty period)', () => {
    expect(resolveReport({ mode: 'live' }, current, ai, snaps).snapshot).toBeNull()
    expect(resolveReport({ mode: 'month', periodKey: '2026-11' }, current, ai, snaps).snapshot).toBe(snaps[2])
    expect(resolveReport({ mode: 'month', periodKey: '2026-09' }, current, ai, snaps).snapshot).toBeNull()
  })
  it('mode with no periods at all gives null view and snapshot', () => {
    const r = resolveReport({ mode: 'year', periodKey: null }, current, ai, [])
    expect(r.view).toBeNull()
    expect(r.snapshot).toBeNull()
    expect(r.isSnapshot).toBe(true)
  })
})
