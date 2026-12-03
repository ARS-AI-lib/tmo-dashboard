import { describe, it, expect } from 'vitest'
import { safeHttpUrl } from './safeUrl.js'

describe('safeHttpUrl', () => {
  it('accepts http/https and normalises', () => {
    expect(safeHttpUrl('https://example.com/a')).toBe('https://example.com/a')
    expect(safeHttpUrl('  http://example.com ')).toBe('http://example.com/')
  })
  it('rejects everything else', () => {
    for (const v of ['javascript:alert(1)', '  JaVaScRiPt:alert(1)', 'data:text/html,x', 'vbscript:x', 'mailto:a@b.c', '/relative', 'example.com', '', '   ', null, undefined, 5]) {
      expect(safeHttpUrl(v)).toBeNull()
    }
  })
})
