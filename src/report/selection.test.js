import { describe, it, expect } from 'vitest'
import { effectiveSelection } from './selection.js'

const d = (s) => new Date(s)
const snaps = [
  { id: 'a', label: 'Oct', takenAt: d('2026-10-20T05:00:00Z') },
  { id: 'b', label: 'Nov', takenAt: d('2026-11-10T05:00:00Z') },
]

describe('effectiveSelection', () => {
  it('auto-selects newest period after switching to month', () => {
    const r = effectiveSelection({ mode: 'month', periodKey: null, compareKey: null }, snaps)
    expect(r.periodKey).toBe('2026-11')
    expect(r.periods.length).toBe(2)
  })
  it('stale periodKey resets to latest', () => {
    expect(effectiveSelection({ mode: 'month', periodKey: '2025-01' }, snaps).periodKey).toBe('2026-11')
  })
  it('valid periodKey kept', () => {
    expect(effectiveSelection({ mode: 'month', periodKey: '2026-10' }, snaps).periodKey).toBe('2026-10')
  })
  it('stale compareKey dropped, valid kept', () => {
    expect(effectiveSelection({ mode: 'live', compareKey: 'zzz' }, snaps).compareKey).toBeNull()
    expect(effectiveSelection({ mode: 'live', compareKey: 'a' }, snaps).compareKey).toBe('a')
  })
  it('live ignores periodKey', () => {
    const r = effectiveSelection({ mode: 'live', periodKey: '2026-11' }, snaps)
    expect(r.periodKey).toBeNull()
    expect(r.periods).toEqual([])
  })
  it('no periods gives null periodKey and []', () => {
    const r = effectiveSelection({ mode: 'year', periodKey: '2026' }, [])
    expect(r.periodKey).toBeNull()
    expect(r.periods).toEqual([])
  })
})
