import { describe, expect, it } from 'vitest'
import { FLOOR_PT, charW, estimateHeight, estimateLines, fitCell, fitText, maxRowsFor, truncateRuns } from './fit.js'

const LONG = 'ระบบผู้ช่วยอัจฉริยะสำหรับการพัฒนาซอฟต์แวร์ที่ช่วยวิเคราะห์ความต้องการและสร้างเอกสารอัตโนมัติ '.repeat(8)

describe('fitText', () => {
  it('leaves short text untouched', () => {
    const r = fitText('สั้น ๆ', { widthIn: 3, heightIn: 0.5, fontPt: 11, minPt: 8 })
    expect(r).toMatchObject({ text: 'สั้น ๆ', fontPt: 11, truncated: false })
  })
  it('shrinks a long paragraph, then truncates with an ellipsis, never exceeding the box', () => {
    const box = { widthIn: 2.5, heightIn: 0.9, fontPt: 11, minPt: 8 }
    const r = fitText(LONG, box)
    expect(r.truncated).toBe(true)
    expect(r.fontPt).toBe(8)
    expect(r.text.endsWith('…')).toBe(true)
    expect(estimateHeight(r.text, box.widthIn, r.fontPt)).toBeLessThanOrEqual(box.heightIn)
  })
  it('shrinks without truncating when a smaller font is enough', () => {
    const t = 'ก'.repeat(110)
    const r = fitText(t, { widthIn: 3, heightIn: 0.62, fontPt: 11, minPt: 7 })
    expect(r.truncated).toBe(false)
    expect(r.fontPt).toBeLessThan(11)
    expect(estimateHeight(r.text, 3, r.fontPt)).toBeLessThanOrEqual(0.62)
  })
  it('estimates per-character wrapping', () => {
    expect(estimateLines('ก'.repeat(10), 10 * charW(10), 10)).toBe(1)
    expect(estimateLines('ก'.repeat(11), 10 * charW(10), 10)).toBe(2)
    expect(estimateLines('a\nb', 5, 10)).toBe(2)
  })
})

describe('fitCell (single line runs)', () => {
  const runs = [{ text: '100%', options: { fontSize: 9, bold: true } }, { text: '  25/25', options: { fontSize: 8 } }, { text: ' +12', options: { fontSize: 8 } }]
  const width = (rs) => rs.reduce((a, r) => a + r.text.length * charW(r.options.fontSize), 0)
  it('keeps a roomy cell as is', () => { expect(fitCell(runs, 3, { droppable: 2 })).toEqual(runs) })
  it('shrinks then drops trailing runs so it never wraps', () => {
    for (const w of [0.7, 0.45, 0.3]) {
      const out = fitCell(runs, w, { droppable: 2, minScale: 0.8 })
      expect(width(out)).toBeLessThanOrEqual(w + 1e-9)
    }
    expect(fitCell(runs, 0.4, { droppable: 2, minScale: 0.8 }).length).toBe(1)
  })
  it('truncates the first run as a last resort', () => {
    const out = fitCell([{ text: 'x'.repeat(50), options: { fontSize: 10 } }], 0.5, { minScale: 0.8 })
    expect(out[0].text.endsWith('…')).toBe(true)
    expect(width(out)).toBeLessThanOrEqual(0.5 + 1e-9)
  })
})

describe('layout helpers', () => {
  it('maxRowsFor', () => { expect(maxRowsFor(3.2, 0.42)).toBe(7); expect(maxRowsFor(0.1, 0.42)).toBe(0) })
  it('truncateRuns keeps the char budget', () => {
    const out = truncateRuns([{ text: 'abcdef', options: {} }, { text: 'ghijkl', options: {} }], 8)
    expect(out.map((r) => r.text).join('')).toBe('abcdefg…'.slice(0, 8))
  })
})

describe('fitText cuts on safe boundaries', () => {
  // widthIn for exactly 10 chars at 10pt, one line: cut length n = 9
  const box = { widthIn: 10 * charW(10), heightIn: (10 * 1.6) / 72, fontPt: 10, minPt: 10 }
  it.each(['เ', 'แ', 'โ', 'ใ', 'ไ'])('never leaves a Thai leading vowel %s before the ellipsis', (v) => {
    const r = fitText('กกกกกกกก' + v + 'ขขขขขขข', box)
    expect(r.truncated).toBe(true)
    expect(r.text).toBe('กกกกกกกก…')
  })
  it('does not orphan a tone mark / combining mark', () => {
    const r = fitText('กกกกกกกกก่ขขขขขขข', box) // cut would land between ก and ่
    expect(r.text).toBe('กกกกกกกก…')
    const r2 = fitText('กกกกกกกกกิขขขขขขข', box)
    expect(r2.text).toBe('กกกกกกกก…')
  })
  it('does not split a surrogate pair', () => {
    const r = fitText('aaaaaaaa𠀀bbbbbb', box)
    expect(r.text).toBe('aaaaaaaa…')
    expect(r.text).not.toMatch(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])/)
  })
  it('strips a trailing zero-width space', () => {
    expect(fitText('กกกกกกกก\u200bขขขขขขข', box).text).toBe('กกกกกกกก…')
  })
  it('a box shorter than one line still returns one truncated line', () => {
    const r = fitText('ก'.repeat(50), { widthIn: 1, heightIn: 0.05, fontPt: 10, minPt: 10 })
    expect(r.truncated).toBe(true)
    expect(r.text.endsWith('…')).toBe(true)
    expect(r.text.length).toBeGreaterThan(8)
    expect(estimateLines(r.text, 1, 10)).toBe(1)
  })
})

describe('fitCell floor', () => {
  const runs = [{ text: '100%', options: { fontSize: 13, bold: true } }, { text: '  12345/12345', options: { fontSize: 11 } }, { text: ' +100', options: { fontSize: 11 } }]
  const sizes = (rs) => rs.map((r) => r.options.fontSize)
  it('never goes below the floor; drops content (count first, then delta) instead', () => {
    expect(FLOOR_PT).toBe(10.5)
    const cuts = []
    for (const w of [1.0, 0.8, 0.6, 0.4, 0.25]) {
      const out = fitCell(runs, w, { droppable: 2, dropOrder: [1, 2], onCut: (t) => cuts.push(t) })
      for (const sz of sizes(out)) expect(sz).toBeGreaterThanOrEqual(10.5)
      expect(out.reduce((a, r) => a + r.text.length * charW(r.options.fontSize), 0)).toBeLessThanOrEqual(w + 1e-9)
    }
    const mid = fitCell(runs, 0.8, { droppable: 2, dropOrder: [1, 2] })
    expect(mid.map((r) => r.text)).toEqual(['100%', ' +100']) // count dropped first
    expect(cuts.length).toBeGreaterThan(0)
    expect(cuts[0]).toContain('12345/12345') // full text reported
  })
  it('does not call onCut when it fits', () => {
    let n = 0
    fitCell(runs, 5, { droppable: 2, dropOrder: [1, 2], onCut: () => n++ })
    expect(n).toBe(0)
  })
})
