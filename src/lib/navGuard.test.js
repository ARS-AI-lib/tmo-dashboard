import { describe, it, expect } from 'vitest'
import { shouldBlockNavigation } from './navGuard.js'

const b = (o) => shouldBlockNavigation({ dirty: true, fromHash: '#/manage/pilot', toHash: '#/manage/wolfy', ...o })
describe('shouldBlockNavigation', () => {
  it('never blocks when clean', () => expect(b({ dirty: false })).toBe(false))
  it('blocks leaving the form for another form', () => expect(b({})).toBe(true))
  it('blocks leaving to a dashboard page', () => expect(b({ toHash: '#/pilot' })).toBe(true))
  it('same form re-selection does not block', () => expect(b({ toHash: '#/manage/pilot' })).toBe(false))
  it('aliases resolve to the same form', () => {
    expect(b({ fromHash: '#/manage/roadmap', toHash: '#/manage/tmoRoadmap' })).toBe(false)
    expect(b({ fromHash: '#/manage', toHash: '#/manage/pilot' })).toBe(false)
  })
  it('query suffix ignored', () => expect(b({ toHash: '#/manage/pilot?x=1' })).toBe(false))
})
