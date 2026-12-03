import { describe, expect, it } from 'vitest'
import { charW, estimateHeight, estimateLines, fitCell, fitText, maxRowsFor, truncateRuns } from './fit.js'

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
