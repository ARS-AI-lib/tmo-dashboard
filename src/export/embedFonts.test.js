import { describe, it, expect } from 'vitest'
import JSZip from 'jszip'
import PptxGenJS from 'pptxgenjs'
import { embedFonts, toEot, readFontMeta, googleSansFonts, EMBEDDED_FONT } from './embedFonts.js'

const makeDeck = async () => {
  const p = new PptxGenJS()
  p.layout = 'LAYOUT_WIDE'
  p.addSlide().addText('Hello สวัสดี', { x: 1, y: 1, w: 4, h: 1, fontFace: EMBEDDED_FONT })
  return p.write({ outputType: 'uint8array' })
}

describe('embedded Google Sans', () => {
  const f = googleSansFonts()
  it('the bundled subsets are installable-embedding (fsType 0), Google Sans Regular/Bold and cover Thai', () => {
    const r = readFontMeta(f.regular), b = readFontMeta(f.bold)
    expect(r).toMatchObject({ family: 'Google Sans', style: 'Regular', fsType: 0, weight: 400 })
    expect(b).toMatchObject({ family: 'Google Sans', style: 'Bold', fsType: 0, weight: 700 })
    expect(r.unicodeRange[0] & 1).toBe(1) // Basic Latin
    expect(r.unicodeRange[2] & (1 << 10)).toBeGreaterThan(0) // OS/2 Thai bit 74 = ulUnicodeRange3 bit 10
  })
  it('EOT header: sizes, version, magic and trailing font data are consistent', () => {
    const eot = toEot(f.regular)
    const v = new DataView(eot.buffer, eot.byteOffset)
    expect(v.getUint32(0, true)).toBe(eot.length)
    expect(v.getUint32(4, true)).toBe(f.regular.length)
    expect(v.getUint32(8, true)).toBe(0x00020001)
    expect(v.getUint32(12, true)).toBe(0) // not compressed, not XOR
    expect(v.getUint16(34, true)).toBe(0x504c)
    expect(eot.slice(eot.length - f.regular.length)).toEqual(f.regular)
  })
  it('adds the fonts, the relationships, the content type and the embeddedFontLst in schema order', async () => {
    const out = await embedFonts(await makeDeck())
    const zip = await JSZip.loadAsync(out)
    expect(Object.keys(zip.files).filter((n) => n.endsWith('.fntdata'))).toEqual(['ppt/fonts/font1.fntdata', 'ppt/fonts/font2.fntdata'])
    const pres = await zip.file('ppt/presentation.xml').async('string')
    expect(pres).toMatch(/<p:notesSz[^>]*\/><p:embeddedFontLst><p:embeddedFont><p:font typeface="Google Sans"[^>]*\/><p:regular r:id="rId\d+"\/><p:bold r:id="rId\d+"\/>/)
    expect(pres).toMatch(/embedTrueTypeFonts="1"/)
    expect(pres.indexOf('<p:embeddedFontLst>')).toBeLessThan(pres.indexOf('<p:defaultTextStyle>'))
    const rels = await zip.file('ppt/_rels/presentation.xml.rels').async('string')
    const ids = [...pres.matchAll(/<p:(?:regular|bold) r:id="(rId\d+)"/g)].map((m) => m[1])
    for (const id of ids) expect(rels).toMatch(new RegExp(`Id="${id}"[^>]*relationships/font"[^>]*Target="fonts/font\\d\\.fntdata"|Id="${id}" Type="[^"]*relationships/font" Target="fonts/font\\d\\.fntdata"`))
    expect(new Set([...rels.matchAll(/Id="(rId\d+)"/g)].map((m) => m[1])).size).toBe([...rels.matchAll(/Id="(rId\d+)"/g)].length) // unique ids
    expect(await zip.file('[Content_Types].xml').async('string')).toContain('Extension="fntdata" ContentType="application/x-fontdata"')
  })
  it('writes well-formed XML: no duplicate attribute on any element of presentation.xml', async () => {
    const zip = await JSZip.loadAsync(await embedFonts(await makeDeck()))
    const pres = await zip.file('ppt/presentation.xml').async('string')
    for (const tag of pres.match(/<[a-zA-Z][^<>]*>/g)) {
      const names = [...tag.replace(/"[^"]*"/g, '""').matchAll(/\s([\w:.-]+)=/g)].map((m) => m[1])
      expect(new Set(names).size, tag.slice(0, 120)).toBe(names.length)
    }
    expect(pres.match(/embedTrueTypeFonts=/g)).toHaveLength(1)
  })
  it('refuses a deck that already embeds fonts', async () => {
    const once = await embedFonts(await makeDeck())
    await expect(embedFonts(once)).rejects.toThrow(/already embeds/)
  })
})
