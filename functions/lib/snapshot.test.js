import { describe, it, expect } from 'vitest'
import { buildSnapshot, isoWeekLabel, createSnapshot } from './snapshot.js'

describe('buildSnapshot', () => {
  const cur = { pilot: { teams: [1] }, wolfy: { x: 1 } }
  const ai = { agents: 1 }
  it('has all 8 data keys, missing -> null', () => {
    const s = buildSnapshot(cur, ai, { takenBy: 'system', label: 'L', kind: 'auto' })
    expect(Object.keys(s.data).sort()).toEqual(['aiSdlc', 'certificates', 'contribution', 'downloads', 'pilot', 'tmoRoadmap', 'training', 'wolfy'])
    expect(s.data.training).toBeNull()
    expect(s).toMatchObject({ takenBy: 'system', label: 'L', kind: 'auto' })
  })
  it('does not mutate and does not alias inputs', () => {
    const before = JSON.stringify(cur)
    const s = buildSnapshot(cur, ai, { takenBy: 'a@arise.tech', label: 'x', kind: 'manual' })
    expect(JSON.stringify(cur)).toBe(before)
    s.data.pilot.teams.push(2)
    expect(cur.pilot.teams).toEqual([1])
  })
})

describe('isoWeekLabel (Bangkok)', () => {
  it('Fri 2026-12-04 18:00 BKK = W49 2026', () => {
    expect(isoWeekLabel(new Date('2026-12-04T11:00:00Z'))).toBe('W49 2026')
  })
  it('Sun 2026-12-27 23:00 UTC is already Mon 28 in BKK = W53 2026', () => {
    expect(isoWeekLabel(new Date('2026-12-27T20:00:00Z'))).toBe('W53 2026')
  })
  it('year boundary: 2027-01-01 is W53 2026', () => {
    expect(isoWeekLabel(new Date('2027-01-01T05:00:00Z'))).toBe('W53 2026')
  })
})

describe('createSnapshot (injected fakes)', () => {
  it('reads current/*, computes aiSdlc, writes snapshot, returns id', async () => {
    let written
    const db = {
      collection: (n) => n === 'current'
        ? { get: async () => ({ docs: [{ id: 'pilot', data: () => ({ teams: [] }) }] }) }
        : { add: async (d) => { written = d; return { id: 'snap1' } } },
    }
    const aiDb = { collection: (n) => ({ where: () => ({ get: async () => ({ docs: [] }) }), get: async () => ({ docs: [] }) }) }
    const id = await createSnapshot({ db, aiDb, meta: { takenBy: 'system', label: 'Auto', kind: 'auto' }, now: () => 'TS' })
    expect(id).toBe('snap1')
    expect(written.takenAt).toBe('TS')
    expect(written.data.pilot).toEqual({ teams: [] })
    expect(written.data.aiSdlc.total).toBe(0)
    expect(Number.isNaN(Date.parse(written.data.aiSdlc.asOf))).toBe(false) // stamp of when AI Library was read
    expect(written.data.aiSdlc.downloads).toEqual({ items: [], source: 'ai-library', rating: { avg: null, n: 0 } })
  })
})
