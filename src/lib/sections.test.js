import { describe, it, expect } from 'vitest'
import { SECTIONS, assertSection } from './sections.js'

describe('assertSection', () => {
  it('accepts all six sections', () => {
    expect(SECTIONS).toHaveLength(6)
    SECTIONS.forEach((s) => expect(() => assertSection(s)).not.toThrow())
  })
  it('rejects unknown, empty and non-string', () => {
    for (const s of ['users', '', undefined, 'pilot/x']) expect(() => assertSection(s)).toThrow(/section/)
  })
})
