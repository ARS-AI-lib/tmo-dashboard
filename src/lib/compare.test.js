import { describe, it, expect } from 'vitest'
import { diffNumber, diffList } from './compare.js'

describe('compare', () => {
  it('diffNumber', () => {
    expect(diffNumber(5, 3)).toEqual({ delta: 2, dir: 'up' })
    expect(diffNumber(3, 5)).toEqual({ delta: -2, dir: 'down' })
    expect(diffNumber(3, 3)).toEqual({ delta: 0, dir: 'same' })
    expect(diffNumber(0.3, 0.1).delta).toBe(0.2)
    expect(diffNumber(null, 1)).toBe(null)
    expect(diffNumber(1, undefined)).toBe(null)
  })
  it('diffList', () => {
    const r = diffList([{ id: 'a' }, { id: 'c' }], [{ id: 'a' }, { id: 'b' }])
    expect([...r.added]).toEqual(['c'])
    expect(r.removed).toEqual([{ id: 'b' }])
    const e = diffList(null, undefined)
    expect(e.added.size).toBe(0)
    expect(e.removed).toEqual([])
  })
})
