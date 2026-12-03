import { describe, it, expect } from 'vitest'
import { expectedFor, expectedMap, runImport } from './importRun.js'
import { staleError, STALE_MESSAGE } from '../lib/concurrency.js'

const d1 = new Date(1000), d2 = new Date(2000)

describe('expectedFor / expectedMap', () => {
  it('uses the section updatedAt, null when missing', () => {
    const meta = { pilot: { updatedAt: d1, updatedBy: 'a' }, wolfy: { updatedAt: null } }
    expect(expectedFor('pilot', meta)).toEqual({ expectedUpdatedAt: d1 })
    expect(expectedFor('wolfy', meta)).toEqual({ expectedUpdatedAt: null })
    expect(expectedFor('training', meta)).toEqual({ expectedUpdatedAt: null })
    expect(expectedFor('pilot', undefined)).toEqual({ expectedUpdatedAt: null })
  })
  it('expectedMap snapshots all sections at once', () => {
    const m = expectedMap(['pilot', 'wolfy'], { pilot: { updatedAt: d1 }, wolfy: { updatedAt: d2 } })
    expect(m).toEqual({ pilot: { expectedUpdatedAt: d1 }, wolfy: { expectedUpdatedAt: d2 } })
  })
})

describe('runImport', () => {
  const sections = { pilot: { next: 'P' }, wolfy: { next: 'W' }, downloads: { next: 'D' } }
  const expected = { pilot: { expectedUpdatedAt: d1 }, wolfy: { expectedUpdatedAt: d2 }, downloads: { expectedUpdatedAt: null } }
  it('passes expectedUpdatedAt captured at parse time to every save', async () => {
    const calls = []
    const r = await runImport({ chosen: ['pilot', 'wolfy'], sections, expected, save: async (s, v, o) => { calls.push([s, v, o]) } })
    expect(calls).toEqual([['pilot', 'P', { expectedUpdatedAt: d1 }], ['wolfy', 'W', { expectedUpdatedAt: d2 }]])
    expect(r).toEqual({ done: ['pilot', 'wolfy'], stale: [], failed: null })
  })
  it('a stale section is reported and the others still import', async () => {
    const save = async (s) => { if (s === 'pilot') throw staleError() }
    const r = await runImport({ chosen: ['pilot', 'wolfy', 'downloads'], sections, expected, save })
    expect(r.done).toEqual(['wolfy', 'downloads'])
    expect(r.stale).toEqual(['pilot'])
    expect(r.failed).toBeNull()
  })
  it('a non-stale error stops the run and is reported with the section', async () => {
    const save = async (s) => { if (s === 'wolfy') throw new Error('boom') }
    const r = await runImport({ chosen: ['pilot', 'wolfy', 'downloads'], sections, expected, save })
    expect(r.done).toEqual(['pilot'])
    expect(r.failed.section).toBe('wolfy')
    expect(r.failed.error.message).toBe('boom')
  })
  it('reports progress', async () => {
    const seen = []
    await runImport({ chosen: ['pilot', 'wolfy'], sections, expected, save: async () => {}, onProgress: (s, i, n) => seen.push([s, i, n]) })
    expect(seen).toEqual([['pilot', 1, 2], ['wolfy', 2, 2]])
  })
  it('exposes the standard stale message', () => { expect(STALE_MESSAGE).toMatch(/โหลดใหม่/) })
})
