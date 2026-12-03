import { describe, it, expect, vi } from 'vitest'
import { collectStoragePaths, imagePathDiff, commitWithCleanup, discardUploads } from './imageOps.js'

const img = (p) => ({ storagePath: p, uploadedAt: 'x', uploadedBy: 'a' })

describe('collectStoragePaths', () => {
  it('finds nested images and ignores strings named like paths', () => {
    const v = { image: img('a'), holders: [{ photo: img('b'), proof: null }], types: [{ logo: img('c') }], note: 'a' }
    expect([...collectStoragePaths(v)].sort()).toEqual(['a', 'b', 'c'])
  })
  it('handles null', () => expect(collectStoragePaths(null).size).toBe(0))
})

describe('imagePathDiff', () => {
  it('splits removed (in base only) and added (in draft only)', () => {
    const base = { a: img('old'), b: img('keep') }
    const draft = { a: img('new'), b: img('keep') }
    expect(imagePathDiff(base, draft)).toEqual({ removed: ['old'], added: ['new'] })
  })
})

describe('commitWithCleanup', () => {
  it('saves first, then deletes removed images', async () => {
    const calls = []
    const save = vi.fn(async () => { calls.push('save') })
    const del = vi.fn(async (p) => { calls.push(`del:${p}`) })
    await commitWithCleanup({ base: { i: img('old') }, draft: { i: img('new') }, save, deleteFn: del })
    expect(calls).toEqual(['save', 'del:old'])
  })
  it('never deletes anything when save fails, and rethrows', async () => {
    const del = vi.fn()
    await expect(commitWithCleanup({ base: { i: img('old') }, draft: { i: img('new') }, save: async () => { throw new Error('boom') }, deleteFn: del })).rejects.toThrow('boom')
    expect(del).not.toHaveBeenCalled()
  })
  it('cleanup failures do not fail the save', async () => {
    const res = await commitWithCleanup({ base: { i: img('old') }, draft: { i: null }, save: async () => 'ok', deleteFn: async () => { throw new Error('x') } })
    expect(res.saved).toBe('ok')
    expect(res.cleanupFailed).toEqual(['old'])
  })
})

describe('discardUploads', () => {
  it('deletes only newly added files, never the base ones', async () => {
    const del = vi.fn(async () => {})
    await discardUploads({ base: { i: img('old') }, draft: { i: img('new') }, deleteFn: del })
    expect(del).toHaveBeenCalledTimes(1)
    expect(del).toHaveBeenCalledWith('new')
  })
})

import { moveItem } from './imageOps.js'
describe('moveItem', () => {
  it('moves up/down and ignores out-of-range', () => {
    expect(moveItem([1, 2, 3], 1, -1)).toEqual([2, 1, 3])
    expect(moveItem([1, 2, 3], 1, 1)).toEqual([1, 3, 2])
    const a = [1, 2]
    expect(moveItem(a, 0, -1)).toBe(a)
    expect(moveItem(a, 1, 1)).toBe(a)
  })
})
