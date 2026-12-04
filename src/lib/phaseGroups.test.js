import { describe, it, expect } from 'vitest'
import { mergeDeployment } from './phaseGroups.js'

const dev = { phase: 'Development', items: [{ stage: 'Build', sampleProcess: 'p1', ru: 2, pilot: 1 }] }
const dep = { phase: 'Deployment', items: [{ stage: 'Deployment', sampleProcess: 'p2', ru: 0, pilot: 1 }] }
const test = { phase: 'Test', items: [{ stage: 'QA', sampleProcess: 'p3', ru: 1, pilot: 0 }] }

describe('mergeDeployment', () => {
  it('folds Deployment items into Development and notes it', () => {
    const groups = mergeDeployment([dev, dep])
    expect(groups).toHaveLength(1)
    expect(groups[0].group).toBe('Development')
    expect(groups[0].note).toBe('deployment')
    expect(groups[0].items.map((i) => i.stage)).toEqual(['Build', 'Deployment'])
  })

  it('keeps Deployment as its own group when there is no Development', () => {
    const groups = mergeDeployment([test, dep])
    expect(groups.map((g) => g.group)).toEqual(['Test', 'Deployment'])
    expect(groups[1].items.map((i) => i.stage)).toEqual(['Deployment'])
    expect(groups[1].note).toBeUndefined()
  })

  it('returns one group per phase when there is no Deployment', () => {
    const groups = mergeDeployment([dev, test])
    expect(groups.map((g) => g.group)).toEqual(['Development', 'Test'])
    expect(groups[0].note).toBeUndefined()
  })

  it('always appends Deployment items after Development items, never reorders', () => {
    const groups = mergeDeployment([dev, test, dep])
    expect(groups.map((g) => g.group)).toEqual(['Development', 'Test'])
    expect(groups[0].items.map((i) => i.stage)).toEqual(['Build', 'Deployment'])
  })

  it('does not mutate the input phases', () => {
    const input = [dev, dep]
    mergeDeployment(input)
    expect(dev.items).toHaveLength(1)
    expect(dep.items).toHaveLength(1)
  })
})
