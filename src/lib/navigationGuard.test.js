import { describe, it, expect } from 'vitest'
import { createNavigationGuard } from './navigationGuard.js'
import { shouldBlockNavigation } from './navGuard.js'

const mk = (dirty) => {
  const g = createNavigationGuard()
  g.set((from, to) => shouldBlockNavigation({ dirty: dirty.v, fromHash: from, toHash: to }))
  return g
}
describe('createNavigationGuard', () => {
  it('allows with no guard registered', () => expect(createNavigationGuard().evaluate('#/a', '#/b')).toBe('allow'))
  it('blocks when dirty, allows when clean', () => {
    const d = { v: true }; const g = mk(d)
    expect(g.evaluate('#/manage/pilot', '#/pilot')).toBe('block')
    d.v = false
    expect(g.evaluate('#/manage/pilot', '#/pilot')).toBe('allow')
  })
  it('same form is allowed while dirty', () => expect(mk({ v: true }).evaluate('#/manage/pilot', '#/manage/pilot')).toBe('allow'))
  it('allowOnce bypasses exactly one evaluation', () => {
    const g = mk({ v: true })
    g.allowOnce()
    expect(g.evaluate('#/manage/pilot', '#/pilot')).toBe('allow')
    expect(g.evaluate('#/manage/pilot', '#/pilot')).toBe('block')
  })
  it('clear removes the guard', () => {
    const g = mk({ v: true }); g.clear()
    expect(g.evaluate('#/manage/pilot', '#/pilot')).toBe('allow')
  })
  it('notifyBlocked calls the handler with the target', () => {
    const g = createNavigationGuard(); let got
    g.setOnBlocked((to) => { got = to }); g.notifyBlocked('#/pilot')
    expect(got).toBe('#/pilot')
  })
})
