// Natural pixel size of a PNG / JPEG / WebP data URL without a DOM. Returns {w,h} or null.
function toBytes(dataUrl) {
  const m = /^data:[^;,]*(;base64)?,(.*)$/s.exec(dataUrl || '')
  if (!m) return null
  try {
    if (m[1]) {
      const bin = atob(m[2].slice(0, 200000)) // headers live at the start (JPEG SOF can sit after EXIF)
      const out = new Uint8Array(bin.length)
      for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
      return out
    }
    return new TextEncoder().encode(decodeURIComponent(m[2]))
  } catch { return null }
}

export function imageSize(dataUrl) {
  const b = toBytes(dataUrl)
  if (!b || b.length < 24) return null
  const u32 = (o) => ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0
  // PNG
  if (b[0] === 0x89 && b[1] === 0x50) { const w = u32(16), h = u32(20); return w && h ? { w, h } : null }
  // JPEG: walk segments to a SOFn marker
  if (b[0] === 0xff && b[1] === 0xd8) {
    let o = 2
    while (o + 9 < b.length) {
      if (b[o] !== 0xff) { o++; continue }
      const mk = b[o + 1]
      if (mk === 0xd8 || mk === 0x01 || (mk >= 0xd0 && mk <= 0xd7)) { o += 2; continue }
      const len = (b[o + 2] << 8) | b[o + 3]
      if (mk >= 0xc0 && mk <= 0xcf && mk !== 0xc4 && mk !== 0xc8 && mk !== 0xcc) {
        const h = (b[o + 5] << 8) | b[o + 6], w = (b[o + 7] << 8) | b[o + 8]
        return w && h ? { w, h } : null
      }
      o += 2 + len
    }
    return null
  }
  // WebP (RIFF....WEBP)
  if (b[0] === 0x52 && b[1] === 0x49 && b[8] === 0x57 && b[9] === 0x45) {
    const kind = String.fromCharCode(b[12], b[13], b[14], b[15])
    if (kind === 'VP8X') return { w: 1 + (b[24] | (b[25] << 8) | (b[26] << 16)), h: 1 + (b[27] | (b[28] << 8) | (b[29] << 16)) }
    if (kind === 'VP8L') { const v = b[21] | (b[22] << 8) | (b[23] << 16) | (b[24] << 24); return { w: (v & 0x3fff) + 1, h: ((v >> 14) & 0x3fff) + 1 } }
    if (kind === 'VP8 ') return { w: (b[26] | (b[27] << 8)) & 0x3fff, h: (b[28] | (b[29] << 8)) & 0x3fff }
  }
  return null
}
