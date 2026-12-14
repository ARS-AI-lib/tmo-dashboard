// Embeds TrueType fonts into a finished .pptx (pptxgenjs cannot). PowerPoint reads them from ppt/fonts/*.fntdata,
// which are Embedded OpenType (EOT, version 0x00020001, uncompressed, no XOR) files, listed in presentation.xml.
import JSZip from 'jszip'
import { GOOGLE_SANS_REGULAR_B64, GOOGLE_SANS_BOLD_B64 } from './fontAssets.js'

export const EMBEDDED_FONT = 'Google Sans'

export function b64ToBytes(b64) {
  const bin = atob(b64)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}
export const googleSansFonts = () => ({ typeface: EMBEDDED_FONT, regular: b64ToBytes(GOOGLE_SANS_REGULAR_B64), bold: b64ToBytes(GOOGLE_SANS_BOLD_B64) })

// ---- minimal sfnt reader (only what EOT needs) ----
export function readFontMeta(bytes) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const n = v.getUint16(4)
  const tables = {}
  for (let i = 0; i < n; i++) {
    const o = 12 + i * 16
    const tag = String.fromCharCode(v.getUint8(o), v.getUint8(o + 1), v.getUint8(o + 2), v.getUint8(o + 3))
    tables[tag] = { off: v.getUint32(o + 8), len: v.getUint32(o + 12) }
  }
  if (!tables['OS/2'] || !tables.head || !tables.name) throw new Error('font is missing OS/2, head or name')
  const os2 = tables['OS/2'].off
  const panose = bytes.slice(os2 + 32, os2 + 42)
  const fsSelection = v.getUint16(os2 + 62)
  const meta = {
    panose, weight: v.getUint16(os2 + 4), fsType: v.getUint16(os2 + 8), italic: fsSelection & 1 ? 1 : 0,
    unicodeRange: [42, 46, 50, 54].map((d) => v.getUint32(os2 + d)),
    codePageRange: v.getUint16(os2) >= 1 ? [78, 82].map((d) => v.getUint32(os2 + d)) : [0, 0],
    checkSumAdjustment: v.getUint32(tables.head.off + 8),
  }
  const nm = tables.name.off
  const count = v.getUint16(nm + 2), strOff = v.getUint16(nm + 4)
  const names = {}
  for (let i = 0; i < count; i++) {
    const r = nm + 6 + i * 12
    const platform = v.getUint16(r), id = v.getUint16(r + 6), len = v.getUint16(r + 8), off = v.getUint16(r + 10)
    if (platform !== 3 || names[id]) continue
    let s = ''
    for (let k = 0; k < len; k += 2) s += String.fromCharCode(v.getUint16(nm + strOff + off + k))
    names[id] = s
  }
  return { ...meta, family: names[1] || '', style: names[2] || '', version: names[5] || '', full: names[4] || '' }
}

// ---- EOT writer ----
export function toEot(ttf) {
  const m = readFontMeta(ttf)
  const utf16 = (s) => { const b = new Uint8Array(s.length * 2); s.split('').forEach((c, i) => { b[i * 2] = c.charCodeAt(0) & 255; b[i * 2 + 1] = c.charCodeAt(0) >> 8 }); return b }
  const strs = [m.family, m.style, m.version, m.full].map(utf16)
  const head = 4 + 4 + 4 + 4 + 10 + 1 + 1 + 4 + 2 + 2 + 16 + 8 + 4 + 16 // up to and including Reserved1-4
  const body = strs.reduce((a, s) => a + 2 + 2 + s.length, 0) + 2 + 2 // 4 name blocks (padding+size+data) + Padding5 + RootStringSize(0)
  const total = head + body + ttf.length
  const out = new Uint8Array(total)
  const v = new DataView(out.buffer)
  let p = 0
  const u32 = (x) => { v.setUint32(p, x, true); p += 4 }
  const u16 = (x) => { v.setUint16(p, x, true); p += 2 }
  u32(total); u32(ttf.length); u32(0x00020001); u32(0)
  out.set(m.panose, p); p += 10
  out[p++] = 1 // DEFAULT_CHARSET
  out[p++] = m.italic
  u32(m.weight); u16(m.fsType); u16(0x504c)
  m.unicodeRange.forEach(u32); m.codePageRange.forEach(u32); u32(m.checkSumAdjustment)
  for (let i = 0; i < 4; i++) u32(0) // Reserved1-4
  for (const s of strs) { u16(0); u16(s.length); out.set(s, p); p += s.length } // Padding, size, string
  u16(0); u16(0) // Padding5, RootStringSize = 0
  out.set(ttf, p)
  return out
}

const REL_FONT = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/font'

// pptxData: ArrayBuffer/Uint8Array of the .pptx; fonts: [{typeface, regular:Uint8Array, bold?:Uint8Array}]
export async function embedFonts(pptxData, fonts = [googleSansFonts()]) {
  const zip = await JSZip.loadAsync(pptxData)
  const relsPath = 'ppt/_rels/presentation.xml.rels'
  let rels = await zip.file(relsPath).async('string')
  let pres = await zip.file('ppt/presentation.xml').async('string')
  let ct = await zip.file('[Content_Types].xml').async('string')
  let rid = Math.max(0, ...[...rels.matchAll(/Id="rId(\d+)"/g)].map((x) => +x[1]))
  let fileNo = 0
  const add = (bytes) => {
    const path = `fonts/font${++fileNo}.fntdata`
    zip.file(`ppt/${path}`, toEot(bytes))
    rid += 1
    rels = rels.replace('</Relationships>', `<Relationship Id="rId${rid}" Type="${REL_FONT}" Target="${path}"/></Relationships>`)
    return `rId${rid}`
  }
  const lst = fonts.map((f) => {
    const reg = add(f.regular), bold = f.bold ? add(f.bold) : null
    return `<p:embeddedFont><p:font typeface="${f.typeface}" pitchFamily="34" charset="0"/><p:regular r:id="${reg}"/>${bold ? `<p:bold r:id="${bold}"/>` : ''}</p:embeddedFont>`
  }).join('')
  const block = `<p:embeddedFontLst>${lst}</p:embeddedFontLst>`
  // schema order: ... sldSz, notesSz, smartTags, embeddedFontLst, custShowLst, ... defaultTextStyle
  if (pres.includes('<p:embeddedFontLst>')) throw new Error('presentation already embeds fonts')
  const after = pres.match(/<p:notesSz[^>]*\/>/)
  if (!after) throw new Error('presentation.xml has no notesSz')
  pres = pres.replace(after[0], `${after[0]}${block}`)
  // never duplicate an attribute on the root (pptxgenjs already writes saveSubsetFonts): a duplicate makes PowerPoint ask to repair
  if (!/<p:presentation\b[^>]*\bembedTrueTypeFonts=/.test(pres)) pres = pres.replace(/<p:presentation\b/, '<p:presentation embedTrueTypeFonts="1"')
  if (!/Extension="fntdata"/.test(ct)) ct = ct.replace('<Default ', '<Default Extension="fntdata" ContentType="application/x-fontdata"/><Default ')
  zip.file(relsPath, rels); zip.file('ppt/presentation.xml', pres); zip.file('[Content_Types].xml', ct)
  return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
}
